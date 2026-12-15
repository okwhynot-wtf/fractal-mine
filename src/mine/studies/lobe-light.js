import * as THREE from 'three';

// A lit cloud of address centres, with no mesh or artificial connectors.
export function lobeObject(cloud,markers){
  const {positions,normals,colors,count,model}=cloud;
  const geometry=new THREE.BufferGeometry();
  for(const [name,buffer] of [['position',positions],['normal',normals],['color',colors]]){
    geometry.setAttribute(name,new THREE.BufferAttribute(buffer,3));
  }
  geometry.computeBoundingBox();
  const material=new THREE.ShaderMaterial({
    vertexColors:true,
    uniforms:{size:{value:1},reveal:{value:1}},
    vertexShader:`
      varying vec3 tint;
      uniform float size;
      uniform float reveal;
      void main(){
        // Stable point thinning during the change of recursive frame.
        float grain=fract(sin(dot(position,vec3(11.073,91.357,15.91)))*1385.39);
        vec3 n=normalize(normalMatrix*normal);
        vec3 key=normalize(vec3(-.38,.72,.68));
        float diffuse=max(dot(n,key),0.);
        float edge=max(dot(n,normalize(vec3(.82,.42,-.34))),0.);
        float glint=pow(max(dot(n,normalize(key+vec3(0.,0.,1.))),0.),18.);
        vec3 illum=vec3(.082,.10,.12)+diffuse*vec3(1.36,1.21,1.02)+edge*vec3(.39,.55,.63);
        tint=1.-exp(-((.75+.52*grain)*color*illum+glint*vec3(.66,.59,.45)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        if(grain>=reveal)gl_Position=vec4(0.,0.,2.,1.);
        gl_PointSize=size;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        if(dot(uv,uv)>1.)discard;
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`
  });
  const obj=new THREE.Points(geometry,material);
  obj.userData.baseSize=Math.min(9,Math.max(1.45,700/Math.sqrt(count)));
  if(markers){
    const geometry=new THREE.BufferGeometry().setFromPoints(model.contacts.map(c=>new THREE.Vector3(...c.left)));
    for(const [size,color] of [[12,0x072024],[7,0xffef88]]){
      const marker=new THREE.Points(geometry,new THREE.PointsMaterial({size,color,depthTest:false,depthWrite:false,transparent:true,sizeAttenuation:false}));
      marker.renderOrder=20-size;obj.add(marker);
    }
  }
  return obj;
}
