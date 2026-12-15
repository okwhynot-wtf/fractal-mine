import {laceLines} from './lace.js';
import {lobeCloud} from './lobe-cloud.js';
import {parallax} from './parallax.js';
import {bloom} from './bloom.js';

// Project real finite geometry without starting a WebGL context for every card.
// Axial for the wheel families, oblique for volumes and spatial graphs.
export async function drawPreview(canvas,{kind,params:p}){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.fillStyle='#070e17';ctx.fillRect(0,0,w,h);
  const wheel=kind==='sixfold'||kind==='compass';
  const lines=wheel||kind==='borromean';
  const pair=kind==='parallax'&&p.part==='pair';
  const clouds=[];
  if(lines)clouds.push(laceLines({kind,params:{...p,depth:Math.min(p.depth,kind==='compass'?3:2)}}));
  else if(kind==='lobes')clouds.push(lobeCloud(p,40000,false));
  else if(kind==='bloom')clouds.push(bloom(p,36000));
  else{
    const result=await parallax({...p,depth:1});
    result.clouds.forEach((positions,i)=>{
      if(p.part!==(i?'first':'second'))clouds.push({positions,ink:i?'#3ce0cf':'#ffb14b'});
    });
  }
  for(const [i,{positions,colors,ink}] of clouds.entries()){
    const xy=new Float32Array(positions.length/3*2);
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(let k=0,j=0;k<positions.length;k+=3){
      const x=positions[k],y=positions[k+1],z=positions[k+2];
      const a=wheel?y:kind==='lobes'?.86*x+.51*y:.76*x-.65*y;
      const b=wheel?-z:kind==='lobes'?.48*x-.81*y-.34*z:.46*x+.53*y-.72*z;
      x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b);
      xy[j++]=a;xy[j++]=b;
    }
    const width=pair?w/2:w,s=.88*Math.min(width/Math.max(.01,x1-x0),h/Math.max(.01,y1-y0));
    const cx=width*(pair?i+.5:.5)-s*(x0+x1)/2,cy=h/2-s*(y0+y1)/2;
    const dot=kind==='parallax'?2.3:xy.length<5000?3:1.55;
    const groups=new Map();
    for(let j=0,k=0;j<xy.length;j+=lines?4:2,k+=lines?6:3){
      const colour=ink??'#'+[0,1,2].map(c=>Math.round(255*Math.pow(colors[k+c],.56)).toString(16).padStart(2,'0')).join('');
      if(!groups.has(colour))groups.set(colour,new Path2D());
      const path=groups.get(colour),x=cx+s*xy[j],y=cy+s*xy[j+1];
      if(lines){path.moveTo(x,y);path.lineTo(cx+s*xy[j+2],cy+s*xy[j+3]);}
      else path.rect(x,y,dot,dot);
    }
    ctx.lineWidth=xy.length>50000?.85:1.2;
    ctx.globalAlpha=lines?.87:kind==='parallax'?.94:.72;
    for(const [color,path] of groups){
      if(lines){ctx.strokeStyle=color;ctx.stroke(path);}
      else{ctx.fillStyle=color;ctx.fill(path);}
    }
  }
}
