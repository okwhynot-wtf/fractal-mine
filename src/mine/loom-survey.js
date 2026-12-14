import {matchingGraphs,graphEntry} from '../families/loom-atlas.js';
import {layouts,patterns} from '../families/hopf-loom.js';
import {gridRolls} from '../families/loom-grid.js';
import {sweepRows,trialEntry} from '../families/hopf-catalogue.js';

export function matchingTrials({layout,alternate,pattern,roll,extension}){
  return sweepRows().filter(p=>
    (!layout||p.layout===layout)&&(!alternate||(alternate==='pair'?p.alternate!=='none':p.alternate===alternate))&&
    (!pattern||pattern===p.pattern)&&(!roll||Number(roll)===p.roll)&&(!extension||Number(extension)===p.extension));
}

export function setupSweep(node,refresh){
  const layoutOptions=layouts.map(l=>[l.id,l.name]);
  return pager(node,refresh,matchingTrials,p=>trialEntry(p.trial),[
    control('layout','First layout',layoutOptions),
    control('alternate','Next layout',[['none','Repeat first'],['pair','Any other layout'],...layoutOptions]),
    control('pattern','Roll pattern',patterns.map(p=>[p.value,p.label])),
    control('roll','Child roll',gridRolls.map(r=>[r,r+'°'])),
    control('extension','Extend spine',Array.from({length:9},(_,i)=>[2*i,'+'+2*i])),
  ]);
}

export function setupAtlas(node,refresh,getRows){
  return pager(node,refresh,q=>matchingGraphs(getRows(),q),graphEntry,[
    control('order','Rotation',[[4,'Quarter turn'],[2,'Half turn'],[1,'Free layout']]),
    control('kind','Link pattern',['Linked pair','Pairs','Chain','Hub','Link cycle','Web','Clusters'].map(x=>[x,x])),
    control('maps','Size and scale',[['small','Up to 36 maps'],['simple','28 maps · span 8'],['sixty','60 maps · span 8'],['over','Dimension above 2']]),
    control('contact','Frame contact',[['separate','Separate frames'],['shared','Shared vertices']]),
    control('sort','Sort by',[['small','Fewest maps'],['distance','Furthest from originals'],['links','Most linked pairs'],['cycles','Most cycles'],['dimension','Highest dimension'],['trial','Trial number']],'Mixed')
  ]);
}
function control(key,label,options,empty='Any'){
  return `<label>${label}<select name="${key}"><option value="">${empty}</option>${options.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
}
function pager(node,refresh,match,entry,controls){
  const size=12;
  let offset=0;
  node.innerHTML=[...controls,
    '<button type="reset">Clear filters</button><div class="sweep-pager"><button type="button" data-prev>← Previous</button><span class="small" role="status"></span><button type="button" data-next>Next →</button></div>'
  ].join('');
  const back=node.querySelector('[data-prev]'),next=node.querySelector('[data-next]'),count=node.querySelector('[role=status]');
  // A page can be twelve screens high on a phone. Offer the same controls
  // after the cards and return focus to the start of the next page.
  const grid=document.querySelector('#catalogue-grid'),footer=node.querySelector('.sweep-pager').cloneNode(true);
  footer.classList.add('sweep-bottom');footer.hidden=true;
  footer.querySelector('span').removeAttribute('role');
  grid.after(footer);
  node.onchange=()=>{offset=0;refresh();};
  node.onreset=()=>queueMicrotask(node.onchange);
  back.onclick=()=>{offset-=size;refresh();};
  next.onclick=()=>{offset+=size;refresh();};
  for(const [selector,button] of [['[data-prev]',back],['[data-next]',next]]){
    footer.querySelector(selector).onclick=()=>{
      button.click();
      grid.querySelector('[data-open]')?.focus({preventScroll:true});
      grid.scrollIntoView({block:'start'});
    };
  }
  return (visible)=>{
    footer.hidden=!visible;
    if(!visible)return null;
    const rows=match(Object.fromEntries(new FormData(node))),total=rows.length;
    if(offset>=total||offset<0)offset=0;
    back.disabled=offset===0;
    next.disabled=offset+size>=total;
    count.textContent=total?`${(offset+1).toLocaleString()}–${Math.min(total,offset+size).toLocaleString()} of ${total.toLocaleString()}`:'No matches';
    footer.hidden=total<=size;
    footer.querySelector('[data-prev]').disabled=back.disabled;
    footer.querySelector('[data-next]').disabled=next.disabled;
    footer.querySelector('span').textContent=count.textContent;
    return {total,entries:rows.slice(offset,offset+size).map(entry)};
  };
}
