import * as THREE from 'three';
import {LoopViewer,palette} from '../viewer.js';
import {enumerateReturnCycles,generateAdaptive,transformCamera} from './recursion.js';
import './studio.css';

const $=s=>document.querySelector(s),viewer=new LoopViewer($('#viewport'));
viewer.renderer.setAnimationLoop(null);viewer.renderer.setClearColor(0x0b1217,1);viewer.controls.enabled=false;
const names={'SC-017':'Braided theta','RSL-09-001':'Linked nursery','NOV-20261206-01-011':'Screw cascade'};
let config,cycles=[],cycle,geometry,baseCamera,initial,ready=false,playing=false,rendering=false,cancel=false,position=0,lastTime=0,requestVersion=0,serverKey=null,activeSession=null;
const geometryOptions={initialIndex:0,maxLeaves:30000,maxCurves:35000,maxSegments:180000,samples:48};
const unit={matrix:[1,0,0,0,1,0,0,0,1],translation:[0,0,0]};
const cycleDepth=u=>Number($('#depth').value)*(1-Math.cos(2*Math.PI*u))/2;
const selectedInitial=()=>config.initial?.[0]??{type:config.components[0].id};
const affineMatrix=map=>new THREE.Matrix4().set(map.matrix?.[0]??1,map.matrix?.[1]??0,map.matrix?.[2]??0,map.translation?.[0]??0,map.matrix?.[3]??0,map.matrix?.[4]??1,map.matrix?.[5]??0,map.translation?.[1]??0,map.matrix?.[6]??0,map.matrix?.[7]??0,map.matrix?.[8]??1,map.translation?.[2]??0,0,0,0,1);

function setBaseCamera(){
  viewer.fit($('#view').value);const inverse=affineMatrix(initial).invert();
  const worldPosition=viewer.camera.position.clone(),worldTarget=viewer.controls.target.clone();
  baseCamera={position:worldPosition.applyMatrix4(inverse).toArray(),target:worldTarget.applyMatrix4(inverse).toArray(),up:new THREE.Vector3(0,1,0).transformDirection(inverse).toArray()};
  if($('#view').value==='top')baseCamera.up=new THREE.Vector3(0,0,-1).transformDirection(inverse).toArray();
}
function renderFrame(u){
  if(!baseCamera||!cycle)return;position=u;const depth=cycleDepth(u);
  const pose=transformCamera(baseCamera,{cycle,progress:depth,initial});
  viewer.camera.position.fromArray(pose.position);viewer.camera.up.fromArray(pose.up);viewer.camera.lookAt(new THREE.Vector3(...pose.target));
  for(const mesh of viewer.group.children){const band=Math.max(0,mesh.userData.focusDepth??0),alpha=1-.975*THREE.MathUtils.smoothstep(depth,band+.15,band+.9);mesh.material.opacity=alpha;mesh.material.transparent=alpha<.999;mesh.material.depthWrite=alpha>=.999;mesh.renderOrder=alpha<.999?1:0;}
  const distance=viewer.camera.position.distanceTo(new THREE.Vector3(...pose.target));viewer.camera.near=Math.max(1e-8,distance/1000);viewer.camera.far=Math.max(distance*10,viewer.camera.position.distanceTo(viewer.center)+viewer.radius*3);viewer.camera.updateProjectionMatrix();viewer.renderer.render(viewer.scene,viewer.camera);
  $('#timeline').value=u;$('#time').textContent=`${(u*+$('#duration').value).toFixed(1)} / ${$('#duration').value} s`;
  $('#caption-depth').textContent=`CYCLE ${depth.toFixed(2)}`;$('#caption-zoom').textContent=`${Math.pow(cycle.scale,-depth).toLocaleString(undefined,{maximumFractionDigits:1})}×`;
  $('#depth-track').style.width=`${100*depth/+$('#depth').value}%`;
}
function setPlaying(value){playing=value;lastTime=performance.now();$('#play').textContent=value?'Pause journey':'Play journey';}
function loop(now){if(playing&&!rendering&&cycle){const delta=(now-lastTime)/1000/+$('#duration').value;renderFrame((position+delta)%1);}lastTime=now;requestAnimationFrame(loop);}requestAnimationFrame(loop);
function status(message){$('#status').textContent=message;}
function setBusy(value){for(const element of document.querySelectorAll('select,#play,#restart,#timeline,#recipe,#export'))element.disabled=value;for(const element of document.querySelectorAll('#view,#play,#restart,#timeline,#recipe'))element.disabled=value||!ready;$('#export').disabled=value||!serverKey||!ready;}
function download(value,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function recipe(){return{schema:'loop-lab-recursive-film-v1',name:names[config.id]??config.name,configuration:config,cycle:{type:cycle.type,ruleIndices:cycle.ruleIndices,ruleIds:cycle.ruleIds,scale:cycle.scale},camera:{...baseCamera,projection:'perspective',fovDegrees:37,near:'max(1e-8, camera-target distance / 1000)',far:'max(camera-target distance * 10, camera-boundsCentre distance + boundsRadius * 3)'},initial,settings:{cycleDepths:+$('#depth').value,localDepth:+$('#detail').value,duration:+$('#duration').value,palette:$('#palette').value,view:$('#view').value,width:720,height:1280,viewportWidth:720,viewportHeight:1160,footerHeight:120,fps:24},geometryOptions:{...geometryOptions,cycleDepths:+$('#depth').value,localDepth:+$('#detail').value},render:{threeVersion:THREE.REVISION,outputColorSpace:'srgb',toneMapping:'none',background:'#0b1217',pixelRatio:1,tubeRadius:config.family==='edge-scaffold'?.035:.025,tubeRadialSides:6,metalness:.55,roughness:.32,lights:{hemisphere:['#d7efff','#566274',2.4],key:['#ffe2b4',3,[3,5,5]],fill:['#88dacc',2,[-3,1,-3]]},contextOpacity:'1 - 0.975 * smoothstep(cycleDepth, max(0,branchBand)+0.15, max(0,branchBand)+0.9)',captionFont:'Segoe UI, sans-serif',lightingNote:'Display lighting and translucent ancestor context are artistic treatments; geometry stays fixed.'},trajectory:'depth(u) = maxDepth * (1 - cos(2*pi*u)) / 2; camera transformed by fractional return similarity',approximation:geometry.stats};}
async function rebuild(load=false){
  const ticket=++requestVersion;ready=false;setPlaying(false);setBusy(true);status('Preparing a fixed approximation with extra detail along the selected route…');
  try{
    if(load){const response=await fetch(`./configurations/${$('#study').value}.json`);if(!response.ok)throw new Error('Could not load the selected configuration');config=await response.json();initial=selectedInitial();cycles=enumerateReturnCycles(config,{type:initial.type,maxLength:3,maxCycles:128,firstReturnOnly:true});if(!cycles.length)throw new Error('This study has no proper-similarity return cycle suitable for this camera');
      // Prefer short, slowly contracting return paths; they reveal intermediate structure.
      cycles.sort((a,b)=>a.length-b.length||b.scale-a.scale);$('#branch').replaceChildren(...cycles.map((c,i)=>new Option(`${i+1}: ${c.ruleIds.join(' · ')} (${c.scale.toFixed(3)}×)`,i)));
    }
    cycle=cycles[+$('#branch').value];await new Promise(resolve=>requestAnimationFrame(resolve));
    const result=generateAdaptive(config,{...geometryOptions,cycle,cycleDepths:+$('#depth').value,localDepth:+$('#detail').value});
    if(ticket!==requestVersion)return;geometry=result;
    if(result.stats.truncated)throw new Error('This route exceeds the film geometry budget. Reduce the cycle depth or detail.');
    const groups=new Map(),prefixes=result.spine.nodes.filter((_,i)=>i%cycle.length===0).map(node=>node.address);
    const renderCurves=result.curves.map(curve=>{let band=-1;for(let i=0;i<prefixes.length;i++)if(curve.address===prefixes[i]||curve.address.startsWith(prefixes[i]+'/'))band=i;const key=`${band}:${$('#palette').value==='uniform'?0:curve.generation}`;if(!groups.has(key))groups.set(key,{band,generation:curve.generation});return{...curve,component:key};});
    viewer.setCurves(renderCurves,{mode:'solid',colorBy:'component',thickness:config.family==='edge-scaffold'?.035:.025});
    [...groups.values()].forEach((group,i)=>{const mesh=viewer.group.children[i];mesh.userData.focusDepth=group.band;mesh.material.color.set($('#palette').value==='uniform'?palette[0]:palette[group.generation%palette.length]);mesh.material.metalness=.55;mesh.material.roughness=.32;});
    setBaseCamera();renderFrame(0);$('#caption-name').textContent=(names[config.id]??config.name).toUpperCase();
    $('#cycle-info').textContent=`Each cycle follows ${cycle.length} rule ${cycle.length===1?'step':'steps'} and enlarges the selected component by ${(1/cycle.scale).toFixed(2)}×.`;
    $('#geometry-info').textContent=`${result.curves.length.toLocaleString()} finite paths. ${+$('#depth').value} nested return cycles. The full scene stays fixed during the film.`;
    ready=true;status(serverKey?'Ready to preview or render a portrait film.':'Preview ready. For MP4 export, start the local studio with npm run film.');
  }catch(error){status(error.message);baseCamera=null;}finally{if(ticket===requestVersion)setBusy(false);}
}
$('#study').onchange=()=>rebuild(true);$('#branch').onchange=()=>rebuild();$('#depth').onchange=()=>rebuild();$('#detail').onchange=()=>rebuild();$('#palette').onchange=()=>rebuild();
$('#view').onchange=()=>{if(ready){setBaseCamera();renderFrame(position);}};$('#duration').onchange=()=>renderFrame(position);
$('#play').onclick=()=>setPlaying(!playing);$('#restart').onclick=()=>{setPlaying(false);renderFrame(0);};$('#timeline').oninput=e=>{setPlaying(false);renderFrame(+e.target.value);};
$('#recipe').onclick=()=>download(recipe(),`${config.id}-film-recipe.json`);
new ResizeObserver(()=>{if(!rendering&&baseCamera){viewer.resize();renderFrame(position);}}).observe($('#viewport'));
async function api(path,options={}){const response=await fetch(`/api/film/${path}`,{...options,headers:{...options.headers,'x-film-key':serverKey}});const data=await response.json();if(!response.ok)throw new Error(data.error??`Film server returned ${response.status}`);return data;}
$('#cancel').onclick=()=>{cancel=true;status('Cancelling the render…');};
$('#export').onclick=async()=>{
  if(!baseCamera||!ready)return;setPlaying(false);rendering=true;cancel=false;setBusy(true);$('#cancel').hidden=false;$('#progress').hidden=false;$('#movie-link').hidden=true;viewer.resizeObserver.disconnect();
  const width=720,height=1280,footer=120,fps=24,totalFrames=Math.round(+$('#duration').value*fps),canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const context=canvas.getContext('2d');
  const oldSize=viewer.renderer.getSize(new THREE.Vector2()),oldRatio=viewer.renderer.getPixelRatio(),oldAspect=viewer.camera.aspect;
  try{
    await document.fonts.ready;activeSession=(await api('start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({width,height,fps,totalFrames,recipe:recipe()})})).id;
    viewer.renderer.setPixelRatio(1);viewer.renderer.setSize(width,height-footer,false);viewer.camera.aspect=width/(height-footer);viewer.camera.updateProjectionMatrix();
    for(let frame=0;frame<totalFrames;frame++){
      if(cancel)throw new Error('Render cancelled; captured frames are retained locally.');
      const u=frame/totalFrames;renderFrame(u);context.fillStyle='#0b1217';context.fillRect(0,0,width,height);context.drawImage(viewer.renderer.domElement,0,0,width,height-footer);
      context.fillStyle='#e4c399';context.font='20px Segoe UI, sans-serif';context.fillText((names[config.id]??config.name).toUpperCase(),34,height-78);
      context.font='18px Segoe UI, sans-serif';context.fillStyle='#91aab4';context.fillText(`CYCLE ${cycleDepth(u).toFixed(2)}`,34,height-44);const zoom=`${Math.pow(cycle.scale,-cycleDepth(u)).toLocaleString('en',{maximumFractionDigits:1})}×`;context.textAlign='right';context.fillText(zoom,width-34,height-44);context.textAlign='left';context.fillStyle='#25343c';context.fillRect(34,height-23,width-68,2);context.fillStyle='#ddbb84';context.fillRect(34,height-23,(width-68)*cycleDepth(u)/+$('#depth').value,2);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('The browser could not capture this frame');
      await api(`${activeSession}/frame?index=${frame}`,{method:'POST',headers:{'Content-Type':'image/png'},body:blob});
      $('#progress').value=(frame+1)/totalFrames;if(frame%12===0)status(`Rendering frame ${frame+1} of ${totalFrames} (${Math.round(100*(frame+1)/totalFrames)}%).`);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    await api(`${activeSession}/finish`,{method:'POST'});status('Frames complete. Encoding the MP4…');
    let result;do{if(cancel)throw new Error('Render cancelled.');await new Promise(resolve=>setTimeout(resolve,700));result=await api(`${activeSession}/progress`);if(result.state==='failed')throw new Error(result.error);}while(result.state!=='complete');
    status(`Film saved with its exact recipe: ${result.directory}`);$('#movie-link').href=`/api/film/${activeSession}/movie`;$('#movie-link').target='_blank';$('#movie-link').hidden=false;
  }catch(error){status(error.message);if(activeSession)await api(`${activeSession}/cancel`,{method:'POST'}).catch(()=>{});}
  finally{activeSession=null;rendering=false;$('#cancel').hidden=true;viewer.renderer.setPixelRatio(oldRatio);viewer.renderer.setSize(oldSize.x,oldSize.y,false);viewer.camera.aspect=oldAspect;viewer.resizeObserver.observe($('#viewport'));viewer.resize();renderFrame(0);setBusy(false);}
};
window.addEventListener('pagehide',()=>{if(activeSession)fetch(`/api/film/${activeSession}/cancel`,{method:'POST',headers:{'x-film-key':serverKey},keepalive:true}).catch(()=>{});});
try{const response=await fetch('/api/film/status');if(response.ok){const result=await response.json();if(result.available)serverKey=result.key;}}catch{}
await rebuild(true);
