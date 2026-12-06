import {createServer} from 'vite';
import {mkdir,writeFile,readFile,stat} from 'node:fs/promises';
import {createReadStream,existsSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';

// Local authoring server only. Public films remain ordinary static media files.
const root=resolve(import.meta.dirname,'..'),outputRoot=join(root,'.local','films');
const key=randomBytes(24).toString('hex'),sessions=new Map();
const sourcePaths=['package.json','package-lock.json','film.html','src/film/studio.js','src/film/studio.css','src/film/recursion.js','src/viewer.js','src/engine/math.js','src/engine/seeds.js','src/engine/generate.js','scripts/film-studio-server.mjs'];
async function preserveSources(directory){const hashes={};for(const path of sourcePaths){const contents=await readFile(join(root,path));hashes[path]=createHash('sha256').update(contents).digest('hex');const target=join(directory,'source',path);await mkdir(dirname(target),{recursive:true});await writeFile(target,contents);}return hashes;}
function expireAbandoned(){for(const session of sessions.values())if(session.state==='capturing'&&Date.now()-session.lastFrameAt>120000){session.state='cancelled';session.error='Capture lease expired after two minutes without a frame';}}
let ffmpeg=process.env.LOOP_FILM_FFMPEG;
if(!ffmpeg)try{ffmpeg=execFileSync('python',['-c','import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8',windowsHide:true}).trim();}catch{}
if(!ffmpeg||!existsSync(ffmpeg))ffmpeg=null;
const json=(res,status,value)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};
async function body(req,limit){let bytes=0,chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>limit)throw new Error('Upload is larger than the capture limit');chunks.push(chunk);}return Buffer.concat(chunks);}
function requireSession(id){const session=sessions.get(id);if(!session)throw new Error('Unknown film session');return session;}
async function encode(session){
  session.state='encoding';
  const args=['-hide_banner','-y','-framerate',String(session.fps),'-i',join(session.directory,'frame-%05d.png'),'-frames:v',String(session.totalFrames),'-c:v','libx264','-preset','slow','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','-an',join(session.directory,'film.mp4')];
  const child=spawn(ffmpeg,args,{windowsHide:true,stdio:['ignore','ignore','pipe']});session.encoder=child;
  let log='';child.stderr.on('data',data=>{log=(log+data.toString()).slice(-50000);});
  child.on('error',error=>{session.state='failed';session.error=error.message;});
  child.on('close',async code=>{session.encoder=null;await writeFile(join(session.directory,'encode.log'),log);if(session.state==='cancelled')return;if(code!==0){session.state='failed';session.error=`FFmpeg exited with ${code}`;return;}session.state='complete';session.finishedAt=new Date().toISOString();await writeFile(join(session.directory,'receipt.json'),JSON.stringify({id:session.id,width:session.width,height:session.height,fps:session.fps,frames:session.totalFrames,duration:session.totalFrames/session.fps,frameTiming:'exact frame index / fps; final duplicate endpoint omitted',finishedAt:session.finishedAt,recipe:'recipe.json',movie:'film.mp4'},null,2));console.log(`Film saved: ${join(session.directory,'film.mp4')}`);});
}
const plugin={name:'local-loop-film-capture',configureServer(server){server.middlewares.use(async(req,res,next)=>{
  const url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith('/api/film/'))return next();
  try{
    const origin=req.headers.origin;if(origin&&new URL(origin).host!==req.headers.host)return json(res,403,{error:'Use the film studio from this local server'});
    expireAbandoned();
    if(url.pathname==='/api/film/status'&&req.method==='GET')return json(res,200,{available:!!ffmpeg,key,active:[...sessions.values()].filter(s=>['capturing','encoding'].includes(s.state)).map(s=>({id:s.id,state:s.state,received:s.nextFrame}))});
    if(req.method==='POST'&&req.headers['x-film-key']!==key)return json(res,403,{error:'Invalid studio session'});
    if(url.pathname==='/api/film/start'&&req.method==='POST'){
      if(!ffmpeg)throw new Error('FFmpeg is unavailable. Install Python imageio-ffmpeg or set LOOP_FILM_FFMPEG.');
      const input=JSON.parse((await body(req,2000000)).toString()),{width,height,fps,totalFrames,recipe}=input;
      if(!Number.isInteger(width)||!Number.isInteger(height)||width<180||width>1920||height<320||height>2560||width%2||height%2||![24,30].includes(fps)||!Number.isInteger(totalFrames)||totalFrames<1||totalFrames>1800)throw new Error('Invalid film dimensions, frame rate, or duration');
      if([...sessions.values()].some(s=>['capturing','encoding'].includes(s.state)))throw new Error('Another film is still rendering');
      const id=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(3).toString('hex'),directory=join(outputRoot,id);
      const session={id,directory,width,height,fps,totalFrames,nextFrame:0,state:'capturing',lastFrameAt:Date.now()};sessions.set(id,session);
      try{await mkdir(directory,{recursive:true});const sourceHashes=await preserveSources(directory);await writeFile(join(directory,'recipe.json'),JSON.stringify({...recipe,provenance:{sourceHashes,sourceSnapshot:'source/',capturedAt:new Date().toISOString()}},null,2));}catch(error){session.state='failed';throw error;}return json(res,200,{id});
    }
    const match=url.pathname.match(/^\/api\/film\/([a-zA-Z0-9-]+)\/(frame|finish|cancel|progress|movie|poster)$/);if(!match)return json(res,404,{error:'Unknown film endpoint'});
    const session=requireSession(match[1]),action=match[2];
    if(action==='frame'&&req.method==='POST'){
      const index=Number(url.searchParams.get('index'));if(session.state!=='capturing'||index!==session.nextFrame||index>=session.totalFrames)throw new Error('Frame order or capture state is invalid');
      const data=await body(req,12000000);if(data.length<24||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||data.readUInt32BE(16)!==session.width||data.readUInt32BE(20)!==session.height)throw new Error('Invalid PNG frame or dimensions');
      await writeFile(join(session.directory,`frame-${String(index).padStart(5,'0')}.png`),data,{flag:'wx'});session.nextFrame++;session.lastFrameAt=Date.now();return json(res,200,{received:session.nextFrame});
    }
    if(action==='finish'&&req.method==='POST'){if(session.state!=='capturing'||session.nextFrame!==session.totalFrames)throw new Error('The film is missing frames');await encode(session);return json(res,200,{state:session.state});}
    if(action==='cancel'&&req.method==='POST'){if(['capturing','encoding'].includes(session.state)){session.state='cancelled';session.encoder?.kill();}return json(res,200,{state:session.state});}
    if(action==='progress'&&req.method==='GET')return json(res,200,{state:session.state,received:session.nextFrame,totalFrames:session.totalFrames,error:session.error,directory:session.state==='complete'?session.directory:undefined});
    if((action==='movie'||action==='poster')&&req.method==='GET'){
      if(session.state!=='complete')throw new Error('The film has not finished');const file=join(session.directory,action==='movie'?'film.mp4':'frame-00000.png'),info=await stat(file);
      res.setHeader('Content-Type',action==='movie'?'video/mp4':'image/png');res.setHeader('Accept-Ranges','bytes');
      const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);let start=0,end=info.size-1;if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;if(start>end||start>=info.size){res.statusCode=416;res.end();return;}res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${info.size}`);}res.setHeader('Content-Length',end-start+1);createReadStream(file,{start,end}).pipe(res);return;
    }
    return json(res,405,{error:'Unsupported method'});
  }catch(error){json(res,400,{error:error.message});}
});}};
const server=await createServer({root,plugins:[plugin],server:{host:'127.0.0.1',port:5174,strictPort:true,open:process.argv.includes('--open')?'/film.html':false,watch:{ignored:['**/.local/**','**/dist/**']}}});await server.listen();
console.log(`Recursive film studio: http://127.0.0.1:5174/film.html\nMP4 encoder: ${ffmpeg?'ready':'unavailable'}\nExports: ${outputRoot}`);
async function stop(){for(const session of sessions.values())session.encoder?.kill();await server.close();process.exit(0);}process.on('SIGINT',stop);process.on('SIGTERM',stop);
