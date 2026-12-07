/** Independent finite-coefficient equivariance checks. No family labels are trusted.
 * The action is linear and orthogonal about the origin; its optional typePermutation
 * sends each type to another type. Equality is numerical, not an interval certificate.
 */
import {IDENTITY,matMul,matVec,transpose,rotation,norm,sub,determinant,applyAffine} from '../engine/math.js';

const distance=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const finiteMatrix=m=>Array.isArray(m)&&m.length===9&&m.every(Number.isFinite);
const identity=()=>({matrix:[...IDENTITY],translation:[0,0,0]});
export function cyclicGroup(order){
  if(!Number.isInteger(order)||order<2||order>12)throw new Error('Cyclic order must be an integer from 2 to 12');
  return Array.from({length:order},(_,k)=>({matrix:rotation('z',2*Math.PI*k/order)}));
}
export function conjugateMap(map,g){const G=g.matrix??g;return {matrix:matMul(matMul(G,map.matrix??IDENTITY),transpose(G)),translation:matVec(G,map.translation??[0,0,0])};}

// The v2 compiler emits polygonal graph seeds. Restrict this witness to exact stored
// segments: sampling an arbitrary smooth curve would not prove its seed symmetry.
function segments(seed){
  if(seed.type!=='graph')throw new Error('Independent seed symmetry currently requires a polygonal graph seed');
  if(seed.matrix||seed.translation)throw new Error('Seed-local transforms require an explicit transformed graph');
  if(!Array.isArray(seed.vertices)||!seed.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw new Error('Seed vertices must be finite 3D points');
  return seed.edges.flatMap(path=>{if(!Array.isArray(path)||path.length<2||!path.every(i=>Number.isInteger(i)&&i>=0&&i<seed.vertices.length))throw new Error('Invalid seed edge path');return path.slice(1).map((v,i)=>[seed.vertices[path[i]],seed.vertices[v]]);});
}
const segmentDistance=(a,b)=>Math.min(Math.max(norm(sub(a[0],b[0])),norm(sub(a[1],b[1]))),Math.max(norm(sub(a[0],b[1])),norm(sub(a[1],b[0]))));
const mapDistance=(a,b)=>Math.max(distance(a.matrix??IDENTITY,b.matrix??IDENTITY),norm(sub(a.translation??[0,0,0],b.translation??[0,0,0])));

/** A bijection is required: a single target cannot stand in for several missing maps. */
function multisetMatch(source,target,metric,tolerance){
  if(source.length!==target.length)return {valid:false,residual:Infinity};
  const edges=source.map(a=>target.map((b,j)=>({j,d:metric(a,b)})).filter(x=>x.d<=tolerance).sort((a,b)=>a.d-b.d));
  if(edges.some(list=>!list.length))return {valid:false,residual:Infinity};
  const match=Array(target.length).fill(-1),residuals=Array(source.length).fill(0);
  function augment(i,seen){for(const {j,d} of edges[i])if(!seen.has(j)){seen.add(j);if(match[j]===-1||augment(match[j],seen)){match[j]=i;residuals[i]=d;return true;}}return false;}
  for(let i=0;i<source.length;i++)if(!augment(i,new Set()))return {valid:false,residual:Infinity};
  return {valid:true,residual:Math.max(0,...residuals)};
}

export function verifyFamilySymmetry(config,{tolerance=1e-9,maxSegments=4096,maxRules=256}={}){
  const result={valid:false,verified:false,order:0,tolerance,status:'not verified',arithmetic:'floating-point residual check; not an exact or interval certificate',checks:{group:false,types:false,seeds:false,maps:false,roots:false},maxResidual:0,errors:[]};
  try{
    if(!(Number.isFinite(tolerance)&&tolerance>0&&tolerance<=1e-5))throw new Error('Invalid symmetry tolerance');
    const group=config.symmetryAction?.group;if(!Array.isArray(group)||group.length<2||group.length>24)throw new Error('No supported nontrivial symmetry action is declared');
    if(!Array.isArray(config.components)||!config.components.length||!Array.isArray(config.rules)||!config.rules.length)throw new Error('Symmetry requires nonempty components and rules');
    result.order=group.length;const types=config.components.map(c=>c.id),typeSet=new Set(types);
    if(typeSet.size!==types.length)throw new Error('Duplicate component types');
    for(const rule of config.rules)if(!typeSet.has(rule.from)||!typeSet.has(rule.to)||!finiteMatrix(rule.matrix??IDENTITY)||!Array.isArray(rule.translation??[0,0,0])||(rule.translation??[0,0,0]).length!==3||!(rule.translation??[0,0,0]).every(Number.isFinite))throw new Error('Invalid typed affine rule');
    for(const root of config.initial??types.map(type=>({type})))if(!typeSet.has(root.type)||!finiteMatrix(root.matrix??IDENTITY)||!Array.isArray(root.translation??[0,0,0])||(root.translation??[0,0,0]).length!==3||!(root.translation??[0,0,0]).every(Number.isFinite))throw new Error('Invalid initial placement');
    if(config.rules.length>maxRules)throw new Error('Rule budget exceeds independent symmetry check');
    const permutation=g=>Object.fromEntries(types.map(t=>[t,g.typePermutation?.[t]??t]));
    const typeActions=group.map(permutation);
    for(const [i,g] of group.entries()){
      if(!finiteMatrix(g.matrix)||g.translation?.some(x=>x!==0))throw new Error('Only finite linear orthogonal symmetry actions are supported');
      const residual=distance(matMul(g.matrix,transpose(g.matrix)),IDENTITY);result.maxResidual=Math.max(result.maxResidual,residual);
      if(residual>tolerance||Math.abs(Math.abs(determinant(g.matrix))-1)>tolerance)throw new Error(`Action ${i} is not orthogonal`);
      if(new Set(Object.values(typeActions[i])).size!==types.length||Object.values(typeActions[i]).some(t=>!typeSet.has(t)))throw new Error(`Action ${i} is not a type permutation`);
    }
    result.checks.types=true;
    if(!group.some((g,i)=>distance(g.matrix,IDENTITY)<=tolerance&&types.every(t=>typeActions[i][t]===t)))throw new Error('Action lacks an identity');
    for(let i=0;i<group.length;i++)for(let j=0;j<group.length;j++){
      const product=matMul(group[i].matrix,group[j].matrix);
      if(!group.some((g,k)=>distance(product,g.matrix)<=tolerance&&types.every(t=>typeActions[k][t]===typeActions[i][typeActions[j][t]])))throw new Error('Declared action is not closed under composition');
    }
    // Duplicate group elements must not inflate the asserted order.
    for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++)if(distance(group[i].matrix,group[j].matrix)<=tolerance)throw new Error('Spatial action must be faithful: duplicate spatial matrices');
    result.checks.group=true;
    const seeds=new Map(config.components.map(c=>[c.id,segments(c.seed)]));
    if([...seeds.values()].some(s=>!s.length))throw new Error('Seed graphs require nonempty edges');
    if([...seeds.values()].some(s=>s.length>maxSegments))throw new Error('Seed segment budget exceeds independent symmetry check');
    let seedOK=true,mapOK=true,rootOK=true;
    const roots=config.initial??types.map(type=>({type}));
    for(const [index,g] of group.entries()){
      const typesFor=typeActions[index];
      for(const type of types){
        const source=seeds.get(type).map(s=>s.map(p=>matVec(g.matrix,p))),target=seeds.get(typesFor[type]);
        const match=multisetMatch(source,target,segmentDistance,tolerance);seedOK&&=match.valid;if(match.valid)result.maxResidual=Math.max(result.maxResidual,match.residual);
      }
      const transformed=config.rules.map(rule=>({...conjugateMap(rule,g),from:typesFor[rule.from],to:typesFor[rule.to]}));
      const rules=multisetMatch(transformed,config.rules,(a,b)=>a.from===b.from&&a.to===b.to?mapDistance(a,b):Infinity,tolerance);mapOK&&=rules.valid;if(rules.valid)result.maxResidual=Math.max(result.maxResidual,rules.residual);
      // G(initial(K_t)) = (G initial G^-1)(K_{g(t)}), so identity placements work
      // precisely because the action also preserves the corresponding type set.
      const transformedRoots=roots.map(root=>({...conjugateMap(root,g),type:typesFor[root.type]}));
      const matches=multisetMatch(transformedRoots,roots,(a,b)=>a.type===b.type?mapDistance(a,b):Infinity,tolerance);rootOK&&=matches.valid;if(matches.valid)result.maxResidual=Math.max(result.maxResidual,matches.residual);
    }
    Object.assign(result.checks,{seeds:seedOK,maps:mapOK,roots:rootOK});
    if(!seedOK)result.errors.push('Seed segment sets are not compatible with the group action');
    if(!mapOK)result.errors.push('Typed recursive map multisets are not closed under conjugacy');
    if(!rootOK)result.errors.push('Initial placements and types are not compatible with the group action');
    result.valid=result.verified=Object.values(result.checks).every(Boolean);result.status=result.valid?'numerically verified complete symmetry action':'symmetry action failed';
  }catch(error){result.errors.push(error.message);}
  return result;
}

/** Check real endpoint joins independently of compiler names and cached claims. */
export function verifyPortConnections(config,{tolerance=1e-9}={}){
  const errors=[];let maxResidual=0,allEdgesCovered=true,seedConnected=true,endpointsValid=true;
  try{
    if(!(Number.isFinite(tolerance)&&tolerance>0&&tolerance<=1e-5))throw new Error('Invalid endpoint tolerance');
    if(!Array.isArray(config.components)||!config.components.length||!Array.isArray(config.rules)||!config.rules.length)throw new Error('Port witness requires nonempty components and rules');
    const byType=new Map(config.components.map(c=>[c.id,c]));if(byType.size!==config.components.length)throw new Error('Duplicate component types');
    if(config.rules.some(r=>!byType.has(r.from)||!byType.has(r.to)))throw new Error('Unknown rule type');
    for(const component of config.components){
      const seed=component.seed,ports=component.ports;if(seed.type!=='graph'||!ports||ports.length!==2)throw new Error('Missing graph ports');
      if(!ports.every(i=>Number.isInteger(i)&&i>=0&&i<seed.vertices.length)||ports[0]===ports[1]||!(norm(sub(seed.vertices[ports[0]],seed.vertices[ports[1]]))>tolerance))throw new Error('Ports must name distinct finite graph vertices');
      const ss=segments(seed),seen=new Set([ports[0]]),todo=[ports[0]],adj=seed.vertices.map(()=>[]);
      if(!ss.length)throw new Error('Seed graphs require nonempty edges');
      for(const path of seed.edges)for(let i=1;i<path.length;i++){adj[path[i-1]].push(path[i]);adj[path[i]].push(path[i-1]);}
      while(todo.length)for(const v of adj[todo.pop()])if(!seen.has(v)){seen.add(v);todo.push(v);}
      if(seen.size!==seed.vertices.length){seedConnected=false;errors.push(`${component.id} seed is not a connected graph`);}
      const targets=[];
      for(const rule of config.rules.filter(r=>r.from===component.id)){
        if(!finiteMatrix(rule.matrix)||!Array.isArray(rule.translation)||rule.translation.length!==3||!rule.translation.every(Number.isFinite))throw new Error('Nonfinite affine rule');
        const child=byType.get(rule.to);if(!child?.ports)throw new Error('Child ports are missing');
        const target=rule.targetVertices;if(!Array.isArray(target)||target.length!==2||target.some(i=>!Number.isInteger(i)||!seed.vertices[i]))throw new Error('Rule target vertices are missing');
        const residual=Math.max(...target.map((v,i)=>norm(sub(applyAffine(rule,child.seed.vertices[child.ports[i]]),seed.vertices[v]))));maxResidual=Math.max(maxResidual,residual);if(!Number.isFinite(residual)||residual>tolerance){endpointsValid=false;errors.push(`Rule ${rule.id} does not match its child ports`);}targets.push(target.map(i=>seed.vertices[i]));
      }
      const coverage=multisetMatch(targets,ss,segmentDistance,tolerance);allEdgesCovered&&=coverage.valid;
    }
    const coverageRequired=(config.constructionMode??'replacement')==='replacement';
    if(coverageRequired&&!allEdgesCovered)errors.push('Replacement connections require every seed segment to receive its child map');
    return {valid:errors.length===0,allEdgesCovered,coverageRequired,seedConnected,endpointsValid,maxResidual,tolerance,errors,status:errors.length?'endpoint joins failed':'numerically verified connected seed graphs and child endpoint joins',proofScope:'Endpoint identities and finite graph connectivity are checked numerically. Replacement additionally requires complete edge coverage; retained seeds may contain extra connected curves. No limit topology or embedded linking class follows solely from this check.'};
  }catch(error){errors.push(error.message);return {valid:false,allEdgesCovered:false,seedConnected:false,endpointsValid:false,maxResidual,tolerance,errors,status:'endpoint joins unavailable'};}
}
