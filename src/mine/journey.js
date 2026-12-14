/**
 * RecursiveJourney temporarily owns an existing LoopViewer. Call stop() before another
 * feature replaces that viewer's geometry. prepare() never changes the mathematical config.
 *
 * const journey = new RecursiveJourney(viewer, {onFrame, onState});
 * const result = await journey.prepare(config, {cycles:3, localDepth:2, seconds:24});
 * if (result.supported) journey.play(); // otherwise display result.message; no orbit fallback
 *
 * getSettings() is JSON-safe and can be passed back to prepare(). Cycle IDs and root indices
 * identify a specific typed return route. Effective depth/detail reductions are reported.
 * renderAt(u,{width,height,pixelRatio:1}) returns a reusable detached output canvas, restoring
 * preview sizing immediately. Consume/copy that canvas before the next sized renderAt().
 * captureState()/restoreState() support cancellable GIF/video capture on the same preparation.
 *
 * The fixed adaptive geometry is rebased around the selected fixed point for Float32 precision;
 * this is a rendering coordinate shift only. The camera follows a proper-similarity return
 * cycle, going inward and back with d(u)=cycles*(1-cos(2*pi*u))/2. Ancestor-context fading is
 * artistic; it does not delete mathematical components or imply a topological result.
 *
 * Three's WebGLRenderer has no public animation-loop getter in the installed version. stop()
 * restores the normal LoopViewer loop (controls.update + render), or restoreAnimationLoop
 * supplied in constructor options. Saved meshes, camera and control state are restored too.
 */
import * as THREE from 'three';
import {palette as colours} from '../viewer.js';
import {loomModel,loomJourney} from './loom-preview.js';
import {loomCamera} from './loom-viewer.js';
import {enumerateReturnCycles,generateAdaptive,resolveReturnCycle} from '../film/recursion.js';
import {IDENTITY,applyAffine,singularValues} from '../engine/math.js';
import {createStagePath,stageCamera} from './stage-path.js';
import {attachAdaptiveSculpture} from './sculpture-journey.js';

export const JOURNEY_LIMITS=Object.freeze({maxSegments:100000,maxLeaves:14000,maxCurves:18000,maxNodes:32000,maxCycleLength:12,maxCyclesPerType:24,maxWalksPerType:12000,maxOptions:256,maxRoots:32,maxJourneyCycles:6,minimumScale:1e-5});
const identity=()=>({matrix:[...IDENTITY],translation:[0,0,0]});
const rootsOf=config=>config.initial??config.components.map(c=>({type:c.id}));
const copy=value=>structuredClone(value);
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const affineMatrix=map=>{const m=map.matrix??IDENTITY,t=map.translation??[0,0,0];return new THREE.Matrix4().set(m[0],m[1],m[2],t[0],m[3],m[4],m[5],t[1],m[6],m[7],m[8],t[2],0,0,0,1);};
const materialList=mesh=>Array.isArray(mesh.material)?mesh.material:[mesh.material];
const now=()=>globalThis.performance?.now?.()??Date.now();

export function journeyDepth(progress,cycles){return cycles*(1-Math.cos(2*Math.PI*clamp(progress,0,1)))/2;}
export function contextOpacity(depth,band){const low=Math.max(0,band)+.15,t=clamp((depth-low)/.75,0,1);return 1-.975*t*t*(3-2*t);}

/** Conservative camera-depth guard; the renderer also rebases geometry at the fixed point. */
export function precisionCycleLimit(scale,requestedCycles,minimumScale=JOURNEY_LIMITS.minimumScale){
  if(!(scale>0&&scale<1)||!Number.isFinite(scale))throw new Error('A positive contracting cycle scale is required');
  if(!Number.isInteger(requestedCycles)||requestedCycles<1)throw new Error('Requested cycles must be a positive integer');
  if(!(minimumScale>0&&minimumScale<1))throw new Error('The minimum precision scale must be between zero and one');
  let limit=Math.max(0,Math.floor(Math.log(minimumScale)/Math.log(scale)+1e-10));
  while(limit>0&&Math.pow(scale,limit)<minimumScale*(1-1e-12))limit--;
  const cycles=Math.min(requestedCycles,limit);
  return {cycles,requestedCycles,maximumSafeCycles:limit,minimumScale,minimumCameraScale:Math.pow(scale,cycles),reduced:cycles<requestedCycles};
}

// The first 24 enumerated words can all follow the first axial edge of a
// two-stage loom. Instead offer a reproducible selection across the complete
// graph of each stage. Resolve every resulting route against its actual maps.
function loomRoutes(config,model){
  const guides=[
    ['Left tip',([x,y,z])=>-x-2*Math.hypot(y,z)],
    ['Right tip',([x,y,z])=>x-2*Math.hypot(y,z)],
    ['Spine centre',([x,y,z])=>-Math.abs(x-.5)-Math.hypot(y,z)],
    ['Upper loop',([,y])=>y],['Lower loop',([,y])=>-y],
    ['Front loop',([,,z])=>z],['Back loop',([,,z])=>-z],
    ['Left junction',([x,y,z])=>Math.hypot(y,z)>0?-x:-2],
    ['Right junction',([x,y,z])=>Math.hypot(y,z)>0?x:-2]
  ];
  const routes=[],seen=new Set();
  for(const [title,score] of guides){
    const ruleIndices=model.stages.map(({edges,indices})=>{
      const scores=edges.map(([p,q])=>score(p.map((x,k)=>(x+q[k])/2)));
      return indices[scores.indexOf(Math.max(...scores))];
    });
    const cycle=resolveReturnCycle(config,{type:model.root.type,ruleIndices});
    if(seen.has(cycle.id))continue;
    seen.add(cycle.id);
    routes.push({id:'root-0|'+cycle.id,cycleId:cycle.id,rootIndex:0,type:cycle.type,
      ruleIds:[...cycle.ruleIds],ruleIndices,length:cycle.length,scale:cycle.scale,
      label:title+' · '+Math.round(1/cycle.scale)+'× per cycle',cycle});
  }
  return {routes,notices:[],truncated:false,curated:true,rootCount:1};
}

/** Enumerate compatible initial-root/typed-cycle options with explicit enumeration limits. */
export function listJourneyCycles(config){
  const loom=loomModel(config);
  if(loom)return loomRoutes(config,loom);
  const roots=rootsOf(config),types=[...new Set(roots.slice(0,JOURNEY_LIMITS.maxRoots).map(r=>r.type))],routes=[],notices=[];let truncated=roots.length>JOURNEY_LIMITS.maxRoots;
  const perType=new Map();
  for(const type of types){const cycles=enumerateReturnCycles(config,{type,maxLength:JOURNEY_LIMITS.maxCycleLength,maxCycles:JOURNEY_LIMITS.maxCyclesPerType,maxWalks:JOURNEY_LIMITS.maxWalksPerType,firstReturnOnly:true});truncated ||= cycles.stats.truncated;cycles.sort((a,b)=>a.length-b.length||b.scale-a.scale||a.id.localeCompare(b.id));perType.set(type,cycles);}
  for(const [rootIndex,initial] of roots.slice(0,JOURNEY_LIMITS.maxRoots).entries()){
    const sv=singularValues(initial.matrix??IDENTITY);
    // Non-uniform root placements would turn the world-space zoom into an affine distortion.
    if(!(sv[0]>0&&sv[2]>sv[0]*1e-10)||Math.abs(sv[0]-sv[2])>1e-8*sv[0]){notices.push(`Initial root ${rootIndex} has a singular or non-uniform placement; its recursive camera is unsupported.`);continue;}
    for(const cycle of perType.get(initial.type)??[]){if(routes.length>=JOURNEY_LIMITS.maxOptions){truncated=true;break;}routes.push({id:`root-${rootIndex}|${cycle.id}`,cycleId:cycle.id,rootIndex,type:cycle.type,ruleIds:[...cycle.ruleIds],ruleIndices:[...cycle.ruleIndices],length:cycle.length,scale:cycle.scale,label:`Root ${rootIndex+1} · ${cycle.ruleIds.join(' · ')} · ${cycle.scale.toFixed(3)}×`,cycle});}
  }
  if(truncated)notices.push('The route list reached an enumeration limit; additional return routes may exist.');
  return {routes,notices,truncated,rootCount:roots.length};
}

/** Pure option selection and precision planning; geometry budgets are checked by prepare(). */
export function planJourney(config,options={}){
  try{
    if(options.material==='sculpture'&&(config.constructionMode??config.mode)==='condensation')return {supported:false,status:'unsupported',code:'condensation-sculpture',message:'This recipe retains ancestor motifs. Choose Solid tubes for its recursive journey so those motifs remain visible.',notices:[],cycles:[]};
    const listing=listJourneyCycles(config),publicRoutes=listing.routes.map(({cycle,...route})=>route),notices=[...listing.notices];
    if(!listing.routes.length)return {supported:false,status:'unsupported',code:'no-proper-return-cycle',message:'No supported proper-similarity return cycle was found for the initial component types. Recursive zoom is unavailable for this configuration.',notices,cycles:publicRoutes};
    let route;
    if(options.cycleId!==undefined){route=listing.routes.find(r=>(r.cycleId===options.cycleId||r.id===options.cycleId)&&(options.rootIndex===undefined||r.rootIndex===Number(options.rootIndex)));if(!route)return {supported:false,status:'unsupported',code:'route-unavailable',message:'The saved return route is not compatible with this configuration or initial root. Choose an available route.',notices,cycles:publicRoutes};}
    else if(options.rootIndex!==undefined){route=listing.routes.find(r=>r.rootIndex===Number(options.rootIndex));if(!route)return {supported:false,status:'unsupported',code:'root-unavailable',message:'This initial root has no supported recursive return route.',notices,cycles:publicRoutes};}
    else route=listing.routes.find(r=>precisionCycleLimit(r.scale,1).cycles>0)??listing.routes[0];
    const numericCycles=Number(options.cycles??options.requestedCycles??3),numericDepth=Number(options.localDepth??2),numericSeconds=Number(options.seconds??24);
    if(![numericCycles,numericDepth,numericSeconds].every(Number.isFinite))throw new Error('Journey depth, detail and duration must be finite numbers');
    const requestedCycles=clamp(Math.round(numericCycles),1,JOURNEY_LIMITS.maxJourneyCycles),localDepth=clamp(Math.round(numericDepth),1,2),seconds=clamp(numericSeconds,4,120);
    if(requestedCycles!==numericCycles)notices.push(`Journey depth was limited to ${requestedCycles} cycles.`);
    if(localDepth!==numericDepth)notices.push(`Local detail was limited to ${localDepth} levels.`);
    if(seconds!==numericSeconds)notices.push(`Duration was limited to ${seconds} seconds.`);
    // The packed loom subtracts the fixed point in doubles before sending
    // each small matrix to the GPU. Its projection near plane scales with
    // the current child. Three full A/B cycles remain safe at the longest spans.
    const loom=listing.curated&&options.material!=='sculpture';
    const minimumScale=loom?1e-10:JOURNEY_LIMITS.minimumScale;
    const precision=precisionCycleLimit(route.scale,requestedCycles,minimumScale);
    if(!precision.cycles)return {supported:false,status:'unsupported',code:'precision-limit',message:'Even one return cycle exceeds the minimum camera-scale guard. Select a more slowly contracting route.',notices,cycles:publicRoutes};
    if(precision.reduced)notices.push(`Precision guard reduced the journey from ${requestedCycles} to ${precision.cycles} cycles (minimum camera scale ${minimumScale}).`);
    const settings={schema:'recursive-journey-v1',cycleId:route.cycleId,rootIndex:route.rootIndex,cycles:precision.cycles,requestedCycles,localDepth,contextDepth:clamp(Math.round(Number(options.contextDepth??1)),0,2),seconds,palette:['generation','component','uniform'].includes(options.palette)?options.palette:'generation',view:['iso','front','top','side'].includes(options.view)?options.view:'iso',samples:clamp(Math.round(Number(options.samples??32)),16,48),minimumScale,thickness:Number(options.thickness??(config.family==='edge-scaffold'?.035:.025)),fovDegrees:clamp(Number(options.fovDegrees??37),20,75),material:options.material==='sculpture'?'sculpture':'solid',trajectory:'cosine inward-and-return through each child map',contextOpacity:'1 - 0.975 * smoothstep(depth, max(0,band)+0.15, max(0,band)+0.9)'};
    if(![settings.contextDepth,settings.samples,settings.thickness,settings.fovDegrees].every(Number.isFinite)||settings.thickness<=0)throw new Error('Invalid finite camera or geometry settings');
    if(loom){
      if(options.material==='wireframe')settings.material='wireframe';
      settings.contextOpacity='1 - smoothstep(generation, band+0.15, band+0.9)';
    }
    settings.thickness=clamp(settings.thickness,.002,.05);
    return {supported:true,status:'planned',message:'A recursive return route is available.',notices,cycles:publicRoutes,route,settings,precision};
  }catch(error){return {supported:false,status:'unsupported',code:'invalid-configuration',message:error.message,notices:[],cycles:[]};}
}

export class RecursiveJourney {
  constructor(viewer,{onFrame=()=>{},onState=()=>{},restoreAnimationLoop}={}){
    if(!viewer?.renderer||!viewer?.camera||!viewer?.controls||!viewer?.group)throw new Error('RecursiveJourney needs a LoopViewer instance');
    this.viewer=viewer;this.onFrame=onFrame;this.onState=onState;this._normalLoop=restoreAnimationLoop??viewer.renderLoop??(()=>{viewer.controls.update();viewer.renderer.render(viewer.scene,viewer.camera);});
    this._version=0;this._disposed=false;this._prepared=false;this._playing=false;this._progress=0;this._saved=null;this._settings=null;this._state={status:'idle',supported:false,message:'Choose a configuration to prepare a recursive journey.',notices:[],cycles:[]};
    this._tick=time=>{if(!this._prepared)return;const timestamp=Number.isFinite(time)?time:now();if(this._playing&&this._lastTime!==null){const delta=clamp((timestamp-this._lastTime)/1000,0,.25);this._progress=(this._progress+delta/this._settings.seconds)%1;}this._lastTime=timestamp;this._applyFrame(this._progress,true);};
  }
  _emit(status,message,extra={}){this._state={...this._state,...extra,status,message,settings:this.getSettings(),playing:this._playing,progress:this._progress};this.onState(copy(this._state));return copy(this._state);}
  getSettings(){return this._settings?copy(this._settings):null;}
  getState(){return copy({...this._state,settings:this.getSettings(),playing:this._playing,progress:this._progress});}
  get isPlaying(){return this._playing;}
  get isReady(){return this._prepared;}

  async prepare(configuration,options={}){
    if(this._disposed)throw new Error('This RecursiveJourney has been disposed');
    const ticket=++this._version;this._restoreViewer();this._prepared=false;this._settings=null;this._progress=0;
    this._emit('preparing','Finding a typed return route and preparing its finite neighbourhood.',{supported:false,notices:[],cycles:[],stats:null});
    try{
      const config=copy(configuration),plan=planJourney(config,options);
      if(!plan.supported)return this._emit('unsupported',plan.message,{...plan,settings:null});
      await new Promise(resolve=>setTimeout(resolve,0));if(ticket!==this._version)return {supported:false,status:'cancelled',message:'Preparation was superseded.'};
      const notices=[...plan.notices],requestedDetail=plan.settings.material==='sculpture'?1:plan.settings.localDepth,requestedDepth=plan.settings.cycles;
      let geometry=null,effectiveCycles=requestedDepth,effectiveDetail=requestedDetail,lastStats=null;
      const loom=plan.settings.material==='sculpture'?null:loomModel(config);
      if(loom)geometry=loomJourney(loom,plan.route.cycle,requestedDepth,requestedDetail,plan.route.cycle.fixedPoint);
      // Preserve requested local detail first. If no complete route fits, reduce local detail.
      outer:for(let detail=requestedDetail;!geometry&&detail>=1;detail--)for(let cycles=requestedDepth;cycles>=1;cycles--){
        const attempt=generateAdaptive(config,{cycle:plan.route.cycle,initialIndex:plan.route.rootIndex,cycleDepths:cycles,localDepth:detail,contextDepth:plan.settings.contextDepth,samples:plan.settings.samples,maxLeaves:JOURNEY_LIMITS.maxLeaves,maxCurves:JOURNEY_LIMITS.maxCurves,maxSegments:JOURNEY_LIMITS.maxSegments,maxNodes:JOURNEY_LIMITS.maxNodes});lastStats=attempt.stats;
        if(!attempt.stats.truncated&&(plan.settings.material!=='sculpture'||attempt.leaves.length<=80)){geometry=attempt;effectiveCycles=cycles;effectiveDetail=detail;break outer;}
        await new Promise(resolve=>setTimeout(resolve,0));if(ticket!==this._version)return {supported:false,status:'cancelled',message:'Preparation was superseded.'};
      }
      if(!geometry)return this._emit('unsupported','A complete recursive neighbourhood cannot fit the geometry budget for this route. Choose another route or a simpler configuration.',{supported:false,code:'geometry-budget',cycles:plan.cycles,notices,stats:lastStats});
      if(ticket!==this._version)return {supported:false,status:'cancelled',message:'Preparation was superseded.'};
      if(effectiveCycles!==requestedDepth)notices.push(`Geometry budget reduced the journey from ${requestedDepth} to ${effectiveCycles} cycles.`);
      if(effectiveDetail!==requestedDetail)notices.push(`Geometry budget reduced local detail from ${requestedDetail} to ${effectiveDetail} levels.`);
      this._settings={...plan.settings,cycles:effectiveCycles,localDepth:effectiveDetail,geometryOptions:loom?{instanced:true,maxMapsPerStage:96}:{maxLeaves:JOURNEY_LIMITS.maxLeaves,maxCurves:JOURNEY_LIMITS.maxCurves,maxSegments:JOURNEY_LIMITS.maxSegments,maxNodes:JOURNEY_LIMITS.maxNodes,samples:plan.settings.samples,contextDepth:plan.settings.contextDepth},generator:geometry.stats.generator};
      this._config=config;this._cycle=plan.route.cycle;this._stagePath=createStagePath(config,this._cycle);this._initial=rootsOf(config)[plan.route.rootIndex];this._origin=new THREE.Vector3(...applyAffine(this._initial,this._cycle.fixedPoint));this._geometry=geometry;this._baseCameras=new Map();
      // Rebase fresh render data only; the source configuration and affine maps remain unchanged.
      if(!loom)for(const curve of geometry.curves)for(const point of curve.points){point[0]-=this._origin.x;point[1]-=this._origin.y;point[2]-=this._origin.z;}
      this._captureViewer();this.viewer.controls.enabled=false;this.viewer.controls.autoRotate=false;
      let sculptureStats;
      if(loom){
        this.viewer.setCurves(geometry.curves,{mode:this._settings.material,colorBy:this._settings.palette,thickness:this._settings.thickness});
      }else{
        const groups=new Map(),prefixes=geometry.spine.nodes.filter((_,i)=>i%this._cycle.length===0).map(n=>n.address),components=config.components.map(c=>c.id);
        const renderCurves=geometry.curves.map(curve=>{let band=-1;for(let i=0;i<prefixes.length;i++)if(curve.address===prefixes[i]||curve.address.startsWith(prefixes[i]+'/'))band=i;const colour=this._settings.palette==='uniform'?0:this._settings.palette==='component'?Math.max(0,components.indexOf(curve.component)):curve.generation,key=`journey:${band}:${colour}`;if(!groups.has(key))groups.set(key,{band,colour});return {...curve,component:key};});
        if(this._settings.material==='sculpture'){sculptureStats=attachAdaptiveSculpture(this.viewer,config,geometry,{origin:this._origin,prefixes});notices.push('The surface is a finite sampled envelope. Its thickness is a display choice; local detail is repeated along the exact recursive maps.');}else this.viewer.setCurves(renderCurves,{mode:'solid',colorBy:'component',thickness:this._settings.thickness});
        if(this._settings.material!=='sculpture')[...groups.values()].forEach((group,i)=>{const mesh=this.viewer.group.children[i];if(!mesh)return;mesh.userData.focusDepth=group.band;for(const material of materialList(mesh)){material.color?.set(colours[group.colour%colours.length]);material.metalness=.55;material.roughness=.32;}});
      }
      this.viewer.camera.fov=this._settings.fovDegrees;this.viewer.camera.updateProjectionMatrix();this.viewer.axes.visible=false;this.viewer.renderer.setClearColor(0x0b1217,1);
      this._prepared=true;this._playing=false;this._lastTime=null;this._preparationToken=ticket;this.viewer.renderer.setAnimationLoop(this._tick);this._applyFrame(0,true);
      return this._emit('ready',notices.length?'Recursive journey ready with the stated adjustments.':'Recursive journey ready.',{supported:true,code:null,notices,cycles:plan.cycles,stats:{...geometry.stats,sculpture:sculptureStats,renderOrigin:this._origin.toArray(),minimumCameraScale:Math.pow(this._cycle.scale,effectiveCycles)}});
    }catch(error){this._restoreViewer();this._prepared=false;return this._emit('error',error.message,{supported:false,code:'preparation-error'});}
  }

  _captureViewer(){
    const v=this.viewer,size=v.renderer.getSize(new THREE.Vector2());
    this._saved={children:[...v.group.children],curves:v.curves,bounds:v.bounds?.clone(),center:v.center?.clone(),radius:v.radius,camera:{position:v.camera.position.clone(),quaternion:v.camera.quaternion.clone(),up:v.camera.up.clone(),near:v.camera.near,far:v.camera.far,aspect:v.camera.aspect,fov:v.camera.fov,zoom:v.camera.zoom},controls:{enabled:v.controls.enabled,autoRotate:v.controls.autoRotate,enableDamping:v.controls.enableDamping,target:v.controls.target.clone()},renderer:{size:size.clone(),pixelRatio:v.renderer.getPixelRatio(),clearColor:v.renderer.getClearColor(new THREE.Color()),clearAlpha:v.renderer.getClearAlpha(),loop:typeof v.renderer.getAnimationLoop==='function'?v.renderer.getAnimationLoop():this._normalLoop},axesVisible:v.axes.visible};
    // Detach rather than dispose: stop() restores the exact original rendering and materials.
    for(const child of this._saved.children)v.group.remove(child);v.renderer.setAnimationLoop(null);
  }
  _restoreViewer(){
    this._playing=false;this._lastTime=null;if(!this._saved)return;
    const v=this.viewer,s=this._saved;v.renderer.setAnimationLoop(null);v.clear();for(const child of s.children)v.group.add(child);
    v.curves=s.curves;v.bounds=s.bounds;v.center=s.center;v.radius=s.radius;v.camera.position.copy(s.camera.position);v.camera.quaternion.copy(s.camera.quaternion);v.camera.up.copy(s.camera.up);for(const key of ['near','far','aspect','fov','zoom'])v.camera[key]=s.camera[key];v.camera.updateProjectionMatrix();
    for(const key of ['enabled','autoRotate','enableDamping'])v.controls[key]=s.controls[key];v.controls.target.copy(s.controls.target);v.axes.visible=s.axesVisible;
    v.renderer.setPixelRatio(s.renderer.pixelRatio);v.renderer.setSize(s.renderer.size.x,s.renderer.size.y,false);v.renderer.setClearColor(s.renderer.clearColor,s.renderer.clearAlpha);v.renderer.setAnimationLoop(s.renderer.loop);v.renderer.render(v.scene,v.camera);this._saved=null;this._prepared=false;this._geometry=null;
  }
  _baseForAspect(aspect){
    const key=String(aspect);if(this._baseCameras.has(key))return this._baseCameras.get(key);
    if(this._geometry.curves.kind==='loom-instances'){
      const frame=loomCamera(this._geometry.curves,this._settings.view,aspect,this.viewer.camera.fov,aspect<.8);
      this._baseCameras.set(key,frame);return frame;
    }
    const v=this.viewer,center=v.center??new THREE.Vector3(),radius=v.radius??2,directions={iso:[1,.72,1.25],front:[0,0,1],top:[0,1,.001],side:[1,0,0]},direction=new THREE.Vector3(...directions[this._settings.view]).normalize(),distance=radius/Math.sin(THREE.MathUtils.degToRad(v.camera.fov/2))*1.12*Math.max(1,1/aspect);
    const worldTarget=center.clone().add(this._origin),worldPosition=worldTarget.clone().addScaledVector(direction,distance),inverse=affineMatrix(this._initial).invert(),worldUp=this._settings.view==='top'?new THREE.Vector3(0,0,-1):new THREE.Vector3(0,1,0);
    const base={position:worldPosition.applyMatrix4(inverse).toArray(),target:worldTarget.applyMatrix4(inverse).toArray(),up:worldUp.transformDirection(inverse).toArray()};this._baseCameras.set(key,base);return base;
  }
  _applyFrame(progress,notify=true){
    if(!this._prepared)return null;const u=clamp(Number(progress),0,1);if(!Number.isFinite(u))throw new Error('Journey progress must be finite');this._progress=u;
    const v=this.viewer,depth=journeyDepth(u,this._settings.cycles),pose=stageCamera(this._baseForAspect(v.camera.aspect),this._stagePath,depth*this._cycle.length,this._initial),target=new THREE.Vector3(...pose.target).sub(this._origin);
    v.camera.position.fromArray(pose.position).sub(this._origin);v.camera.up.fromArray(pose.up);v.camera.lookAt(target);
    const loom=this._geometry.curves.kind==='loom-instances';
    const focusDepth=loom?depth*this._cycle.length:depth;
    for(const mesh of v.group.children){
      const context=contextOpacity(focusDepth,mesh.userData.focusDepth??0);
      const alpha=loom?clamp((context-.025)/.975,0,1):context;
      if(loom)mesh.visible=alpha>.0001;
      for(const material of materialList(mesh)){material.opacity=alpha;material.transparent=alpha<.999;material.depthWrite=alpha>=.999;}
      mesh.renderOrder=alpha<.999?1:0;
    }
    const distance=v.camera.position.distanceTo(target);
    v.camera.near=loom?distance/1000:Math.max(1e-8,distance/1000);
    v.camera.far=loom?distance*100:Math.max(distance*10,v.camera.position.distanceTo(v.center??new THREE.Vector3())+(v.radius??2)*3);
    v.camera.updateProjectionMatrix();v.renderer.render(v.scene,v.camera);
    const frame={progress:u,cycleDepth:depth,generation:pose.generation,stage:pose.stage,nextStage:pose.nextStage,stageIndex:pose.stageIndex,stageProgress:pose.stageProgress,stages:this._stagePath.stages,zoom:1/pose.scale,seconds:u*this._settings.seconds,duration:this._settings.seconds,playing:this._playing};if(notify)this.onFrame(frame);return frame;
  }
  play(){if(!this._prepared||this._disposed)return false;this._playing=true;this._lastTime=null;this._emit('playing','Playing the recursive journey.');return true;}
  pause(){if(!this._prepared)return false;this._playing=false;this._lastTime=null;this._emit('paused','Recursive journey paused.');return true;}
  seek(progress){if(!this._prepared)return false;this._playing=false;this._lastTime=null;this._applyFrame(progress,true);this._emit('paused','Recursive journey paused at the selected point.');return true;}

  renderAt(progress,{width,height,pixelRatio=1,notify=true}={}){
    if(!this._prepared)throw new Error('Prepare a supported recursive journey before rendering frames');
    if(width===undefined&&height===undefined){this._applyFrame(progress,notify);return this.viewer.renderer.domElement;}
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<16||height<16||width>4096||height>4096||width*height>8388608)throw new Error('Frame dimensions must be integers from 16 to 4096 with at most 8 megapixels');
    if(!(pixelRatio>0&&pixelRatio<=2))throw new Error('Frame pixel ratio must be greater than zero and at most two');
    const renderer=this.viewer.renderer,size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio(),aspect=this.viewer.camera.aspect;
    try{
      renderer.setPixelRatio(pixelRatio);renderer.setSize(width/pixelRatio,height/pixelRatio,false);this.viewer.camera.aspect=width/height;this.viewer.camera.updateProjectionMatrix();this._applyFrame(progress,false);
      if(!this._outputCanvas){if(!globalThis.document?.createElement)throw new Error('Sized frame capture requires a browser canvas');this._outputCanvas=document.createElement('canvas');}
      if(this._outputCanvas.width!==width)this._outputCanvas.width=width;if(this._outputCanvas.height!==height)this._outputCanvas.height=height;
      const context=this._outputCanvas.getContext('2d',{alpha:false});if(!context)throw new Error('A 2D canvas is unavailable for frame capture');context.drawImage(renderer.domElement,0,0,width,height);
      return this._outputCanvas;
    }finally{renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);this.viewer.camera.aspect=aspect;this.viewer.camera.updateProjectionMatrix();this._applyFrame(progress,notify);}
  }
  captureState(){
    const size=this.viewer.renderer.getSize(new THREE.Vector2());return {schema:'recursive-journey-capture-v1',preparationToken:this._preparationToken,prepared:this._prepared,playing:this._playing,progress:this._progress,settings:this.getSettings(),renderer:{width:size.x,height:size.y,pixelRatio:this.viewer.renderer.getPixelRatio(),aspect:this.viewer.camera.aspect}};
  }
  restoreState(snapshot){
    if(!snapshot?.prepared||!this._prepared||snapshot.preparationToken!==this._preparationToken)return false;
    const r=snapshot.renderer;this.viewer.renderer.setPixelRatio(r.pixelRatio);this.viewer.renderer.setSize(r.width,r.height,false);this.viewer.camera.aspect=r.aspect;this.viewer.camera.updateProjectionMatrix();this._playing=false;this._applyFrame(snapshot.progress,true);this._lastTime=null;
    if(snapshot.playing)this.play();else this._emit('paused','Recursive journey restored after frame capture.');return true;
  }
  stop(){++this._version;this._restoreViewer();this._prepared=false;this._emit('stopped','Returned to normal 3D exploration.');return true;}
  dispose(){if(this._disposed)return;this.stop();this._disposed=true;this._outputCanvas=null;this._config=null;this._cycle=null;this._baseCameras?.clear();}
}
