import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const identity=[1,0,0,0,1,0,0,0,1];
const canonical=value=>Array.isArray(value)?`[${value.map(canonical).join(',')}]`:value&&typeof value==='object'?`{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`:JSON.stringify(value);
const numbered=labels=>{const unique=[...new Set(labels)].sort();return labels.map(x=>unique.indexOf(x));};

/** Sufficient exact-decimal bisimulation, not a complete geometric equivalence test. */
export function reduceTypes(config){
  const ids=config.components.map(c=>c.id),index=new Map(ids.map((id,i)=>[id,i]));
  const seeds=config.components.map(c=>(config.constructionMode??'replacement')==='condensation'?canonical(c.seed):'homogeneous');
  let partition=numbered(seeds);
  for(let step=0;step<=ids.length;step++){
    const signatures=ids.map((id,i)=>canonical({seed:seeds[i],images:[...new Set(config.rules.filter(r=>r.from===id).map(r=>canonical({matrix:r.matrix??identity,translation:r.translation??[0,0,0],target:partition[index.get(r.to)]})))].sort()}));
    const next=numbered(signatures);
    const stable=ids.every((_,i)=>ids.every((_,j)=>(partition[i]===partition[j])===(next[i]===next[j])));
    partition=next;if(stable)break;
  }
  const classes=[...new Set(partition)].map(block=>ids.filter((_,i)=>partition[i]===block));
  const reducedRules=classes.map(group=>{
    const id=group[0];return {types:group,distinctImages:[...new Set(config.rules.filter(r=>r.from===id).map(r=>canonical({matrix:r.matrix??identity,translation:r.translation??[0,0,0],target:partition[index.get(r.to)]})))].length};
  });
  return {originalTypes:ids.length,reducedTypes:classes.length,classes,reducedRules,
    sufficientReduction:classes.length<ids.length,
    scope:'Exact equality of stored numeric seed/map descriptions, with union duplicates removed and target blocks refined. Under contraction, uniqueness proves equal type attractors inside each block. Distinct initial placements are preserved; missed equivalences and floating representations of algebraically equal formulas remain possible.'};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
  const catalogue=JSON.parse(fs.readFileSync(path.join(root,'public/catalogue.json'),'utf8'));
  const candidates=catalogue.shortlist.map(id=>{const record=catalogue.candidates.find(c=>c.id===id);return {id,name:record.name,...reduceTypes(record.config)};});
  fs.writeFileSync(path.join(root,'public/research/type-reduction-audit.json'),JSON.stringify({generatedFrom:catalogue.metadata.generatedAt,shortlist:candidates,interpretation:'Sufficient type identifications only; no full topological classification or global affine-conjugacy search.'},null,2)+'\n');
  console.log(JSON.stringify(candidates.map(({id,originalTypes,reducedTypes})=>({id,originalTypes,reducedTypes})),null,2));
}
