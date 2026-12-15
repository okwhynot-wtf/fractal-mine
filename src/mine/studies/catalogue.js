import {lobeDefaults,lobeChecks,canonicalLobes,lobePresets,presetIndex} from './lobes.js';
import placements from './placements.json' with {type:'json'};

export const studySchema='fractal-mine-study-v1';
export const studyKey='fractal-mine-saved-studies-v1';
export const studies={
  lobes:{
    name:'Sixfold',feature:'Alternating lobes',tags:['rotational symmetry','tilted lobes','self-similar sets'],
    description:'Copies tilt up and down around a ring. Follow the first lobe inward or change how neighbouring tips meet.',
    defaults:lobeDefaults
  },
  sixfold:{
    name:'Sixfold Lace',feature:'42× recursive zoom',tags:['linked loops','rotational symmetry','Brunnian triple','connected scaffold'],
    description:'Place six groups of three rings on a wheel, then turn the groups around their edges. Ten of the 160 layouts keep rotational symmetry.',
    defaults:{pattern:1,roll:0,depth:2,part:'all'},film:'Rim · 22 seconds'
  },
  parallax:{
    name:'Parallax',feature:'Three matching shadows',tags:['matching shadows','linked loops','spatial graphs','stochastic'],
    description:'Turn the two structures together. Stop on X, Y or Z and their shadows agree, down to the number of cells behind each spot.',
    defaults:{mode:'field',seed:17,cycles:67,match:2,depth:2,word:'00',part:'pair'},film:'Seed 17 · 18 seconds'
  },
  compass:{
    name:'Compass Lace',feature:'Fivefold wheel',tags:['rotational symmetry','connected scaffold','spatial graphs'],
    description:'Every edge becomes the spine of a smaller wheel. Choose three to ten spokes and change how the next generation turns.',
    defaults:{spokes:5,radius:200,roll:0,depth:4,part:'all'}
  },
  borromean:{
    name:'Borromean Loom',feature:'Three interlocked rings',tags:['Brunnian triple','linked loops','connected scaffold'],
    description:'Three rectangular rings hold one another in place. Ignore the supporting network and remove any ring. The other two can come apart.',
    defaults:{roll:0,span:8,depth:3,part:'all'}
  },
  bloom:{
    name:'Spatial Bloom',feature:'Twelve curved copies',tags:['curved maps','rotational symmetry','polyhedral symmetry'],
    description:'Twelve lobes surround a central opening. Adjust the bend, size and rotation of every smaller copy.',
    defaults:{roll:0,size:100,curve:100,depth:5,part:0}
  }
};

const alternating='0,2,4,7,9,11';
export const patterns=[...placements].sort((a,b)=>b.turns-a.turns || b.edges[0]-a.edges[0] ||
  Number(b.edges.join()===alternating)-Number(a.edges.join()===alternating));
export function placementName(n){
  const p=patterns[n-1];
  return n===1?'Rim':n===2?'Spokes':p.edges.join()===alternating?'Alternating':'Wheel '+n;
}
const between=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const roll=x=>between(x,-180,179);
export const compassDepth=spokes=>spokes<=5?5:4;
const checks={
  lobes:lobeChecks,
  sixfold:{roll,pattern:x=>between(x,1,160),depth:x=>between(x,1,2),part:x=>['all','rings','frame','single'].includes(x)},
  parallax:{mode:x=>['original','census','field','tips'].includes(x),seed:x=>between(x,0,4294967295),cycles:x=>between(x,8,67),match:x=>between(x,1,480),depth:x=>between(x,1,2),word:x=>['00','01','10','11'].includes(x),part:x=>['pair','both','first','second'].includes(x)},
  compass:{roll,spokes:x=>between(x,3,10),radius:x=>between(x,120,300),depth:x=>between(x,1,5),part:x=>['all','rim','spokes','axis'].includes(x)},
  borromean:{roll,span:x=>between(x,8,24)&&x%2===0,depth:x=>between(x,1,3),part:x=>['all','rings','pair','gold','teal','purple'].includes(x)},
  bloom:{roll,size:x=>between(x,60,105),curve:x=>between(x,0,100),depth:x=>between(x,1,8),part:x=>between(x,0,12)}
};
export function recipe(kind,options={}){
  if(typeof kind!=='string'||!Object.hasOwn(studies,kind)||!options||typeof options!=='object'||Array.isArray(options))
    throw Error('Unknown spatial study.');
  const spec=studies[kind],params={...spec.defaults};
  for(const [key,value] of Object.entries(options)){
    if(!Object.hasOwn(params,key)||!checks[kind][key](value))throw Error('Invalid study setting for '+spec.name+'.');
    params[key]=value;
  }
  if(kind==='compass'&&params.depth>compassDepth(params.spokes))throw Error('Choose a lower level for this wheel.');
  if(kind==='lobes')return {schema:studySchema,kind,params:canonicalLobes(params)};
  if(kind==='parallax'){
    if(params.mode!=='tips')params.match=spec.defaults.match;
    if(params.mode!=='field')params.seed=spec.defaults.seed;
    if(params.mode!=='census')params.cycles=spec.defaults.cycles;
  }
  return {schema:studySchema,kind,params};
}
export function readRecipe(data){
  if(data?.schema!==studySchema||!data.params)throw Error('Unknown study recipe.');
  return recipe(data.kind,data.params);
}
export function studyHash(data){
  const {kind,params}=readRecipe(data),q=new URLSearchParams();
  for(const [key,value] of Object.entries(params))if(value!==studies[kind].defaults[key])q.set(key,value);
  return '#study-'+kind+(q.size?'?'+q:'');
}
export function parseStudy(hash){
  if(!hash.startsWith('#study-'))return null;
  if(hash.length>512||hash.split('?').length>2)throw Error('Invalid study link.');
  const [kind,query]=hash.slice(7).split('?'),defaults=recipe(kind).params,params=Object.create(null);
  for(const [key,text] of new URLSearchParams(query)){
    if(Object.hasOwn(params,key))throw Error('Repeated study setting.');
    params[key]=typeof defaults[key]==='number'&&/^-?\d{1,10}$/.test(text)?Number(text):text;
  }
  return recipe(kind,params);
}
export function studyEntry(data){
  const {kind,params:p}=readRecipe(data),s=studies[kind];
  const index=kind==='lobes'?presetIndex(p):-1;
  const variant={
    lobes:index<0?p.n+' lobes · '+(p.mode==='trace'?'height '+p.rise/1000:p.angle+'°'):lobePresets[index][0],
    sixfold:kind==='sixfold'?placementName(p.pattern):'',
    parallax:p.mode==='tips'?'Tip match '+p.match:p.mode==='field'?'Seed '+p.seed:p.mode==='original'?'Original':p.cycles+' cycles',
    borromean:p.span+' units',bloom:p.part?'Lobe '+p.part:p.size===100&&p.curve===100?'Whole bloom':p.size+'% · bend '+p.curve+'%',compass:p.spokes+' spokes'
  }[kind];
  const part=typeof p.part==='string'&&!['all','pair'].includes(p.part)?' · '+p.part:'';
  const image=kind==='lobes'?(index>0?'lobes-'+index:'lobes'):kind==='sixfold'&&[2,3].includes(p.pattern)?placementName(p.pattern).toLowerCase():
    p.mode==='original'||p.mode==='tips'?'original':p.mode==='census'?'cycles':kind;
  return {id:studyHash(data).slice(1),study:data,name:index===0?variant:s.name+' · '+variant+(p.roll?' · '+p.roll+'°':''),
    detail:(kind==='compass'?'r '+p.radius/1000+' · ':'')+(kind==='parallax'?p.word.slice(0,p.depth)+' / '+complement(p.word).slice(0,p.depth)+' · ':'')+'Level '+p.depth+part+(kind==='lobes'&&p.mode==='free'?' · r '+p.scale/1000+' · h '+p.rise/1000:''),
    preview:'studies/'+image+'.webp',tags:kind==='sixfold'&&patterns[p.pattern-1].turns===1?s.tags.filter(t=>t!=='rotational symmetry'):s.tags};
}
// Viewing just one component, changing depth or swapping the two masks
// does not create a new structure.
export function constructionKey({kind,params:p}){
  const {depth,part}=studies[kind].defaults;
  const opts={...p,depth,part};
  if(kind==='parallax'){
    opts.word=p.word[0]===p.word[1]?'00':'01';
    if(p.mode==='tips'&&p.match===1)opts.mode='original';
  }
  return studyHash(recipe(kind,opts));
}
export const complement=word=>[...word].map(d=>d==='0'?'1':'0').join('');
export const startingPoints=[
  recipe('lobes'),recipe('sixfold'),recipe('parallax'),recipe('compass'),recipe('borromean'),recipe('bloom'),
  ...lobePresets.slice(1).map(([,opts])=>recipe('lobes',opts)),
  recipe('sixfold',{pattern:2}),recipe('sixfold',{pattern:3}),
  recipe('parallax',{mode:'original'}),recipe('parallax',{mode:'census'}),
  recipe('compass',{spokes:7,radius:245,roll:65}),recipe('compass',{spokes:3,radius:165,roll:-35}),
  recipe('borromean',{span:14,roll:75}),recipe('borromean',{span:20,roll:-48}),
  recipe('bloom',{roll:65,size:86,curve:45}),recipe('bloom',{roll:-120,size:105,curve:0})
].map(studyEntry);
export const spatialFamilies=Object.entries(studies).map(([id,{name,description}])=>({id,name,description}));
export const spatialParent=({id,name,study})=>({id,name,config:study});

// Keep nonlinear and address-dependent records out of the affine recipe validator.
export class StudyCollection{
  items=[];
  constructor(storage){this.storage=storage;}
  load(){
    const items=JSON.parse((this.storage??localStorage).getItem(studyKey)??'[]');
    if(!Array.isArray(items))throw Error('Cannot read saved spatial studies.');
    this.items=items.map(r=>({...studyEntry(readRecipe(r)),favourite:r.favourite===true}));
    return this.items;
  }
  get records(){return this.items.map(e=>({...e.study,favourite:e.favourite}));}
  get favourites(){return this.items.filter(e=>e.favourite);}
  change(record,action='save'){
    const entry=studyEntry(record),old=this.load().find(i=>i.id===entry.id);
    const items=this.items.filter(i=>i.id!==entry.id);
    if(action!=='remove')items.unshift({...entry,favourite:action==='toggle'?!old?.favourite:!!(old?.favourite||record.favourite===true)});
    (this.storage??localStorage).setItem(studyKey,JSON.stringify(items.map(e=>({...e.study,favourite:e.favourite}))));
    this.items=items;
    return old;
  }
}
