import {IDENTITY,add,sub,mul,norm,normalize,cross,matMul,transpose,matVec,rotation,scaleMatrix,applyAffine} from './math.js';

const finitePoint=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const columns=(a,b,c)=>[a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2]];
function axisFrame(direction){const x=normalize(direction),k=[0,1,2].sort((a,b)=>Math.abs(x[a])-Math.abs(x[b]))[0],helper=[0,0,0];helper[k]=1;const y=normalize(cross(helper,x)),z=cross(x,y);return columns(x,y,z);}

/** Exact construction formula (evaluated in floating arithmetic): A↦U, B↦V. */
export function portSimilarity(A,B,U,V,roll=0){
  if(![A,B,U,V].every(finitePoint)||!Number.isFinite(roll))throw new Error('Port similarities require finite 3D endpoints and a finite roll');
  const source=sub(B,A),target=sub(V,U),sourceLength=norm(source),targetLength=norm(target);
  if(!(sourceLength>0&&targetLength>0))throw new Error('Source ports and target edge endpoints must be distinct');
  const scale=targetLength/sourceLength,sourceFrame=axisFrame(source),targetFrame=axisFrame(target);
  const R=matMul(rotation(target,roll),matMul(targetFrame,transpose(sourceFrame))),matrix=matMul(scaleMatrix(scale),R),translation=sub(U,matVec(matrix,A));
  return {matrix,translation,scale,rotation:R};
}

function scaffoldGeometry(vertices,paths,ports){
  if(!Array.isArray(vertices)||vertices.length<2||!vertices.every(finitePoint))throw new Error('Scaffold vertices must be finite 3D points');
  if(!Array.isArray(paths)||!paths.length)throw new Error('Scaffold needs edge paths');
  if(!Array.isArray(ports)||ports.length!==2||!ports.every(p=>Number.isInteger(p)&&p>=0&&p<vertices.length)||ports[0]===ports[1])throw new Error('ports must name two different vertex indices');
  const edges=[];for(const path of paths){if(!Array.isArray(path)||path.length<2||!path.every(v=>Number.isInteger(v)&&v>=0&&v<vertices.length))throw new Error('Scaffold edge path contains an invalid vertex');for(let i=1;i<path.length;i++){if(norm(sub(vertices[path[i]],vertices[path[i-1]]))===0)throw new Error('Scaffold has a zero-length edge');edges.push([path[i-1],path[i]]);}}
  const adjacency=vertices.map(()=>[]);for(const [a,b] of edges){adjacency[a].push(b);adjacency[b].push(a);}const seen=new Set([ports[0]]),todo=[ports[0]];while(todo.length)for(const v of adjacency[todo.pop()])if(!seen.has(v)){seen.add(v);todo.push(v);}
  if(seen.size!==vertices.length)throw new Error('Scaffold graph must be connected, with no isolated vertices');
  const uniqueEdges=new Set(edges.map(([a,b])=>[Math.min(a,b),Math.max(a,b)].join(',')));
  return {edges,sourceLength:norm(sub(vertices[ports[1]],vertices[ports[0]])),betti1:uniqueEdges.size-vertices.length+1};
}

/** Compile a connected spatial graph into a homogeneous port-aligned IFS. */
export function compileScaffold(options){
  const {vertices,edges:paths,ports=[0,1]}=options,{edges,sourceLength,betti1}=scaffoldGeometry(vertices,paths,ports),componentId='scaffold';
  if(!(sourceLength>0))throw new Error('The two source port positions must differ');
  const rolls=edges.map((_,i)=>options.rolls?.[i]??options.roll??0),rules=edges.map(([u,v],i)=>{
    const map=portSimilarity(vertices[ports[0]],vertices[ports[1]],vertices[u],vertices[v],rolls[i]);
    if(!(map.scale<1))throw new Error(`Scaffold edge ${i} does not contract: edge length / port separation = ${map.scale}`);
    return {id:`edge-${i}`,from:componentId,to:componentId,matrix:map.matrix,translation:map.translation,scaffoldEdge:[u,v],roll:rolls[i]};
  });
  const maxScale=Math.max(...rules.map(r=>norm(sub(vertices[r.scaffoldEdge[1]],vertices[r.scaffoldEdge[0]]))/sourceLength));
  return {
    id:options.id??'port-scaffold',name:options.name??'Port-aligned spatial scaffold',family:options.family??'edge-scaffold',experiment:options.experiment??13,
    constructionMode:'replacement',components:[{id:componentId,label:'Connected scaffold',seed:{type:'graph',vertices,edges:paths}}],rules,initial:[{type:componentId}],depth:options.depth??2,
    exactScaffold:true,grammarMutated:true,
    parameters:{scale:maxScale,twist:options.twist??options.roll??0,offset:options.offset??0,count:options.loopCount??betti1,seedType:'graph',...options.parameters},
    symmetry:options.symmetry??{declared:'not asserted',verified:false},
    notes:options.notes??'Each similarity sends the two source ports to a scaffold edge. Connected finite approximants converge to a connected, path-connected attractor; individual seed loops need not survive as embedded circles.',
    scaffold:{construction:'port-aligned-similarities',component:componentId,ports,rolls,edgeCount:edges.length,vertexCount:vertices.length,sourcePortDistance:sourceLength,maxScale,seedCombinatorialBetti1:betti1,proofScope:'The exact parametric port-alignment formulas define the mathematical family; stored matrices are floating evaluations of those formulas.',connectivityTheorem:'Connected finite endpoint graph + exact port alignment + strict contraction ⇒ connected attractor; connected finite IFS attractors are path-connected.',theoremURL:'https://arxiv.org/abs/1910.08850'}
  };
}

/** Recheck the compiler metadata, so editing matrices cannot silently retain its theorem label. */
export function validateScaffold(config,tolerance=1e-10){
  if(!config.scaffold)return null;const errors=[];
  try{
    if(config.constructionMode!=='replacement')errors.push('The scaffold certificate is for homogeneous replacement mode.');
    if(config.components.length!==1||(config.initial??[]).length!==1)errors.push('The certificate requires one type and one initial placement.');
    if(config.scaffoldConstraintsBroken)errors.push('A mutation explicitly invalidated the port-alignment constraints.');
    const component=config.components.find(c=>c.id===config.scaffold.component);if(!component||component.seed.type!=='graph')throw new Error('Scaffold component is missing or is no longer a graph');
    const {vertices,edges:paths}=component.seed,ports=config.scaffold.ports,geometry=scaffoldGeometry(vertices,paths,ports);
    if(geometry.edges.length!==config.rules.length)errors.push('The number of rules no longer matches the scaffold segments.');
    let residual=0,maxScale=0;
    for(const [i,edge] of geometry.edges.entries()){
      const rule=config.rules[i];if(!rule){errors.push(`Missing rule ${i}`);continue;}if(rule.from!==component.id||rule.to!==component.id)errors.push(`Rule ${i} changes scaffold type.`);
      const expected=portSimilarity(vertices[ports[0]],vertices[ports[1]],vertices[edge[0]],vertices[edge[1]],config.scaffold.rolls[i]??0);maxScale=Math.max(maxScale,expected.scale);
      if(!(expected.scale<1))errors.push(`Rule ${i} is not strictly contractive.`);
      const matrixResidual=Math.max(...expected.matrix.map((v,k)=>Math.abs(v-(rule.matrix??IDENTITY)[k]))),translationResidual=norm(sub(expected.translation,rule.translation??[0,0,0]));
      residual=Math.max(residual,norm(sub(applyAffine(rule,vertices[ports[0]]),vertices[edge[0]])),norm(sub(applyAffine(rule,vertices[ports[1]]),vertices[edge[1]])));
      if(matrixResidual>tolerance||translationResidual>tolerance)errors.push(`Rule ${i} differs from its port-aligned construction formula.`);
    }
    return {valid:errors.length===0,errors,maxScale,maxEndpointResidual:residual,seedCombinatorialBetti1:geometry.betti1,status:errors.length?'port scaffold constraints broken':'port-aligned construction theorem',proofScope:config.scaffold.proofScope,description:'The ideal parametric construction is connected at every finite replacement level because copies share the edge endpoints. All seed vertices persist. The compact Hausdorff limit is connected, and the finite-IFS connectedness theorem gives path-connectedness. Floating matrices numerically match the construction formulas; this is not a formal interval proof about arbitrary imported floating maps.',theoremURL:'https://arxiv.org/abs/1910.08850'};
  }catch(error){errors.push(error.message);return {valid:false,errors,status:'port scaffold constraints broken'};}
}

function thetaScaffold(loopCount,height,twist,roll){
  const vertices=[[-1,0,0],[1,0,0]],paths=[],pathCount=loopCount+1,steps=4;
  for(let k=0;k<pathCount;k++){
    const path=[0];for(let i=1;i<steps;i++){const t=i/steps,theta=2*Math.PI*k/pathCount+twist*(t-.5),r=height*Math.sin(Math.PI*t);path.push(vertices.length);vertices.push([-1+2*t,r*Math.cos(theta),r*Math.sin(theta)]);}path.push(1);paths.push(path);
  }
  return {vertices,edges:paths,ports:[0,1],roll};
}

function bouquetScaffold(loopCount,height,roll){
  const vertices=[[0,0,0]],paths=[],directions=[[-1,0,0],[1,0,0],[0,1,0],[0,0,1]],transverse=[[0,1,0],[0,0,1],normalize([1,0,1]),normalize([1,-1,0])];let portA,portB;
  for(let k=0;k<loopCount;k++){const d=directions[k],e=transverse[k],a=vertices.length;vertices.push(add(mul(d,.5),mul(e,height)),d,sub(mul(d,.5),mul(e,height)));paths.push([0,a,a+1,a+2,0]);if(k===0)portA=a+1;if(k===1)portB=a+1;}
  return {vertices,edges:paths,ports:[portA,portB],roll};
}

/** 36 reproducible variants: connected spatial theta graphs and shared-junction bouquets. */
export function scaffoldSurvey(){
  const configurations=[];let serial=0;
  for(const family of ['theta','bouquet'])for(const loopCount of [2,3,4])for(const height of [.35,.60,.85])for(const variation of [0,1]){
    const twist=family==='theta'?(variation?Math.PI:0):0,roll=variation?Math.PI/3:0;
    const geometry=family==='theta'?thetaScaffold(loopCount,height,twist,roll):bouquetScaffold(loopCount,height,roll);
    const id=`SC-${String(++serial).padStart(3,'0')}`,name=`${family==='theta'?'Braided theta':'Junction bouquet'} ${loopCount} · ${variation?'rolled':'aligned'} ${height.toFixed(2)}`;
    configurations.push(compileScaffold({...geometry,id,name,loopCount,twist,offset:height,parameters:{subfamily:family,height,twist,roll,count:loopCount,seedType:'graph'},symmetry:{declared:family==='theta'?`C${loopCount+1} seed geometry; map equivariance not certified`:'spatial shared-junction arrangement; full symmetry not asserted',verified:false},notes:`${loopCount} independent cycles in the abstract seed graph. ${family==='theta'?'Several spatial paths share two ports, with optional half-turn braiding.':'Diamond loops meet at one vertex in different planes.'} Recursive maps replace each edge by the complete port-aligned graph. Connectedness and path-connectedness follow for the ideal construction; individual seed-loop persistence, knotting, limit Betti numbers and separation remain open.`}));
  }
  return configurations;
}
