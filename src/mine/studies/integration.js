import {rememberView,showPreview,forgetView} from './thumbnails.js';
import {parseStudy,startingPoints,studyEntry,studies,studyHash,StudyCollection} from './catalogue.js';

const originals=new Set(startingPoints.filter(e=>!e.study.params.roll).map(e=>e.id));
export const collection=new StudyCollection();
export function studyCard(entry,saved,asset,heart,index,dismissible){
  const s=studies[entry.study.kind],fav=collection.favourites.some(e=>e.id===entry.id);
  const key=entry.id.replaceAll('&','&amp;');
  return `<article class="card study-card" data-card="${key}">
    <div class="card-media"><button class="card-art" data-open="${key}">
      <img ${originals.has(entry.id)?'src="'+asset(entry.preview)+'"':''} loading="lazy" alt="Spatial preview of ${entry.name}">
      <span class="card-index">${String(index+1).padStart(2,'0')}${entry.miningRecommended?' · PICK':''}</span><span class="card-enter">Explore ↗</span></button>
      <div class="card-actions"><button class="card-action heart" data-favourite="${key}" aria-label="${fav?'Unfavourite':'Favourite'} ${entry.name}" aria-pressed="${fav}">${heart}</button>
        ${dismissible?'<button class="card-action dismiss" data-dismiss="'+key+'" aria-label="Dismiss '+entry.name+'" disabled>×</button>':''}</div><span class="dismissed-badge" hidden>Dismissed</span>
    </div>
    <div class="card-body"><p class="eyebrow">${s.name}</p>
      <h3><button data-open="${key}">${entry.name}</button></h3>
      <div class="tags">${entry.tags.slice(0,3).map(t=>'<span>'+t+'</span>').join('')}</div>
      <div class="card-meta"><span>${entry.detail}</span>${saved?'<button data-study-remove="'+key+'" aria-label="Remove '+entry.name+'">Remove</button>':Number.isFinite(entry.noveltyScore)?'<span>Difference '+entry.noveltyScore.toFixed(3)+'</span>':''}</div>
    </div></article>`;
}

export function setupStudies({root,navigation,go,notify,dialog,download,asset,esc,safe,refresh,mine}){
  let panel,current,origin='catalogue',ticket=0;
  async function save(data,canvas){
    collection.change(data);
    await rememberView(studyHash(data).slice(1),canvas).catch(()=>{});
    refresh();notify('Variation saved in My finds.');
  }
  function share(data){
    const link=new URL(studyHash(data),location.href).href;
    dialog('Share this variation',`<p>The link opens this pattern, level and component selection. Camera movements stay local.</p>
      <label>Recipe link<textarea id="share-url" rows="3" readonly>${esc(link)}</textarea></label>
      <div class="button-row"><button id="copy-link" class="primary">Copy link</button>
      <a href="${esc(link)}" class="button" target="_blank" rel="noopener">Open shared view ↗</a>
      <button id="share-json">Save JSON</button></div>`);
    const url=document.getElementById('share-url');
    document.getElementById('copy-link').onclick=async()=>{
      try{await navigator.clipboard.writeText(link);notify('Recipe link copied.');}
      catch{url.select();notify('Copy the selected recipe link.');}
    };
    document.getElementById('share-json').onclick=()=>download(data,data.kind+'.json');
  }
  function leave(){
    ++ticket;panel?.dispose();panel=null;
  }
  async function open(data,{history='push',score}={}){
    const from=navigation.current;
    if(!go('study',{hash:studyHash(data),history,top:true}))return;
    if(from!=='study')origin=from==='collection'?'collection':'catalogue';
    leave();current=data;
    const id=ticket;
    root.textContent='Opening variation…';
    const {mountStudy}=await import('./panel.js');
    if(id!==ticket)return;
    panel=mountStudy(root,data,{
      mine,score,back:()=>go(origin),backName:origin==='collection'?'My finds':'results',
      change(next){
        if(next.kind!==current.kind)return open(next);
        current=next;
        window.history.replaceState(window.history.state,'',studyHash(next));
      },save,share,asset,notify,download,safe
    });
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)panel?.pause();});
  return {
    open,leave,
    get current(){return current&&studyEntry(current)},
    async linked(hash,history='none'){
      const data=parseStudy(hash);
      if(!data)return false;
      await open(data,{history});return true;
    },
    resume:()=>current&&(navigation.current==='study'||open(current)),
    clearCurrent(){current=null;},
    bind(article,entry){
      if(!originals.has(entry.id)||entry.favourite!==undefined)showPreview(entry,article.querySelector('img'));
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
