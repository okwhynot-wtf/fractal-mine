import {rememberView,showView,forgetView} from './thumbnails.js';
import {parseStudy,recipe,studies,studyHash,StudyCollection} from './catalogue.js';

export function studyStrip(asset){
  return `<section class="study-strip" aria-labelledby="study-title">
    <div><p class="eyebrow">Spatial studies</p><h2 id="study-title">Five new ways in.</h2><button id="study-list">All studies ↓</button></div>
    ${Object.entries(studies).map(([key,s])=>`<button data-study="${key}">
      <img src="${asset('studies/'+key+'.webp')}" alt=""><strong>${s.name}</strong><span>${s.feature}</span></button>`).join('')}
    </section>`;
}
export const collection=new StudyCollection();
export function studyCard(entry,saved,asset,heart){
  const s=studies[entry.study.kind],fav=collection.favourites.some(e=>e.id===entry.id);
  const key=entry.id.replaceAll('&','&amp;');
  return `<article class="card study-card" data-card="${key}">
    <div class="card-media"><button class="card-art" data-open="${key}">
      <img src="${asset(entry.preview)}" loading="lazy" alt="${s.name} family preview">
      <span class="card-index">Study</span><span class="card-enter">Explore ↗</span></button>
      <div class="card-actions"><button class="card-action heart" data-favourite="${key}" aria-label="${fav?'Unfavourite':'Favourite'} ${entry.name}" aria-pressed="${fav}">${heart}</button></div>
    </div>
    <div class="card-body"><p class="eyebrow">${s.feature}</p>
      <h3><button data-open="${key}">${entry.name}</button></h3>
      <div class="tags">${entry.tags.slice(0,3).map(t=>'<span>'+t+'</span>').join('')}</div>
      <div class="card-meta"><span>${entry.detail}</span>${saved?'<button data-study-remove="'+key+'" aria-label="Remove '+entry.name+'">Remove</button>':'<span>Spatial study</span>'}</div>
    </div></article>`;
}

export function setupStudies({root,navigation,go,notify,dialog,download,asset,esc,safe,refresh,browse}){
  let panel,current,origin='catalogue',ticket=0;
  async function save(data,canvas){
    collection.change(data);
    await rememberView(studyHash(data).slice(1),canvas).catch(()=>{});
    refresh();notify('Study saved in My finds.');
  }
  function share(data){
    const link=new URL(studyHash(data),location.href).href;
    dialog('Share this study',`<p>The link opens this pattern, level and component selection. Camera movements stay local.</p>
      <label>Study link<textarea id="share-url" rows="3" readonly>${esc(link)}</textarea></label>
      <div class="button-row"><button id="copy-link" class="primary">Copy link</button>
      <a href="${esc(link)}" class="button" target="_blank" rel="noopener">Open shared view ↗</a>
      <button id="share-json">Save JSON</button></div>`);
    const url=document.getElementById('share-url');
    document.getElementById('copy-link').onclick=async()=>{
      try{await navigator.clipboard.writeText(link);notify('Study link copied.');}
      catch{url.select();notify('Copy the selected study link.');}
    };
    document.getElementById('share-json').onclick=()=>download(data,data.kind+'.json');
  }
  function leave(){
    ++ticket;panel?.dispose();panel=null;
  }
  async function open(data,{history='push'}={}){
    const from=navigation.current;
    if(!go('study',{hash:studyHash(data),history,top:true}))return;
    if(from!=='study')origin=from==='collection'?'collection':'catalogue';
    leave();current=data;
    const id=ticket;
    root.textContent='Opening study…';
    const {mountStudy}=await import('./panel.js');
    if(id!==ticket)return;
    panel=mountStudy(root,data,{
      back:()=>go(origin),backName:origin==='collection'?'My finds':'results',
      change(next){
        if(next.kind!==current.kind)return open(next);
        current=next;
        window.history.replaceState(window.history.state,'',studyHash(next));
      },save,share,asset,notify,download,safe
    });
  }
  document.querySelectorAll('[data-study]').forEach(b=>b.onclick=safe(()=>open(recipe(b.dataset.study))));
  document.getElementById('study-list').onclick=browse;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)panel?.pause();});
  return {
    open,leave,
    async linked(hash,history='none'){
      const data=parseStudy(hash);
      if(!data)return false;
      await open(data,{history});return true;
    },
    resume:()=>current&&open(current),
    clearCurrent(){current=null;},
    bind(article,entry){
      if(entry.favourite!==undefined)showView(entry.id,article.querySelector('img')).catch(()=>{});
      article.querySelector('[data-favourite]').onclick=safe(()=>{
        collection.change(entry.study,'toggle');refresh();
        notify(collection.favourites.some(e=>e.id===entry.id)?'Favourite saved in My finds.':'Removed from favourites. Still in My finds.');
      });
      const remove=article.querySelector('[data-study-remove]');
      if(remove)remove.onclick=safe(()=>{
        const old=collection.change(entry.study,'remove');refresh();
        forgetView(entry.id).catch(()=>{});
        if(old)notify('Removed from My finds.',{undo:()=>{collection.change({...old.study,favourite:old.favourite});refresh();}});
      });
    }
  };
}
