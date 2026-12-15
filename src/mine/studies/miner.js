import {constructionKey,patterns,readRecipe,recipe,studies,studyEntry,studyHash,spatialParent} from './catalogue.js';
import {tiltLimit} from './lobes.js';
import {lobeCloud} from './lobe-cloud.js';
import {bloom} from './bloom.js';
import {apply,mapsFor} from './lace.js';
import {parallax,tipDisplacements} from './parallax.js';

const version='spatial-geometry-v1';
const wrap=a=>((a+540)%360)-180;
const rad=a=>a*Math.PI/180;
const turn=a=>[Math.sin(rad(a)),Math.cos(rad(a))];

function mutate(parent,wide,symmetry,rng,index){
  const {kind,params:p}=parent,integer=(a,b)=>a+Math.floor(rng()*(b-a+1));
  const vary=(key,a,b,delta)=>wide?integer(a,b):integer(Math.max(a,p[key]-delta),Math.min(b,p[key]+delta));
  const roll=()=>wide?integer(-180,179):wrap(p.roll+integer(-52,52));
  switch(kind){
    case 'lobes':{
      const mode=wide?['tips','free','tips','trace'][index%4]:p.mode==='original'?'trace':p.mode;
      if(mode==='trace')return recipe(kind,{mode,rise:integer(24,60)*20});
      const n=wide?2*integer(mode==='free'?2:3,8):p.n;
      const reach=n>=10&&(wide?rng()<.5:p.reach===4)?4:2;
      const limit=tiltLimit({mode,n,reach});
      return recipe(kind,{mode,n,reach,angle:vary('angle',-limit,limit,36),
        ...(mode==='free'?{scale:vary('scale',wide?260:160,wide?550:560,65),rise:vary('rise',-1200,1200,240)}:{})});
    }
    case 'compass':return recipe(kind,{spokes:wide?integer(3,10):p.spokes,radius:vary('radius',120,300,34),roll:roll()});
    case 'borromean':return recipe(kind,{span:wide?2*integer(4,12):p.span,roll:roll()});
    case 'bloom':return recipe(kind,{size:vary('size',60,105,12),curve:vary('curve',0,100,25),roll:roll()});
    case 'sixfold':{
      const balanced=symmetry==='strict'||symmetry==='prefer'&&rng()<.78;
      const pattern=wide?integer(1,balanced?10:160):p.pattern;
      return recipe(kind,{pattern,roll:roll()});
    }
    case 'parallax':{
      const mode=wide?['field','census','tips'][index%3]:p.mode==='original'?'tips':p.mode;
      return recipe(kind,{mode,seed:integer(0,4294967295),cycles:integer(8,67),match:integer(2,480),
        word:wide?(rng()<.5?'00':'01'):p.word});
    }
  }
}

// Compare geometry at a common depth and budget within each family. Using
// repeatable addresses keeps point count, view and render quality out of the score.
function distribution(points){
  const n=points.length/3,values=[[],[],[],[]];
  for(let i=0;i<points.length;i+=3){
    for(let j=0;j<3;j++)values[j].push(Math.abs(points[i+j]));
    values[3].push(Math.hypot(points[i],points[i+1],points[i+2]));
  }
  return values.flatMap(v=>{
    v.sort((a,b)=>a-b);
    return [.15,.4,.7,.95].map(t=>v[Math.floor(t*n)]);
  });
}
function edgeSample(maps){
  const points=[];
  for(const m of maps){
    for(let i=0;i<Math.min(20,maps.length);i++){
      const child=maps[Math.floor(i*maps.length/Math.min(20,maps.length))];
      const [x,y,z]=apply(m,apply(child,[1,0,0]));
      points.push(2*x-1,4*y,4*z);
    }
  }
  return distribution(points);
}
export async function describe({kind,params:p}){
  if(kind==='parallax'){
    const {clouds,cycles,tip}=await parallax({...p,depth:1});
    // Compare both actual digit sets, including small movements of tips.
    const density=new Array(64).fill(0);
    for(const cloud of clouds)for(let i=0;i<cloud.length;i+=3){
      density[16*Math.floor(cloud[i]/10)+4*Math.floor(cloud[i+1]/10)+Math.floor(cloud[i+2]/10)]+=1/15;
    }
    return [cycles/20,(tip?.moved??0)/24,+(p.mode==='field'),+(p.word[0]===p.word[1]),
      ...density,...tipDisplacements(p).map(moved=>moved*.28)];
  }
  if(kind==='lobes'){
    const {model:m,positions}=lobeCloud({...p,depth:5,part:'all'},2048,false);
    return [m.n/6,m.r*4,m.h,m.contacts.length?1:0,Math.sin(m.alpha),Math.cos(m.alpha),...distribution(positions)];
  }
  if(kind==='bloom'){
    const {positions}=bloom({...p,depth:4,part:0},4096);
    return [p.size/25,p.curve/100,...turn(p.roll),...distribution(positions).map(x=>x*20)];
  }
  const features=[...turn(p.roll),...edgeSample(mapsFor({kind,params:p}))];
  if(kind==='sixfold'){
    const {edges,turns}=patterns[p.pattern-1];
    // Cyclic correlations count relative spoke/rim placements, independent of sector zero.
    for(const a of [0,6])for(const b of [0,6])for(let shift=0;shift<6;shift++){
      features.push(edges.filter(e=>e>=a&&e<a+6&&edges.includes(b+(e+shift)%6)).length/3);
    }
    features.push(turns/3);
  }else if(kind==='compass')features.push(p.spokes/3,p.radius/100);
  else features.push(p.span/8);
  return features;
}
const distance=(a,b)=>Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0)/a.length);
export async function mineSpatial(options,progress=()=>{}){
  const {seed,rounds,population,ruleMode}=options;
  const total=rounds*population;
  if(!Number.isInteger(total)||total<1||total>144||!Number.isInteger(seed))throw Error('Invalid spatial search size or seed.');
  const parents=options.parents.map(e=>readRecipe(e.config)),kind=parents[0].kind;
  if(parents.some(p=>p.kind!==kind))throw Error('Select one spatial family per batch.');
  let state=seed>>>0;
  const rng=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const known=new Map();
  for(const c of [...parents,...(options.archive?.records??[]).map(e=>readRecipe(e.config))]){
    if(c.kind===kind)known.set(constructionKey(c),c);
  }
  const pool=new Map(),wide=ruleMode==='explore',seen=new Set(options.archive?.seen??[]);
  const symmetryMode=wide&&kind==='sixfold'?options.symmetryMode:'fixed';
  for(let i=0;i<total;i++){
    for(let retry=0;retry<30;retry++){
      // When the finite height/cycle grid is exhausted, broad searches
      // can continue along one of the other branches.
      const choice=wide&&retry>=10?i+retry:i;
      const config=mutate(parents[Math.floor(rng()*parents.length)],wide,symmetryMode,rng,choice);
      const key=constructionKey(config);
      if(!known.has(key)&&!pool.has(key)&&!seen.has(key)){pool.set(key,config);break;}
    }
  }
  const reference=[...known.values()],batch=[...pool.values()],vectors=[];
  for(const config of [...reference,...batch]){
    vectors.push(await describe(config));
    if(vectors.length%12===0)progress({phase:'Comparing '+studies[kind].name,completed:vectors.length,total:known.size+pool.size});
  }
  // Nearest neighbours include the rest of this batch. A dense cluster of
  // nearly identical offspring should not dominate the recommendations.
  const discoveries=batch.map((config,i)=>{
    const index=known.size+i;
    const nearest=vectors.map((v,j)=>index===j?Infinity:distance(v,vectors[index])).sort((a,b)=>a-b).slice(0,Math.min(5,vectors.length-1));
    const noveltyScore=nearest.reduce((s,x)=>s+x,0)/nearest.length;
    return {...spatialParent(studyEntry(config)),noveltyScore,miningDescriptorVersion:version};
  }).sort((a,b)=>b.noveltyScore-a.noveltyScore);
  const candidates=discoveries.slice(0,Math.ceil(discoveries.length/6));
  const archiveRecords=[...reference,...batch].slice(-180).map(c=>spatialParent(studyEntry(c)));
  const metadata={attemptedOffspring:total,descriptorVersion:version,evaluation:{kind},referenceCount:known.size};
  const receipt={evaluatorVersion:version,seed,ruleMode,symmetryMode,kind,referenceCount:known.size,
    parents:parents.map(studyHash),recommendations:candidates.map(e=>e.id)};
  return {discoveries,candidates,archiveRecords,metadata,receipt};
}
