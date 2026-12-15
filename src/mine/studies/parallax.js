import tips from './tips.json' with {type:'json'};
import routes from './routes.json' with {type:'json'};
import {complement} from './catalogue.js';

const {core,shifts,tables,original,examples}=routes;
// Each node stores x,y,z, the count of paths from there and ordered successor IDs.
// Counts fit exactly in a Number per corridor. The product requires BigInt.
export const limits=tables.map(t=>t[0][3]);
const total=BigInt(limits[0])*BigInt(limits[1]);
export async function field(seed,anchor=[]){
  if(!globalThis.crypto?.subtle)throw Error('Seeded paths need HTTPS or localhost. Choose Original for an offline comparison.');
  const key=new Uint8Array([...new TextEncoder().encode(seed+'/'),...anchor]);
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',key));
  const index=digest.reduce((n,b)=>256n*n+BigInt(b),0n)%total,b=BigInt(limits[1]);
  return [Number(index/b),Number(index%b)];
}
function path(table,index){
  const points=[];
  let node=table[0];
  if(!Number.isSafeInteger(index)||index<0||index>=node[3])throw Error('Unknown path.');
  while(node.length>4){
    for(let k=4;k<node.length;k++){
      const next=table[node[k]];
      if(index<next[3]){node=next;break;}
      index-=next[3];
    }
    if(node.length>4)points.push(node.slice(0,3)); // endpoints already in the core
  }
  return points;
}
export function layout(pair){
  return [...core,...path(tables[0],pair[0]),...path(tables[1],pair[1])].sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
}
function digits(anchors,label){
  const coords=new Uint16Array(3*612);
  let i=0;
  for(const a of anchors)for(const b of shifts[label]){
    coords[i++]=a[0]+b[0];coords[i++]=a[1]+b[1];coords[i++]=a[2]+b[2];
  }
  return coords;
}
function cycles(coords){
  const points=new Set();
  for(let i=0;i<coords.length;i+=3)points.add(coords[i]*1600+coords[i+1]*40+coords[i+2]);
  let count=1-points.size;
  for(const a of points)for(const d of [1600,40,1])if(points.has(a+d))count++;
  return count;
}
// A coordinate for each (mask, old cell, new cell) move. Two layouts
// differing in just one local choice can occupy identical coarse voxels.
export function tipDisplacements(p){
  const moves=new Set(p.mode==='tips'?tips.matches[p.match-1][0]:[]);
  return tips.moves.map((_,i)=>Number(moves.has(i)));
}
function shiftedTips(anchors,match){
  const [moves,witness]=tips.matches[match-1];
  const masks=[digits(anchors,0),digits(anchors,1)];
  for(const index of moves){
    const [label,old,position]=tips.moves[index],mask=masks[label];
    for(let i=0;i<mask.length;i+=3){
      if(mask[i]===old[0]&&mask[i+1]===old[1]&&mask[i+2]===old[2]){
        mask.set(position,i);break;
      }
    }
  }
  return {masks,witness,moved:moves.length};
}
function expand(anchors,children,word,masks){
  const root=masks?.[word[0]]??digits(anchors,word[0]);
  if(!children.length)return root;
  const output=new Uint16Array(612*root.length);
  let j=0;
  for(let g=0;g<anchors.length;g++){
    // One shared draw per anchor, independent of both mask and shift.
    const inside=masks?.[word[1]]??digits(children[g],word[1]);
    for(let k=0;k<4;k++){
      const i=12*g+3*k,x=root[i]*39,y=root[i+1]*39,z=root[i+2]*39;
      for(let a=0;a<inside.length;a+=3){
        output[j++]=x+inside[a];output[j++]=y+inside[a+1];output[j++]=z+inside[a+2];
      }
    }
  }
  return output;
}
export async function parallax(p){
  const pair=['original','tips'].includes(p.mode)?original:p.mode==='census'?examples[p.cycles]:await field(p.seed);
  const anchors=layout(pair);
  const children=p.depth===1?[]:p.mode==='field'?
    await Promise.all(anchors.map(a=>field(p.seed,a).then(layout))):anchors.map(()=>anchors);
  const words=[p.word,complement(p.word)].map(w=>w.slice(0,p.depth));
  const tip=p.mode==='tips'?shiftedTips(anchors,p.match):null;
  const reproduction=tip?{base:39,words,repeatRoot:true,
    masks:tip.masks.map(row=>Array.from({length:612},(_,i)=>Array.from(row.subarray(3*i,3*i+3))))}
    :{base:39,words,rootRoute:pair,anchors,shifts,
    childAnchors:p.mode==='field'?children:[],repeatRoot:p.mode!=='field'};
  return {words,pair,reproduction,tip,cycles:cycles(tip?.masks[0]??digits(anchors,0)),side:39**p.depth,
    clouds:words.map(word=>expand(anchors,children,word,tip?.masks))};
}

// Compare the integer multiplicities before any camera transform or rasterisation.
export function shadowDifference({clouds,side},axis){
  const delta=new Int16Array(side*side),i=(axis+1)%3,j=(axis+2)%3;
  for(const [idx,cloud] of clouds.entries()){
    const sign=idx===0?1:-1;
    for(let k=0;k<cloud.length;k+=3)delta[cloud[k+i]*side+cloud[k+j]]+=sign;
  }
  let count=0;
  for(const value of delta)if(value!==0)count++;
  return count;
}
