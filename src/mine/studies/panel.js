import {lobePresets,presetIndex,changeLobes,lobeModel,tiltLimit} from './lobes.js';
import {ViewerFullscreen} from '../../viewer-fullscreen.js';
import {bloomMaps} from './bloom.js';
import {exploreFrame,wireTabs} from '../explore-frame.js';
import {mapsFor} from './lace.js';
import {StudyRenderer} from './renderer.js';
import {compassDepth,studyEntry,patterns,placementName,recipe,studies} from './catalogue.js';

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
  const depth=limit=>input('depth','Depth',range(limit));
  const slider=(key,label,min,max,suffix='')=>`<label>${label} <output>${p[key]}${suffix}</output>
    <input type="range" aria-label="${label}" data-setting="${key}" min="${min}" max="${max}" value="${p[key]}" data-suffix="${suffix}"></label>`;
  const roll=slider('roll','Child roll',-180,179,'°');
  switch(kind){
    case 'lobes':{
      const preset=presetIndex(p);
      let controls=select('preset','Starting shape',preset,[...(preset<0?[[-1,'Custom']]:[]),...lobePresets.map(([n],i)=>[i,n])])+input('mode','Rule',[['original','Original'],['trace','Vary height'],['tips','Join tips'],['free','Free settings']]);
      if(p.mode==='trace')controls+=input('rise','Height',range(37,0).map(i=>[480+i*20,((480+i*20)/1000).toFixed(2)]));
      if(p.mode==='tips'||p.mode==='free'){
        controls+=input('n','Lobes',p.mode==='free'?[4,6,8,10,12,14,16]:[6,8,10,12,14,16]);
        if(p.mode==='tips'&&p.n>=10)controls+=input('reach','Tip index',[2,4]);
        controls+=slider('angle','Tilt',-tiltLimit(p),tiltLimit(p),'°');
        if(p.mode==='free')controls+=slider('scale','Scale × 1000',160,560)+slider('rise','Height × 1000',-1200,1200);
      }
      const parts=[['all','Whole form'],['single','First lobe'],['adjacent','Neighbours']];
      if(p.mode!=='free')parts.push(['contacts','Mark joins']);
      return controls+depth(12)+part(parts);
    }
    case 'sixfold':return input('pattern','Placement · 160 wheels',patterns.map(({turns},i)=>
      [i+1,placementName(i+1)+' · '+(turns===1?'asymmetric':turns+'-fold')]))+
      '<button data-step="pattern">Next wheel →</button>'+roll+depth(2)+part([['all','Whole wheel'],['rings','Ring groups'],['single','One insertion'],['frame','Supporting frame']]);
    case 'parallax':return input('mode','Scaffold',[['field','Seeded routes'],['original','Original'],['census','Choose cycle count'],['tips','Matched tips']])+
      (p.mode==='field'?'<label>Seed<input data-setting="seed" type="number" min="0" max="4294967295" step="1" required value="'+p.seed+'"></label><button data-step="seed">New seed ↻</button>':
      p.mode==='census'?input('cycles','Cycles per mask',range(60,8)):
      p.mode==='tips'?'<label>Match · 1–480<input data-setting="match" type="number" min="1" max="480" step="1" required value="'+p.match+'"></label><button data-step="match">Next match →</button>':'')+
      input('word','Mask order',[['00','00 / 11'],['01','01 / 10'],['10','10 / 01'],['11','11 / 00']])+depth(2)+
      part([['pair','Side by side'],['both','Overlay'],['first','Gold only'],['second','Teal only']]);
    case 'compass':return input('spokes','Spokes',range(8,3))+slider('radius','Radius × 1000',120,300)+roll+depth(compassDepth(p.spokes))+part([['all','Whole wheel'],['rim','Rim'],['spokes','Spokes'],['axis','Spine']]);
    case 'borromean':return input('span','Spine length',range(9).map(i=>6+2*i))+roll+depth(3)+
      part([['all','Whole structure'],['rings','Three rings'],['pair','Two rings'],['gold','Gold ring'],['teal','Teal ring'],['purple','Violet ring']]);
    case 'bloom':return slider('size','Copy size',60,105,'%')+slider('curve','Bend',0,100,'%')+roll+depth(8)+part([[0,'Whole bloom'],...range(12).map(i=>[i,'Lobe '+i])])+'<button data-step="part">Next lobe →</button>';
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
        'The squared scales still sum to one. Overlaps may change as the inserts turn. The first ten wheels have rotational symmetry. Try the others for less regular arrangements.',
        'Use a regular hexagon of radius 5/21. Rotate each selected edge frame about its own spine by '+p.roll+'°. On edges '+edges.join(', ')+' replace F with all 47 compositions F ∘ L of the 10-unit Loom. Spokes are 0–5, sides 6–11. Each final edge carries the full pattern.',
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
    case 'bloom':return ['12 lobes · '+p.size+'% scale · '+p.curve+'% bend · '+p.roll+'° roll',
      'Choose a lobe in Inspect to add one outer map. Set bend to zero for straight similarities. The reference dimension applies only to the original recipe.',
      'Scale h by '+p.curve+'% and A by '+p.size+'%, then rotate its output by '+p.roll+'° around v. For each modified triple (v, A, h), apply f(x) = v + A(x + h|x|²) / (1 + 2h·x + |h|²|x|²). The display uses the origin at the end of each finite address. Higher levels use a repeatable sample.',
      count+(d.count===d.total?' addresses':' sampled addresses')];
    case 'compass':return [p.spokes+' spokes · '+d.maps+' copies · radius '+p.radius/1000,
      'Switch to the rim alone in Inspect to see the tilted wheels. Child roll turns each one without moving its two attachment points.',
      'Join the midpoint of the unit spine to '+p.spokes+' equally spaced points on a perpendicular circle of radius '+p.radius/1000+'. Roll each non-spine frame by '+p.roll+'° around its edge. Join neighbours around the circle. Keep both halves of the spine. Each edge is a copy with the frame given below.',count+' segments'];
    case 'borromean':return [d.maps+' maps · each copy is 1/'+p.span+' of the original',
      'Compare the three rings alone at level 1 with the whole structure. The short bridge and the spine make the full network connected.',
      'Centre a 4 × 2 rectangle in the xy plane and add its two cyclic coordinate permutations. Place the centre halfway along the spine. Add one unit bridge in +z. Split every line into positive unit edges starting at a. Roll the ring frames by '+p.roll+'° around each edge. Each sends x to (a + Qx) / '+p.span+'.',
      count+' segments'];
  }
}
const frames='For a wheel edge from a to b use F(x) = a + |b−a| Qx. Let d be its unit direction and e the unit spine vector. Q has columns d, e, d × e. The two spine maps use the identity.';
const axes='For the Loom use Qₓ = I, Qᵧ(x,y,z) = (−y,x,z) and Q𝓏(x,y,z) = (−z,y,x).';

export function mountStudy(root,initial,{back,backName,change,save,share,download,notify,asset,safe,mine,score}){
  let data=initial,serial=0;
  const {kind}=data,s=studies[kind],find=sel=>root.querySelector(sel);
  const panel=(id,html)=>`<section id="study-panel-${id}" role="tabpanel" tabindex="0" aria-labelledby="study-tab-${id}" ${id==='shape'?'':'hidden'}>
    <div class="detail-body">${html}</div></section>`;
  root.innerHTML=exploreFrame('study-',
    panel('shape',`<div class="control-grid" id="study-options"></div>
      <button id="study-reset" class="quiet">Reset to source</button>`)+
    panel('journey',`<div class="control-grid">
      <label>Motion<select id="study-route"><option value="dive">Recursive journey</option><option value="spin">Turntable</option></select></label>
      <label>Return cycles<select id="study-cycles">${range(5).map(n=>'<option '+(n===(kind==='lobes'?4:1)?'selected':'')+'>'+n+'</option>').join('')}</select></label>
      <label>Duration<select id="study-duration"><option value="12">12 seconds</option><option value="24" ${kind==='lobes'?'selected':''}>24 seconds</option><option value="36">36 seconds</option></select></label>
      <label>Viewpoint<select id="study-viewpoint"><option value="tilt">Three-quarter view</option>${kind==='lobes'?'<option value="passages">Twin passages</option><option value="ring">Lobe ring</option>':''}<option>X</option><option>Y</option><option>Z</option></select></label>
      ${s.film?'<button id="study-film">▶ Reference film · '+s.film+'</button>':''}
    </div>`)+
    panel('inspect',`<div class="control-grid"><div id="study-inspection"></div>
      <div class="button-row">${['X','Y','Z'].map(a=>'<button data-axis="'+a+'">'+a+'</button>').join('')}</div>
      <button id="study-picture">Save image ↓</button></div><p class="small" id="study-facts"></p>`)+
    panel('recipe',`<p id="study-hint" class="small"></p><p class="formula" id="study-formula"></p>
      ${['compass','sixfold'].includes(kind)?'<p class="small">'+frames+'</p>':''}
      ${['borromean','sixfold'].includes(kind)?'<p class="small">'+axes+'</p>':''}
      ${Number.isFinite(score)?'<p class="small">Source difference '+score.toFixed(3)+' · average distance to its closest neighbours in this family, based on sampled geometry and construction features.</p>':''}
      <div class="button-row"><button id="study-json">Download exact recipe ↓</button><button id="study-data">Download map data ↓</button><a class="button" href="./research/spatial-studies.md" target="_blank" rel="noopener">Construction notes ↗</a></div>`),
    '<div class="study-pair" hidden><span></span><span></span></div><video controls playsinline preload="none" hidden></video>');
  wireTabs(root);
  find('#study-back-results').textContent='← Back to '+backName;
  find('#study-back-results').onclick=back;
  find('#study-mine-this').onclick=mine;
  const play=find('#study-play-journey'),seek=find('#study-journey-seek'),route=find('#study-route'),
    cycles=find('#study-cycles'),duration=find('#study-duration'),viewpoint=find('#study-viewpoint'),
    film=find('#study-film'),video=find('video'),status=find('#study-journey-status');
  const viewer=new StudyRenderer(find('#study-viewer'),(msg,t)=>{
    find('#study-stage-mode').textContent=msg||'EXPLORE / DRAG TO ORBIT';
    seek.value=Math.round(1000*(t??0));syncMotion();
  });
  function syncMotion(){
    const turn=route.value==='spin';
    cycles.disabled=turn;
    play.textContent=viewer.frame?'Ⅱ Pause':viewer.animateAt?'▶ Resume':turn?'▶ Turntable':'▶ Recursive journey';
    status.textContent=turn?(kind==='parallax'?'Turn both masks together. Use X, Y or Z in Inspect to compare their shadows.':'Rotate the current view through one full turn.'):'Follow one copy through '+cycles.value+' return'+(cycles.value==='1'?'':'s')+' in '+duration.value+' seconds.';
  }
  function prepare(){
    if(viewer.progress===1)viewer.stop();
    if(!viewer.animateAt)viewer.prepare(route.value==='spin',Number(cycles.value),viewpoint.value);
  }
  play.onclick=()=>{
    if(viewer.frame)viewer.pause();
    else{prepare();viewer.play(Number(duration.value));}
    syncMotion();
  };
  seek.oninput=()=>{const t=Number(seek.value)/1000;prepare();viewer.seek(t);syncMotion();};
  find('#study-free-explore').onclick=()=>viewer.stop();
  const fit=()=>{viewpoint.value=['compass','sixfold'].includes(kind)&&data.params.part!=='single'?'X':'tilt';viewer.view(viewpoint.value);};
  find('#study-fit-view').onclick=fit;
  viewpoint.onchange=()=>viewer.view(viewpoint.value);
  for(const el of [route,cycles,duration])el.onchange=()=>viewer.stop();
  root.querySelectorAll('[data-axis]').forEach(b=>b.onclick=()=>{viewpoint.value=b.dataset.axis;viewer.view(viewpoint.value);});
  const fullscreen=new ViewerFullscreen(find('.scene-column'),find('#study-fullscreen-view'),{onResize:()=>viewer.resize()});
  function closeFilm(){
    if(!film||video.hidden)return;
    video.pause();video.hidden=true;film.textContent='▶ Reference film · '+s.film;
    find('.playbar').hidden=false;find('#study-picture').disabled=false;
  }
  if(film)film.onclick=safe(async()=>{
    if(!video.hidden)return closeFilm();
    viewer.stop();
    if(!video.src)video.src=asset('studies/'+kind+'.mp4');
    video.hidden=false;film.textContent='← Return to 3D';
    find('.playbar').hidden=true;find('#study-picture').disabled=true;
    try{await video.play();}catch(error){closeFilm();throw error;}
  });
  video.onended=closeFilm;
  async function refresh(next,focusKey){
    closeFilm();
    const ticket=++serial;
    const keep=!!focusKey&&data.params.part===next.params.part&&
      !['preset','mode','spokes','n'].includes(focusKey)&&!(kind==='bloom'&&next.params.part);
    data=next;change(next);
    find('#study-find-family').textContent=s.name;
    find('#study-find-name').textContent=studyEntry(data).name;
    const form=find('#study-options'),inspection=find('#study-inspection');
    form.innerHTML=settings(data);
    inspection.replaceChildren(...[...form.children].filter(el=>el.matches('[data-step="part"]')||el.querySelector('[data-setting="part"],[data-setting="depth"]')));
    if(focusKey)find('[data-setting="'+focusKey+'"]')?.focus({preventScroll:true});
    find('#study-stage-readout').textContent='Drawing…';
    seek.disabled=play.disabled=find('#study-data').disabled=find('#study-save-find').disabled=true;
    const info=await viewer.load(data,keep);
    if(!info||ticket!==serial)return;
    if(!keep)viewpoint.value=['compass','sixfold'].includes(kind)&&data.params.part!=='single'?'X':'tilt';
    seek.disabled=play.disabled=find('#study-data').disabled=find('#study-save-find').disabled=false;
    const [facts,hint,formula,detail]=notes(data,info);
    find('#study-facts').textContent=facts;find('#study-hint').textContent=hint;
    find('#study-formula').textContent=formula;find('#study-stage-readout').textContent=detail;
    const pair=find('.study-pair');pair.hidden=!viewer.split;
    if(viewer.split)info.words.forEach((word,i)=>pair.children[i].textContent=word);
    route.options[0].disabled=!viewer.route;
    if(!viewer.route)route.value='spin';
    else if(!keep)route.value='dive';
    syncMotion();
  }
  root.oninput=e=>{
    if(e.target.matches('[type=range][data-setting]'))e.target.previousElementSibling.value=e.target.value+e.target.dataset.suffix;
  };
  root.onchange=safe(async e=>{
    const key=e.target.dataset.setting;
    if(!key)return;
    if(!e.target.checkValidity()){e.target.reportValidity();return;}
    const value=key==='preset'||typeof data.params[key]==='number'?Number(e.target.value):e.target.value;
    if(key==='preset'&&value<0)return;
    const params=kind==='lobes'?changeLobes(data.params,key,value):{...data.params,[key]:value};
    if(kind==='compass')params.depth=Math.min(params.depth,compassDepth(params.spokes));
    await refresh(recipe(kind,params),key);
  });
  root.onclick=safe(async e=>{
    const key=e.target.dataset.step;
    if(!key)return;
    const v=key==='seed'?crypto.getRandomValues(new Uint32Array(1))[0]:1+data.params[key]%(key==='pattern'?160:key==='match'?480:12);
    await refresh(recipe(kind,{...data.params,[key]:v}),key);
  });
  find('#study-reset').onclick=safe(()=>refresh(initial));
  find('#study-share-find').onclick=safe(()=>share(data));
  find('#study-save-find').onclick=safe(()=>save(data,viewer.renderer.domElement));
  find('#study-json').onclick=()=>download(data,kind+'.json');
  find('#study-data').onclick=safe(async()=>{
    const source=kind==='bloom'?{maps:bloomMaps(data.params)}:kind==='parallax'?viewer.px.reproduction:kind==='lobes'?lobeModel(data.params):{maps:mapsFor(data)};
    download({recipe:data,...source},kind+'-maps.json');
  });
  find('#study-picture').onclick=()=>{
    viewer.draw();viewer.renderer.domElement.toBlob(blob=>blob?download(blob,kind+'.png','image/png'):notify('Image unavailable.'));
  };
  safe(()=>refresh(data))();
  return {
    pause(){video.pause();viewer.stop();},
    dispose(){++serial;fullscreen.dispose();viewer.dispose();video.pause();root.oninput=root.onchange=root.onclick=null;root.replaceChildren();}
  };
}
