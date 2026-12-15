import {lobePresets,presetIndex,changeLobes,lobeModel,tiltLimit} from './lobes.js';
import {ViewerFullscreen} from '../../viewer-fullscreen.js';
import bloomMaps from './bloom.json' with {type:'json'};
import {mapsFor} from './lace.js';
import {StudyRenderer} from './renderer.js';
import {patterns,placementName,recipe,studies} from './catalogue.js';

const range=(n,start=1)=>Array.from({length:n},(_,i)=>i+start);
function select(key,title,value,options){
  return '<label>'+title+'<select data-setting="'+key+'">'+options.map(opt=>{
    const [v,label]=Array.isArray(opt)?opt:[opt,opt];
    return '<option value="'+v+'"'+(v===value?' selected':'')+'>'+label+'</option>';
  }).join('')+'</select></label>';
}
function settings({kind,params:p}){
  const input=(key,name,values)=>select(key,name,p[key],values);
  const part=opts=>input('part','Show',opts);
  const depth=limit=>input('depth','Level',range(limit));
  switch(kind){
    case 'lobes':{
      const number=(key,title,min,max,step=1)=>'<label>'+title+'<input type="number" required data-setting="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+p[key]+'"></label>';
      let controls=input('mode','Rule',[['original','Original'],['trace','Vary height'],['tips','Join tips'],['free','Free settings']]);
      if(p.mode==='trace')controls+=input('rise','Height',range(37,0).map(i=>[480+i*20,((480+i*20)/1000).toFixed(2)]));
      if(p.mode==='tips'||p.mode==='free'){
        controls+=input('n','Lobes',p.mode==='free'?[4,6,8,10,12,14,16]:[6,8,10,12,14,16]);
        if(p.mode==='tips'&&p.n>=10)controls+=input('reach','Tip index',[2,4]);
        controls+=number('angle','Tilt (degrees)',-tiltLimit(p),tiltLimit(p));
        if(p.mode==='free')controls+=number('scale','Scale × 1000',160,560)+number('rise','Height × 1000',-1200,1200);
      }
      const parts=[['all','Whole form'],['single','First lobe'],['adjacent','Neighbours']];
      if(p.mode!=='free')parts.push(['contacts','Mark joins']);
      return controls+depth(12)+part(parts);
    }
    case 'sixfold':return input('pattern','Placement · 160 wheels',patterns.map(({turns},i)=>
      [i+1,placementName(i+1)+' · '+(turns===1?'asymmetric':turns+'-fold')]))+
      '<button data-step="pattern">Next wheel →</button>'+depth(2)+part([['all','Whole wheel'],['rings','Ring groups'],['single','One insertion'],['frame','Supporting frame']]);
    case 'parallax':return input('mode','Scaffold',[['field','Seeded routes'],['original','Original'],['census','Choose cycle count'],['tips','Matched tips']])+
      (p.mode==='field'?'<label>Seed<input data-setting="seed" type="number" min="0" max="4294967295" step="1" required value="'+p.seed+'"></label><button data-step="seed">New seed ↻</button>':
      p.mode==='census'?input('cycles','Cycles per mask',range(60,8)):
      p.mode==='tips'?'<label>Match · 1–480<input data-setting="match" type="number" min="1" max="480" step="1" required value="'+p.match+'"></label><button data-step="match">Next match →</button>':'')+
      input('word','Mask order',[['00','00 / 11'],['01','01 / 10'],['10','10 / 01'],['11','11 / 00']])+depth(2)+
      part([['pair','Side by side'],['both','Overlay'],['first','Gold only'],['second','Teal only']]);
    case 'compass':return depth(5)+part([['all','Whole wheel'],['rim','Rim'],['spokes','Spokes'],['axis','Spine']]);
    case 'borromean':return input('span','Spine length',range(9).map(i=>6+2*i))+depth(3)+
      part([['all','Whole structure'],['rings','Three rings'],['pair','Two rings'],['gold','Gold ring'],['teal','Teal ring'],['purple','Violet ring']]);
    case 'bloom':return depth(8)+part([[0,'Whole bloom'],...range(12).map(i=>[i,'Lobe '+i])])+'<button data-step="part">Next lobe →</button>';
  }
}

function notes({kind,params:p},d){
  const count=d.count.toLocaleString();
  switch(kind){
    case 'lobes':{
      const name=lobePresets[presetIndex(p)]?.[0]??(p.n+' lobes');
      const hint={
        original:'Look through the twin passages, then try Low vault. Both start with the same six directions. The new height changes the tilt of every smaller copy.',
        trace:'The program adjusts tilt and scale to keep the original pair of paths together. These joins are numerical estimates outside the reference proof.',
        tips:'Each tip meets the matching tip of its neighbour by construction. Change the tilt and the height and scale follow. Mark joins to see one contact per neighbouring pair.',
        free:'Height, tilt and scale move independently. A visible overlap of samples does not establish a connection in the infinite shape.'
      }[p.mode];
      const formula='Place '+d.n+' copies at equal angles φ around the unit circle, alternating signs σ = +1, −1. Each map sends x to (cos φ, sin φ, σh) + r Qx. Q rotates around the tangent (−sin φ, cos φ, 0) by σ times the tilt. Here h ≈ '+d.h.toFixed(6)+' and r ≈ '+d.r.toFixed(8)+'. The same maps repeat at every level.';
      return [d.n+' copies · scale '+d.r.toFixed(4)+' · tilt '+(d.alpha*180/Math.PI).toFixed(2)+'°',hint,formula+' Lighting comes from nearby samples. Surface thickness and colour are display choices.',
        name+' · '+count+(d.count===d.total?' centres':' samples')];
    }
    case 'sixfold':{
      const {edges,turns}=patterns[p.pattern-1];
      return [turns+' of 6 turns preserve this placement · 36 independent cycles in the first graph',
        'Moving the rings keeps the dimension at 2. The first ten wheels have rotational symmetry. Try the others for less regular arrangements.',
        'Use a regular hexagon of radius 5/21. On edges '+edges.join(', ')+' replace F with all 47 compositions F ∘ L of the 10-unit Loom. Spokes are 0–5, sides 6–11. Each final edge carries the full pattern.',
        count+' segments · 290 maps'];
    }
    case 'parallax':{
      if(d.tip){
        const {witness,moved}=d.tip;
        return [moved+' tips moved · '+count+' cells per side',
          witness?'All three shadows still match. Count ordered pairs of first-level cells separated by ('+witness[0].join(', ')+'). Mask 0 has '+witness[1]+' and mask 1 has '+witness[2]+'.':
            'Match 1 is the original pair. Of the 480 matching choices, only this pair has identical counts for every 3D displacement.',
          'Move the selected tips in the original masks, then repeat those masks. The download contains the two full digit lists. Each digit d places a copy by f(x) = (d + x) / 39. The shadow test counts all projected cells before drawing.',
          'Masks '+d.words.join(' / ')+' · Match '+p.match];
      }
      return [d.cycles+' cycles per first-level mask · '+count+' cells per side',
      p.mode==='field'?'Each anchor chooses its own pair of paths. All four copies share the choice. Try “Choose cycle count” to compare the simplest layout with one with 67 cycles.':'The same paths repeat at every level. Compare 8 and 67 cycles. Extra cycles can form little ladders without adding independent links between colours.',
      'Each digit d = g + b places a copy by f(x) = (d + x) / 39. Combine 153 anchors g with the four corners b of {0, 15}³ that have even or odd parity. The mask order picks the parity at each step. Root route indices are '+d.pair.join(' and ')+'. Axis checks compare integer cell counts before drawing.',
      'Masks '+d.words.join(' / ')+' · '+(p.mode==='field'?'Seed '+p.seed:'Fixed routes')];
    }
    case 'bloom':return ['12 separated lobes · dimension about 2.291',
      'Each new copy bends a little. Choose a lobe to frame it on its own and add one more outer map. The central opening stays empty.',
      'For each of twelve triples (v, A, h), apply f(x) = v + A(x + h|x|²) / (1 + 2h·x + |h|²|x|²). The display uses the origin at the end of each finite address. Higher levels use a repeatable sample.',
      count+(d.count===d.total?' addresses':' sampled addresses')];
    case 'compass':return ['Five spokes · 12 copies · dimension about 1.978',
      'Switch to the rim alone to see five tilted wheels. The crosswise axis of each little wheel runs parallel to the original spine.',
      'Join the midpoint of the unit spine to five equally spaced points on a perpendicular circle of radius 1/5. Join neighbours around the circle. Keep both halves of the spine. Each edge is a copy with the frame given below.',count+' segments'];
    case 'borromean':return [d.maps+' maps · each copy is 1/'+p.span+' of the original',
      'Compare the three rings alone at level 1 with the whole structure. The short bridge and the spine make the full network connected.',
      'Centre a 4 × 2 rectangle in the xy plane and add its two cyclic coordinate permutations. Place the centre halfway along the spine. Add one unit bridge in +z. Split every line into positive unit edges starting at a. Each sends x to (a + Qx) / '+p.span+'.',
      count+' segments'];
  }
}
const frames='For a wheel edge from a to b use F(x) = a + |b−a| Qx. Let d be its unit direction and e the unit spine vector. Q has columns d, e, d × e. The two spine maps use the identity.';
const axes='For the Loom use Qₓ = I, Qᵧ(x,y,z) = (−y,x,z) and Q𝓏(x,y,z) = (−z,y,x).';

export function mountStudy(root,initial,{back,backName,change,save,share,download,notify,asset,safe}){
  let data=initial,serial=0;
  const {kind}=data,s=studies[kind],find=sel=>root.querySelector(sel);
  root.innerHTML=`
  <div class="explore-heading">
    <div><button class="back-results quiet" id="study-back">← Back to ${backName}</button>
      <p class="eyebrow">Spatial studies / ${s.feature}</p><h1>${s.name}</h1></div>
    <div class="button-row"><button id="study-save" class="primary">Save to My finds</button>
      <button id="study-share">Share ↗</button><button id="study-picture">Image ↓</button></div>
  </div>
  <div class="study-layout">
    <div class="study-scene">
      <div class="study-window">
        <div class="study-canvas"></div>
        <div class="study-overlay"><span id="study-count"></span><span id="study-motion"></span></div>
        <div class="study-pair" hidden><span></span><span></span></div>
        <video controls playsinline preload="none" hidden></video>
      </div>
      <div class="study-actions button-row">
        <button id="study-spin">Turn</button><button id="study-dive" class="primary" hidden></button>
        ${kind==='lobes'?'<button data-axis="passages" id="study-passage">Twin passages</button>':''}
        <button data-axis="tilt">Fit</button>${['X','Y','Z'].map(a=>'<button data-axis="'+a+'">'+a+'</button>').join('')}
        <button id="study-full"></button>
      </div>
    </div>
    <aside class="study-notes">
      ${select('kind','Switch study',kind,Object.entries(studies).map(([k,v])=>[k,v.name]))}
      <p>${s.description}</p>
      <h2 id="study-facts"></h2><p id="study-hint"></p>
      ${s.film?'<button id="study-film">▶ Film · '+s.film+'</button>':''}
    </aside>
  </div>
  <div class="study-settings"><div id="study-options"></div><button id="study-reset" class="quiet">Reset study</button></div>
  ${kind==='lobes'?'<div class="study-variations" aria-label="Sixfold variations">'+lobePresets.map(([name],i)=>'<button data-preset="'+i+'"><img src="'+asset('studies/lobes'+(i?'-'+i:'')+'.webp')+'" alt="">'+name+'</button>').join('')+'</div>':''}
  <details class="study-rule"><summary>How it repeats</summary>
    <p id="study-formula"></p>
    ${kind==='compass'||kind==='sixfold'?'<p>'+frames+'</p>':''}
    ${kind==='borromean'||kind==='sixfold'?'<p>'+axes+'</p>':''}
    <div class="button-row"><button id="study-json">Download recipe ↓</button><button id="study-data">Download map data ↓</button><a class="button" href="./research/spatial-studies.md" target="_blank" rel="noopener">Construction notes ↗</a></div>
  </details>`;
  const spin=find('#study-spin'),dive=find('#study-dive'),film=find('#study-film'),video=find('video');
  const viewer=new StudyRenderer(find('.study-canvas'),msg=>{
    find('#study-motion').textContent=msg;
    spin.textContent=msg==='Turning'?'Stop':'Turn';
    if(dive.dataset.name)dive.textContent=msg.startsWith('Following')?'Stop zoom':dive.dataset.name;
  });
  const fullscreen=new ViewerFullscreen(find('.study-scene'),find('#study-full'),{onResize:()=>viewer.resize()});
  const closeFilm=()=>{
    if(!film||video.hidden)return;
    video.pause();video.hidden=true;film.textContent='▶ Film · '+s.film;
    find('.study-actions').hidden=false;find('#study-picture').disabled=false;
  };
  if(film)film.onclick=safe(async()=>{
    if(!video.hidden)return closeFilm();
    viewer.stop();
    if(!video.src)video.src=asset('studies/'+kind+'.mp4');
    video.hidden=false;film.textContent='← Return to 3D';
    find('.study-actions').hidden=true;find('#study-picture').disabled=true;
    video.scrollIntoView({block:'nearest'});
    try{await video.play();}catch(error){closeFilm();throw error;}
  });
  video.onended=closeFilm;
  async function refresh(next,focusKey){
    closeFilm();
    const ticket=++serial;
    const samePart=data.params.part===next.params.part;
    const whole=part=>['all','contacts'].includes(part);
    const keep=kind==='lobes'?focusKey==='depth'||(focusKey==='part'&&whole(data.params.part)&&whole(next.params.part)):
      !!focusKey&&samePart;
    if(kind==='lobes'){
      find('.study-notes p').textContent=next.params.mode==='tips'?'The whole ring repeats inside each lobe. Choose Neighbours to isolate two of them, or mark the points where they meet.':s.description;
      find('#study-passage').hidden=next.params.mode!=='original';
      root.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.preset)===presetIndex(next.params))));
    }
    data=next;change(next);
    const form=find('#study-options');
    form.innerHTML=settings(data);
    if(focusKey)form.querySelector('[data-setting="'+focusKey+'"],[data-step="'+focusKey+'"]')?.focus({preventScroll:true});
    find('#study-count').textContent='Drawing…';dive.hidden=true;
    find('#study-data').disabled=find('#study-save').disabled=true;
    const info=await viewer.load(data,keep);
    if(!info||ticket!==serial)return;
    find('#study-data').disabled=find('#study-save').disabled=false;
    const [facts,hint,formula,detail]=notes(data,info);
    find('#study-facts').textContent=facts;find('#study-hint').textContent=hint;
    find('#study-formula').textContent=formula;find('#study-count').textContent=detail;
    const pair=find('.study-pair');pair.hidden=!viewer.split;
    if(viewer.split)info.words.forEach((word,i)=>pair.children[i].textContent=word);
    if(viewer.route){
      dive.hidden=false;dive.dataset.name=dive.textContent=kind==='lobes'?'Dive 4 levels':'Zoom '+Number(info.zoom.toFixed(1))+'×';
    }
  }
  root.onchange=safe(async e=>{
    const key=e.target.dataset.setting;
    if(!key)return;
    if(key==='kind')return change(recipe(e.target.value));
    if(!e.target.checkValidity()){e.target.reportValidity();return;}
    const value=typeof data.params[key]==='number'?Number(e.target.value):e.target.value;
    await refresh(recipe(kind,kind==='lobes'?changeLobes(data.params,key,value):{...data.params,[key]:value}),key);
  });
  find('#study-options').onclick=safe(async e=>{
    const key=e.target.dataset.step;
    if(!key)return;
    const v=key==='seed'?crypto.getRandomValues(new Uint32Array(1))[0]:1+data.params[key]%(key==='pattern'?160:key==='match'?480:12);
    await refresh(recipe(kind,{...data.params,[key]:v}),key);
  });
  root.querySelectorAll('[data-preset]').forEach(b=>b.onclick=safe(async()=>{
    await refresh(recipe(kind,changeLobes(data.params,'preset',Number(b.dataset.preset))));
    // Keep the selected variation in sight even below the mobile gallery.
    const scene=find('.study-scene');
    if(scene&&scene.getBoundingClientRect().top<0)scene.scrollIntoView({block:'start'});
  }));
  find('#study-back').onclick=back;
  find('#study-reset').onclick=safe(()=>refresh(recipe(kind)));
  find('#study-share').onclick=safe(()=>share(data));
  find('#study-save').onclick=safe(()=>save(data,viewer.renderer.domElement));
  find('#study-json').onclick=()=>download(data,kind+'.json');
  find('#study-data').onclick=safe(async()=>{
    const source=kind==='bloom'?{maps:bloomMaps}:kind==='parallax'?viewer.px.reproduction:kind==='lobes'?lobeModel(data.params):{maps:mapsFor(data)};
    download({recipe:data,...source},kind+'-maps.json');
  });
  find('#study-picture').onclick=()=>{
    viewer.draw();viewer.renderer.domElement.toBlob(blob=>blob?download(blob,kind+'.png','image/png'):notify('Image unavailable.'));
  };
  spin.onclick=()=>viewer.controls.autoRotate?viewer.stop():viewer.spin();
  dive.onclick=()=>viewer.child?viewer.stop():viewer.dive();
  root.querySelectorAll('[data-axis]').forEach(b=>b.onclick=()=>viewer.view(b.dataset.axis));
  safe(()=>refresh(data))();
  return {
    pause(){video.pause();viewer.stop();},
    dispose(){++serial;fullscreen.dispose();viewer.dispose();video.pause();root.onchange=null;root.replaceChildren();}
  };
}
