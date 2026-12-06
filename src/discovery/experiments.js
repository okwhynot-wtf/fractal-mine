// All matrices are row-major. Angles are radians. No random choices occur here.
import { scaffoldSurvey } from '../engine/scaffold.js';
const TAU = 2 * Math.PI;
export const identity = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const mul = (a, b) => Array.from({ length: 9 }, (_, i) => {
  const r = Math.floor(i / 3), c = i % 3;
  return a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6];
});
export function rotation(axis, a) {
  const v = typeof axis === 'string' ? ({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] })[axis] : axis;
  const n = Math.hypot(...v), [x, y, z] = v.map(q => q / n), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*x*y+s*z,t*y*y+c,t*y*z-s*x,t*x*z-s*y,t*y*z+s*x,t*z*z+c];
}
const apply = (m, p) => [0, 1, 2].map(i => m[3*i]*p[0] + m[3*i+1]*p[1] + m[3*i+2]*p[2]);
const normalize = v => v.map(q => q / Math.hypot(...v));
export function orient(normal) {
  const n = normalize(normal), dot = n[2];
  if (dot > 1 - 1e-10) return identity();
  if (dot < -1 + 1e-10) return rotation('x', Math.PI);
  return rotation([-n[1], n[0], 0], Math.acos(dot));
}
export function directions(kind, count = 5) {
  if (kind === 'tetrahedral') return [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(normalize);
  if (kind === 'octahedral') return [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  if (kind === 'icosahedral') {
    const phi = (1 + Math.sqrt(5)) / 2, d = [];
    for (const a of [-1, 1]) for (const b of [-phi, phi]) d.push([0,a,b],[a,b,0],[b,0,a]);
    return d.map(normalize);
  }
  return Array.from({length:count}, (_, i) => [Math.cos(TAU*i/count),Math.sin(TAU*i/count),0]);
}
const COLORS = ['#efc879','#74d8cf','#da91c8','#a5b5ff','#f39d79','#b6d78b'];
export const experiments = [
  {id:'mutual-pair',name:'Mutual dipole',description:'Two loop types exchange descendants; the initial circles form a Hopf pair.',experiment:1,defaultCount:2},
  {id:'mutual-triad',name:'Triadic relay',description:'Three loop types form a directed cycle with a second branching return.',experiment:2,defaultCount:3},
  {id:'tetrahedral',name:'Tetrahedral relay',description:'Four loop types begin on tetrahedral directions and exchange local descendants.',experiment:3,defaultCount:4},
  {id:'pentagonal',name:'Pentagonal crown',description:'A cyclic orbit of five loop types carries identical local recursive geometry.',experiment:4,defaultCount:5},
  {id:'shared-vertex',name:'Anchored bouquet',description:'Every map fixes the origin and every seed loop passes through it.',experiment:5,defaultCount:3},
  {id:'disjoint-nesting',name:'Concentric shells',description:'One contractive rotation nests circular loops on strictly decreasing radii.',experiment:6,defaultCount:1},
  {id:'alternating',name:'Alternating meridians',description:'Two types alternate orthogonal loop planes and opposite twists.',experiment:7,defaultCount:2},
  {id:'screw',name:'Screw cascade',description:'Contractive rotations with axial translations generate a screw-similarity cascade.',experiment:8,defaultCount:3},
  {id:'linked-pair-inside',name:'Linked nursery',description:'A single loop generates a smaller Hopf pair; the pair generates loops in return.',experiment:9,defaultCount:2},
  {id:'linked-exchange',name:'Linked exchange',description:'Each member of a linked initial pair generates the other component type.',experiment:10,defaultCount:2},
  {id:'unequal-scales',name:'Unequal-scale relay',description:'A three-type graph uses different contractive scale factors on its edges.',experiment:11,defaultCount:3},
  {id:'broken-symmetry',name:'Broken orbit',description:'Anisotropic maps, one reflection, and unequal offsets break rotational symmetry.',experiment:12,defaultCount:4}
];
export const EXPERIMENTS = experiments;

function seedFor(type = 'circle', index = 0) {
  if (type === 'ellipse') return {type, radii:[1,.58 + .07*(index%3)]};
  if (type === 'polygon') return {type, sides:3 + index%5, radius:1};
  if (type === 'torus-knot') return {type,p:2,q:3,majorRadius:.72,minorRadius:.28};
  if (type === 'spline') return {type,closed:true,points:Array.from({length:8},(_,j)=>{
    const t=TAU*j/8; return [Math.cos(t)*(1+.16*Math.cos(3*t)), Math.sin(t), .22*Math.sin(2*t)];
  })};
  if (type === 'graph') return {type,vertices:[[0,0,0],[1,0,0],[.5,.9,0],[.5,.3,.8]],edges:[[0,1],[1,2],[2,0],[0,3],[1,3],[2,3]]};
  return {type:'circle',radius:1};
}

/** Deterministic, serializable candidate configuration. Angles use radians. */
export function makeExperiment(familyId, parameters = {}) {
  const family = experiments.find(e => e.id === familyId);
  if (!family) throw new Error(`Unknown experiment: ${familyId}`);
  const p = {scale:.43,twist:Math.PI/5,offset:.72,count:family.defaultCount,anisotropy:0,seedType:'circle',arrangement:'cyclic',...parameters};
  p.scale = Math.min(.86,Math.max(.08,Number(p.scale)));
  p.count = Math.min(12,Math.max(1,Math.round(Number(p.count))));
  p.anisotropy = Math.min(.7,Math.max(0,Number(p.anisotropy)));
  for (const k of ['scale','twist','offset','count','anisotropy']) if (!Number.isFinite(p[k])) throw new Error(`Invalid ${k}`);
  const components=[], rules=[], initial=[];
  const addType=(id,i,seed=seedFor(p.seedType,i))=>components.push({id,label:`Loop ${id}`,seed,color:COLORS[i%COLORS.length]});
  const pose=(type,matrix=identity(),translation=[0,0,0])=>initial.push({type,matrix,translation});
  const rule=(from,to,r,t,s=p.scale,axisScale=[1,1,1],reflection=false)=>{
    const d=[s*axisScale[0]*(reflection?-1:1),0,0,0,s*axisScale[1],0,0,0,s*axisScale[2]];
    rules.push({id:`${from}-${to}-${rules.length}`,from,to,matrix:mul(r,d),translation:t});
  };
  let symmetry={label:'Uncertified',status:'arrangement only',order:1}, notes=[];
  if (familyId === 'shared-vertex') {
    addType('A',0,{type:'circle',radius:1,center:[1,0,0],normal:[0,0,1]});
    pose('A');
    const axes=directions(p.arrangement,p.count);
    axes.forEach((axis,i)=>rule('A','A',mul(orient(axis),rotation('z',p.twist+i*TAU/axes.length)),[0,0,0]));
    symmetry={label:`${p.arrangement} map directions`,status:'arrangement only',order:axes.length};
    notes.push('All maps fix 0; all seed circles contain 0. The homogeneous attractor is the single point 0; the retained-seed set is a connected bouquet of shrinking circles. Its Hausdorff dimension is exactly 1.','This is a proof-friendly control family, closely related to shrinking bouquets/Hawaiian earrings; it is not claimed to be a new topological space.');
  } else if (familyId === 'disjoint-nesting') {
    addType('A',0,{type:'circle',radius:1}); pose('A');
    rule('A','A',rotation('z',p.twist),[0,0,0]);
    symmetry={label:'SO(2) axial symmetry',status:'proved from circular seed and axial map',order:0};
    notes.push('The retained set is the union of circles of radii s^n and their limiting origin. It has countably infinitely many connected components, Hausdorff dimension 1, and no inter-circle linking. The homogeneous attractor is only the origin.','A baseline known concentric-loop accumulation, retained to calibrate discovery rather than to claim novelty.');
  } else if (familyId === 'linked-pair-inside') {
    addType('A',0,{type:'circle',radius:1.65}); addType('B',1,{type:'hopf-link',radius:.55}); pose('A');
    rule('A','B',rotation('x',p.twist),[0,0,0]);
    rule('B','A',rotation('y',-p.twist),[p.offset*.55,0,0],p.scale*.82);
    rule('B','A',rotation('y',p.twist),[-p.offset*.55,0,0],p.scale*.82);
    notes.push('Each retained image of the Hopf-pair seed carries a nonzero pairwise linking number under its own nonsingular affine map. This does not establish that different recursive copies avoid one another.','Containment refers to relative visual scale, not containment inside a solid torus; this construction is not certified as an Antoine necklace.');
  } else if (familyId === 'pentagonal') {
    const n=Math.max(2,p.count);
    for(let i=0;i<n;i++){const id=String.fromCharCode(65+i);addType(id,i,seedFor(p.seedType,0));
      pose(id,mul(rotation('z',TAU*i/n),rotation('x',Math.PI/2)),[p.offset*Math.cos(TAU*i/n),p.offset*Math.sin(TAU*i/n),0]);
      for(const sign of [-1,1]) rule(id,String.fromCharCode(65+(i+1)%n),rotation('z',sign*p.twist),[sign*p.offset*.45,0,.18]);
    }
    symmetry={label:`C${n}`,status:'proved cyclic root orbit; identical geometric type equations',order:n};
    notes.push('All type equations have the same geometry. The root placements form one complete cyclic orbit, so the retained root union has at least C_n symmetry. Additional symmetry is not excluded.');
  } else if (familyId === 'tetrahedral') {
    const ds=directions(p.arrangement==='cyclic'?'tetrahedral':p.arrangement,4);
    ds.forEach((d,i)=>{const id=String.fromCharCode(65+i);addType(id,i);pose(id,orient(d),d.map(v=>v*p.offset));
      ds.forEach((e,j)=>rule(id,String.fromCharCode(65+j),mul(orient(e),rotation('z',p.twist)),e.map(v=>v*p.offset*.65)));
    });
    symmetry={label:`${p.arrangement==='cyclic'?'tetrahedral':p.arrangement} root directions`,status:'arrangement only; frame covariance not certified',order:ds.length};
    notes.push('The roots occupy a Platonic vertex orbit. This is an arrangement statement, not a proof that the full recursive attractor has the corresponding rotation group.');
  } else if (familyId === 'screw') {
    addType('A',0);pose('A');
    for(let i=0;i<Math.max(2,p.count);i++){
      const theta=TAU*i/Math.max(2,p.count);
      rule('A','A',mul(rotation('z',theta+p.twist),rotation('x',.4)),[p.offset*Math.cos(theta),p.offset*Math.sin(theta),p.offset*.45*(i-(p.count-1)/2)]);
    }
    symmetry={label:'Screw-similarity recurrence',status:'not a global Euclidean screw symmetry',order:1};
    notes.push('A bounded nonempty set cannot have a nonzero translation as an exact symmetry. Here “screw” names the rotation-plus-axial-translation maps followed by contraction.');
  } else {
    const n=familyId==='mutual-triad'||familyId==='unequal-scales'?3:familyId==='broken-symmetry'?Math.max(2,p.count):2;
    for(let i=0;i<n;i++){
      const id=String.fromCharCode(65+i), theta=TAU*i/n;
      addType(id,i);
      if (familyId==='mutual-pair'||familyId==='linked-exchange') pose(id,i?rotation('x',Math.PI/2):identity(),i?[1,0,0]:[0,0,0]);
      else pose(id,mul(rotation('z',theta),rotation('x',i%2*Math.PI/2)),[p.offset*Math.cos(theta),p.offset*Math.sin(theta),.15*(i%2)]);
      const next=String.fromCharCode(65+(i+1)%n), other=String.fromCharCode(65+(i+n-1)%n);
      if(familyId==='linked-exchange') {
        rule(id,next,rotation('x',i?Math.PI/2:-Math.PI/2),[p.offset*(i?-.6:.6),0,0]);
        rule(id,next,rotation('z',(i?1:-1)*p.twist),[0,p.offset*.55,0],p.scale*.85);
      } else if(familyId==='alternating') {
        for(const sign of [-1,1]) rule(id,next,mul(rotation('x',Math.PI/2),rotation('z',sign*p.twist)),[sign*p.offset,0,0]);
      } else if(familyId==='unequal-scales') {
        rule(id,next,mul(rotation('z',theta+p.twist),rotation('x',.5)),[p.offset*Math.cos(theta),p.offset*Math.sin(theta),0],p.scale*(.58+.2*i));
        rule(id,other,rotation('y',-p.twist),[-p.offset*.5,0,.25],p.scale*(.52+.12*i));
      } else if(familyId==='broken-symmetry') {
        const anis=Math.max(.18,p.anisotropy);
        rule(id,next,mul(rotation([1,.3+i*.2,.6],p.twist+.37*i),rotation('z',theta)),[p.offset*(Math.cos(theta)+.13*i),p.offset*Math.sin(theta),.17*i],p.scale,[1,1-anis,1-anis*.48],i===0);
        rule(id,other,rotation('x',-.61*p.twist),[-p.offset*.4,.11*i,-.19],p.scale*.78,[1-anis*.4,1,1-anis*.7]);
      } else {
        rule(id,next,mul(rotation('z',p.twist),rotation('x',Math.PI/2)),[p.offset*.6,0,0]);
        rule(id,other,rotation('y',-p.twist),[-p.offset*.6,0,.18],p.scale*.92);
      }
    }
    symmetry={label:familyId==='broken-symmetry'?'Intentionally asymmetric':'No global symmetry certified',status:'not certified',order:1};
    if(familyId==='mutual-pair'||familyId==='linked-exchange') notes.push('The initial pair is a standard Hopf link only for the circular seed; substituted ellipses, splines, polygons and knots require a fresh linking check. Mutual type recursion is established prior art.');
  }
  const actualSeedTypes=[...new Set(components.map(c=>c.seed.type))];
  const parameterNotes=[];
  if(['shared-vertex','disjoint-nesting','linked-pair-inside'].includes(familyId)){
    if(p.seedType!=='circle')parameterNotes.push(`Requested seed ${p.seedType} is overridden by this family's fixed analytic seed construction.`);
    p.requestedSeedType=p.seedType;p.seedType='circle';
  }
  const constructionMode=parameters.constructionMode??'condensation';
  return {schemaVersion:1,id:parameters.id??familyId,name:family.name,family:familyId,experiment:family.experiment,
    constructionMode,components,rules,initial,depth:3,parameters:p,actualSeedTypes,parameterNotes,symmetry,
    notes:[...notes,'Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.']};
}
export const buildExperiment=makeExperiment;

/** 240 base cells plus a symmetry survey: reproducible, not random. */
export function parameterGrid() {
  const configurations=[];
  for(const family of experiments) for(let si=0;si<4;si++) for(let vi=0;vi<5;vi++) {
    const params={scale:[.26,.36,.46,.58][si],twist:[0,Math.PI/6,Math.PI/3,Math.PI/2,2*Math.PI/3][vi],offset:[.38,.55,.72,.9,1.08][vi],seedType:['circle','ellipse','polygon','spline','torus-knot'][vi],anisotropy:family.id==='broken-symmetry'?[.18,.28,.4,.52,.64][vi]:0};
    const id=`RSL-${String(family.experiment).padStart(2,'0')}-${String(si*5+vi+1).padStart(3,'0')}`;
    const config=makeExperiment(family.id,{...params,id});config.name=`${family.name} ${si*5+vi+1}`;
    configurations.push(config);
  }
  for(let count=2;count<=12;count++) for(const twist of [Math.PI/7,Math.PI/2]) {
    const id=`SYM-C${count}-${twist<1?'a':'b'}`;
    const config=makeExperiment('pentagonal',{id,count,scale:.32,twist,offset:.88});
    config.name=`C${count} orbit · ${twist<1?'oblique':'quarter-turn'}`;config.survey='cyclic 2–12'; configurations.push(config);
  }
  for(const arrangement of ['tetrahedral','octahedral','icosahedral']) for(const scale of [.22,.36]) {
    const id=`SYM-${arrangement}-${Math.round(100*scale)}`;
    const config=makeExperiment('tetrahedral',{id,arrangement,scale,twist:.4,offset:.8});
    config.name=`${arrangement} relay · ${scale}`;config.survey='Platonic arrangements';configurations.push(config);
  }
  for(const count of [2,3,4,6,8,12]) {
    const id=`SYM-D${count}`;
    const config=makeExperiment('shared-vertex',{id,count,scale:.37,twist:0});
    // Explicit reflection partners; this generates a dihedral map arrangement,
    // not a claimed full-set D_n action on the oriented seed.
    const mirror=[1,0,0,0,-1,0,0,0,1];
    config.rules.push(...config.rules.map((r,i)=>({...r,id:`reflection-${i}`,matrix:mul(mirror,r.matrix)})));
    config.symmetry={label:`D${count} map arrangement`,status:'arrangement only',order:2*count};
    config.name=`Reflected bouquet · ${count}`;config.survey='reflection and dihedral arrangements';configurations.push(config);
  }
  const graph=makeExperiment('unequal-scales',{id:'SEED-graph',seedType:'graph',scale:.34,twist:.8});graph.name='Junction relay';graph.survey='spatial graph seed';configurations.push(graph);
  return [...configurations,...scaffoldSurvey()];
}
