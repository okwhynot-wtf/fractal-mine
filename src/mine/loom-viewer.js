import * as THREE from 'three';

// Render a complete set of rods with two triangles per edge and one instanced
// draw per generation or journey band. The centre lines, perspective taper and
// depth order come from the actual transformed endpoints. The rounded profile,
// directional highlights and minimum on-screen width are display treatments.
const vertexShader=/* glsl */`
  attribute vec3 edgeEnd;
  uniform vec2 viewportSize;
  uniform float widthScale;
  uniform float clipNear;
  uniform float minRadius;
  varying vec4 endpoints;
  varying vec2 radii;
  varying vec3 axis;
  varying float depthCue;
  void main(){
    mat4 m = modelViewMatrix * instanceMatrix;
    vec3 a = (m * vec4(position,1.)).xyz;
    vec3 b = (m * vec4(edgeEnd,1.)).xyz;
    float len = length(b-a);
    if(len<=0. || min(a.z,b.z)>=-clipNear){
      gl_Position=vec4(0.,0.,2.,1.);
      return;
    }
    axis = (b-a)/len;
    if(a.z>-clipNear) a=mix(a,b,(-clipNear-a.z)/(b.z-a.z));
    if(b.z>-clipNear) b=mix(b,a,(-clipNear-b.z)/(a.z-b.z));
    vec4 from = projectionMatrix * vec4(a,1.);
    vec4 to = projectionMatrix * vec4(b,1.);
    vec2 p = viewportSize*(.5+.5*from.xy/from.w);
    vec2 q = viewportSize*(.5+.5*to.xy/to.w);
    vec2 dir = length(q-p)>.0001 ? normalize(q-p) : vec2(1.,0.);
    endpoints=vec4(p,q);
    float projected = widthScale * len * projectionMatrix[1][1] * .5 * viewportSize.y;
    radii=max(vec2(minRadius),projected / vec2(from.w,to.w));
    vec4 pos=mix(from,to,uv.x);
    vec2 perpendicular=vec2(-dir.y,dir.x);
    float pad=mix(radii.x,radii.y,uv.x)+.56;
    pos.xy+=2.*pos.w*pad*(dir*(uv.x*2.-1.) + perpendicular*uv.y)/viewportSize;
    // Both cameras set their near plane at 0.001 of the focal distance.
    depthCue=clamp((pos.w/(clipNear*1000.)-1.)*2.3,-1.,1.);
    gl_Position=pos;
  }`;

const fragmentShader=/* glsl */`
  uniform vec3 tint;
  uniform float alpha;
  uniform float widthScale;
  varying vec4 endpoints;
  varying vec2 radii;
  varying vec3 axis;
  varying float depthCue;
  void main(){
    vec2 relative=gl_FragCoord.xy-endpoints.xy;
    vec2 delta=endpoints.zw-endpoints.xy;
    float t=clamp(dot(delta,relative)/max(.00001,dot(delta,delta)),0.,1.);
    float radius=mix(radii.x,radii.y,t);
    vec2 offset=(relative-delta*t);
    float dist=length(offset);
    float coverage=clamp(radius+.5-dist,0.,1.);
    if(coverage<.01) discard;
    vec3 colour=tint;
    if(widthScale>0.){
      vec2 xy=offset/max(radius,.8);
      float front=sqrt(max(0.,1.-dot(xy,xy)));
      vec3 face=vec3(0.,0.,1.)-axis*axis.z;
      vec3 normal=normalize(vec3(xy,0.)+front*(face/max(.01,length(face)))+vec3(0.,0.,.001));
      vec3 key=normalize(vec3(-.45,.7,.63));
      float diffuse=max(dot(normal,key),0.);
      float rim=pow(1.-clamp(normal.z,0.,1.),2.);
      float shine=pow(max(0.,dot(normal,normalize(key+vec3(0.,0.,1.)))),14.);
      vec3 lit=tint*(.36+.67*diffuse)+vec3(.25,.35,.43)*rim+vec3(.9,.77,.57)*shine;
      colour=mix(tint*.95,lit,smoothstep(.4,1.45,radius));
    }
    float rear=smoothstep(-.9,1.,depthCue);
    vec3 light=mix(vec3(1.42,1.34,1.31),vec3(.29,.24,.17),rear);
    colour*=light*(1.-.34*abs(axis.z));
    gl_FragColor=vec4(colour,alpha*coverage);
    #include <colorspace_fragment>
  }`;

function rodMesh(layer,colour,widthScale,minRadius){
  const positions=[],ends=[],uv=[],indices=[];
  for(const [a,b] of layer.edges){
    const i=positions.length/3;
    for(let j=0;j<4;j++){positions.push(...a);ends.push(...b);}
    uv.push(0,-1,1,-1,1,1,0,1);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('edgeEnd',new THREE.Float32BufferAttribute(ends,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const uniforms={
    viewportSize:{value:new THREE.Vector2()},clipNear:{value:.001},
    widthScale:{value:widthScale},minRadius:{value:minRadius},
    tint:{value:new THREE.Color(colour)},alpha:{value:1}
  };
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,alphaToCoverage:true});
  const mesh=new THREE.InstancedMesh(geometry,material,layer.transforms.length/16);
  mesh.instanceMatrix.array.set(layer.transforms);
  mesh.frustumCulled=false;
  mesh.userData.focusDepth=layer.band;
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    renderer.getDrawingBufferSize(uniforms.viewportSize.value);
    uniforms.clipNear.value=camera.near;
    uniforms.alpha.value=material.opacity;
    material.alphaToCoverage=!material.transparent;
  };
  return mesh;
}

export function drawLoom(viewer,curves,{mode,colorBy,thickness,components},palette){
  const visible=curves.batches.filter(b=>!components||components.has(b.component));
  const depth=visible.at(-1)?.generation??0;
  let visibleCurves=0;
  for(const b of visible){
    const colour=colorBy==='generation'?b.generation:colorBy==='component'?curves.types.indexOf(b.component):0;
    // Retained display overlays share the underlying axis intervals. Taper
    // earlier strokes so that they cannot obscure a whole finer generation.
    const context=curves.journey?0:depth-b.generation;
    const width=mode==='solid'?Math.min(.18,Math.max(.001,thickness*2.8))*.14**context:0;
    const minRadius=mode==='solid'?(b.length>15000?.43:.72):.51;
    const mesh=curves.bottlenecks
      ?b.highlight?rodMesh(b,0xffbf56,0,3.2):rodMesh(b,0x509e99,width*.6,minRadius*.84)
      :rodMesh(b,palette[colour%palette.length],width,minRadius);
    if(b.highlight){
      mesh.renderOrder=2;mesh.material.depthTest=false;mesh.material.depthWrite=false;
    }
    if(!curves.journey)mesh.rotation.z=viewer.loomFrameRotation??0;
    viewer.group.add(mesh);
    visibleCurves+=b.length;
  }
  const box=new THREE.Box3(),origin=new THREE.Vector3(...curves.origin);
  for(const edge of curves.frame)for(const p of edge)box.expandByPoint(new THREE.Vector3(...p).sub(origin));
  viewer.bounds=box;
  viewer.center=box.getCenter(new THREE.Vector3());
  viewer.radius=box.getSize(new THREE.Vector3()).length()/2;
  return {visibleCurves};
}

/** Fit the projected corners of each first-generation protective spindle.
 * Portrait views align the long axis with the tall edge of the frame. */
export function loomCamera(curves,view,aspect,fov,portrait=false){
  const directions={iso:[-1,.85,1.65],front:[0,0,1],top:[0,1,.001],side:[1,0,0]};
  const direction=new THREE.Vector3(...(directions[view]??directions.iso)).normalize();
  const up=new THREE.Vector3(0,1,0);
  if(portrait&&view!=='side')up.set(1,.1,0);
  const frameRotation=Math.atan2(up.x,up.y);
  const right=new THREE.Vector3().crossVectors(up,direction).normalize();
  up.crossVectors(direction,right).normalize();
  const points=[];
  for(const [p,q] of curves.frame){
    const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q),mid=a.clone().lerp(b,.5);
    const r=a.distanceTo(b)/2,k=p.findIndex((x,j)=>Math.abs(q[j]-x)>r);
    points.push(a,b);
    for(const i of [-r,r])for(const j of [-r,r]){
      const delta=new THREE.Vector3().setComponent((k+1)%3,i).setComponent((k+2)%3,j);
      points.push(mid.clone().add(delta));
    }
  }
  const center=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
  const slope=Math.tan(THREE.MathUtils.degToRad(fov/2));
  let distance=0;
  for(const p of points){
    const rel=p.sub(center);
    const extent=Math.max(Math.abs(rel.dot(right))/aspect,Math.abs(rel.dot(up)));
    distance=Math.max(distance,rel.dot(direction)+extent*1.18/slope);
  }
  const position=center.clone().addScaledVector(direction,distance);
  return {target:center.toArray(),position:position.toArray(),up:up.toArray(),distance,frameRotation};
}
