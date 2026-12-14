import {bottleneckTrace} from '../families/loom-bottlenecks.js';
import {loomModel,bridgePreview} from './loom-preview.js';
import {makeGraph} from '../families/hopf-geometry.js';
import {loomFacts} from '../families/hopf-loom.js';

const $=s=>document.querySelector(s);
const labels=['Amber','Jade','Blue','Violet','Coral','Lime','Sky'];
const mapped=(path,m)=>path.map(p=>p.map(x=>x/m));

export function showLoomFacts(config){
  const f=loomFacts(config);
  if(!f)return;
  const alternate=f.stages.length===2;
  const info=$('#construction-facts');
  const trace=bottleneckTrace(f,1);
  info.hidden=false;
  $('#find-description').textContent=f.stages.map(s=>s.name+' · '+s.description).join(' ');
  $('#formula').textContent='Sₑ(p) = (aₑ + Qₑ Rₓ(θₑ) p) / m';
  $('#rule-description').textContent='Start with the unit line. Each copy turns about it, rotates to point along an edge, then scales and moves into place. '+
    (alternate?'A produces B and B produces A. The scale of one full return is 1/'+f.zoom+'.':'Each copy is 1/'+f.zoom+' of the whole.');
  $('#math-facts').textContent='Dimension log('+f.maps+') / log('+f.zoom+') ≈ '+f.dimension.toFixed(5)+'. '+
    (f.order>1?'The whole rule preserves '+f.order+'-fold rotation about the spine. ':'')+
    'Both ends stay fixed to their assigned vertices. The ideal network is connected and contains a linked pair in every neighbourhood. Thick tubes may look as though they touch.';
  info.innerHTML=f.stages.map(({name,span,metrics:t})=>
    `<p><strong>${name}</strong> · span ${span} · ${t.edges} edges · ${t.cycles} independent cycles · ${t.linkedPairs} linked pairs among the marked loops. With a unit resistor on each edge, ${t.liveEdges} edges carry current between the ends and total resistance is ${t.resistance.toFixed(3)}.${t.brunnianWitness?' <a href="./research/loom-triple.md" target="_blank" rel="noopener">Three loops that only link together ↗</a>':''}</p>`).join('')+
    `<p>Every end-to-end route crosses ${trace.perPeriod} compulsory intervals per full return. The points that separate the ends have dimension log(${trace.perPeriod}) / log(${f.zoom}) ≈ ${trace.dimension.toFixed(5)}. See Bottlenecks in Shape.</p>`+
    `<p>On the first end route the isolated copy turns ${f.endRoll}° per full return. Its orientation repeats after ${f.returns} return${f.returns===1?'':'s'} using the known symmetry. The journey camera also moves.</p>`;
}

export function wireLoom({getViewer,stop,render,flush,safe}){
  const box=$('#loom-bar');
  box.innerHTML=`<div class="loom-row"><div class="segments" id="loom-depth" aria-label="Visible generation">
    <button data-depth="1">1 · Layout</button><button data-depth="2">2 · Copies</button><button data-depth="3">3 · Detail</button>
  </div><button id="trace-loom" aria-pressed="false">Isolate links</button><button id="loom-bridges" aria-pressed="false">Bottlenecks</button><span class="small" id="loom-hint"></span></div>
  <div id="bridge-study" hidden><div id="bridge-bands" aria-hidden="true"></div><p class="small" role="status"></p></div>
  <div id="loom-isolation" hidden><div class="loom-row"><select id="loom-mark" aria-label="Loops to isolate"></select><div id="loom-legend"></div></div><p class="small" id="loom-insight"></p></div>`;
  let active=false,marks=[],facts=null,model=null;
  const bridges=$('#loom-bridges'),study=$('#bridge-study');
  const mark=$('#loom-mark'),trace=$('#trace-loom'),legend=$('#loom-legend');
  const stageButtons=[...box.querySelectorAll('[data-depth]')];
  function syncDepth(){
    for(const b of stageButtons){
      const selected=active!=='links'&&$('#generations').value==='last'&&b.dataset.depth===$('#depth').value;
      b.classList.toggle('active',selected);b.setAttribute('aria-pressed',selected);
    }
  }
  function setActive(value){
    active=value;
    trace.textContent=value==='links'?'Show full fractal':'Isolate links';
    trace.setAttribute('aria-pressed',value==='links');
    bridges.setAttribute('aria-pressed',value==='bridges');
    bridges.textContent=value==='bridges'?'Hide bottlenecks':'Bottlenecks';
    study.hidden=value!=='bridges';
    $('#loom-isolation').hidden=value!=='links';
    if(facts)$('#family-controls').hidden=!!value;
    syncDepth();
  }
  function showBridges(depth,fit){
    $('#depth').value=String(depth);$('#generations').value='last';$('#component').value='';
    setActive('bridges');
    const t=bottleneckTrace(facts,depth),last=t.levels.at(-1),v=getViewer();
    v.setCurves(bridgePreview(model,t),{mode:'solid',colorBy:'uniform',thickness:.025});
    if(fit)v.fit($('#viewpoint').value);
    $('#stage-readout').textContent=last.count.toLocaleString()+' / '+last.total.toLocaleString()+' SPINE EDGES';
    $('#stage-mode').textContent='BOTTLENECKS / DRAG TO ORBIT';
    $('#journey-status').textContent='Gold shows the parts of the spine every end-to-end path must use. Try 1, 2 and 3.';
    $('#bridge-bands').innerHTML=t.levels.map(({count,runs,total},i)=>
      `<div><span>${i+1}</span><svg width="100%" height="10" viewBox="0 0 ${total} 1" preserveAspectRatio="none"><path stroke="currentColor" d="${runs.map(([a,b])=>'M'+a+' .5H'+b).join('')}"/></svg><span>${count.toLocaleString()}</span></div>`).join('');
    study.querySelector('p').textContent='Every row shows the full spine. At step '+depth+', '+last.count.toLocaleString()+' of its '+last.total.toLocaleString()+' edges have no detour. The limiting set of bottlenecks has dimension '+t.dimension.toFixed(4)+'.';
  }
  bridges.onclick=safe(async()=>{
    await flush();
    if(active==='bridges'){setActive(false);return render();}
    stop();showBridges(Math.max(1,+$('#depth').value),true);
  });
  function draw(fit){
    const {paths,span,triple}=marks[+mark.value];
    const loops=paths.map((path,i)=>({points:mapped(path,span),component:'links',generation:i,closed:true,worldScale:1/span}))
      .filter((_,i)=>legend.children[i].getAttribute('aria-pressed')==='true');
    if(!loops.length)return;
    const viewer=getViewer();
    viewer.setCurves(loops,{mode:'solid',colorBy:'generation',thickness:.068});
    if(fit)viewer.fit($('#viewpoint').value);
    $('#stage-readout').textContent=loops.length+' OF '+paths.length+' LOOPS';
    $('#stage-mode').textContent='LINK STUDY / DRAG TO ORBIT';
    $('#loom-insight').textContent=triple?'Hide any one frame. The other two can separate. All three together are interlocked.':'Toggle a colour to follow one loop. The spine and other connections are hidden.';
    $('#journey-status').textContent='Isolated generator loops. Playing a journey restores the full network.';
  }
  function isolate(){
    const {paths}=marks[+mark.value];
    legend.innerHTML=paths.map((_,i)=>`<button aria-pressed="true">${labels[i]??'Loop '+(i+1)}</button>`).join('');
    for(const b of legend.children)b.onclick=()=>{
      if(b.getAttribute('aria-pressed')==='true'&&legend.querySelectorAll('[aria-pressed=true]').length===1)return;
      b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');draw(false);
    };
    setActive('links');draw(true);
  }
  mark.onchange=isolate;
  trace.onclick=safe(async()=>{
    await flush();
    if(active==='links'){setActive(false);return render();}
    stop();isolate();
  });
  for(const b of stageButtons)b.onclick=safe(async()=>{
    await flush();
    if(active==='bridges')return showBridges(+b.dataset.depth,false);
    setActive(false);
    $('#depth').value=b.dataset.depth;$('#generations').value='last';$('#component').value='';
    await render();
  });
  function configure(config){
    facts=loomFacts(config);marks=[];model=facts?loomModel(config):null;
    setActive(false);
    box.hidden=$('#loom-png').hidden=!facts;
    $('#variation-help').hidden=!!facts;
    for(const o of $('#depth').options)o.hidden=!!facts&&+o.value>3;
    if(!facts)return;
    if(+$('#depth').value>3)$('#depth').value='3';
    const p=config.design.parameters;
    const back=$('[data-family-control="returnRoll"]');
    if(back)back.closest('label').hidden=p.alternate==='none';
    for(const s of facts.stages){
      const {loops,pairs}=makeGraph(s.id,s.span);
      const add=(title,paths,triple=false)=>marks.push({title:s.name+' · '+title,paths,span:s.span,triple});
      if(s.metrics.brunnianWitness)add('Three-way link',loops.slice(0,3),true);
      if(s.id==='chain'||s.id==='crown'||s.id==='twin')add('All linked loops',loops);
      pairs.forEach(([i,j],k)=>add('Linked pair '+(k+1),[loops[i],loops[j]]));
    }
    mark.replaceChildren(...marks.map((m,i)=>new Option(m.title,String(i))));
    $('#loom-hint').textContent=facts.stages.some(s=>s.metrics.brunnianWitness)?'Isolate the three-way link and hide a frame.':
      facts.stages.map(s=>s.span+'×').join(' then ')+' closer per step · D '+facts.dimension.toFixed(3);
    $('#loom-png').onclick=()=>getViewer().exportImage('hopf-loom.png');
    syncDepth();
  }
  return {configure,syncDepth,get active(){return active;},exit(){if(active)setActive(false);}};
}
