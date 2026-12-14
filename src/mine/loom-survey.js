import {layouts,patterns} from '../families/hopf-loom.js';
import {gridRolls} from '../families/loom-grid.js';
import {sweepRows,trialEntry} from '../families/hopf-catalogue.js';

export function matchingTrials({layout,alternate,pattern,roll,extension}){
  return sweepRows().filter(p=>
    (!layout||p.layout===layout)&&(!alternate||(alternate==='pair'?p.alternate!=='none':p.alternate===alternate))&&
    (!pattern||pattern===p.pattern)&&(!roll||Number(roll)===p.roll)&&(!extension||Number(extension)===p.extension));
}

export function setupSweep(node,refresh){
  const size=12;
  let offset=0;
  const layoutOptions=layouts.map(l=>[l.id,l.name]);
  const control=(key,label,options)=>`<label>${label}<select name="${key}"><option value="">Any</option>${options.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
  node.innerHTML=[
    control('layout','First layout',layoutOptions),
    control('alternate','Next layout',[['none','Repeat first'],['pair','Any other layout'],...layoutOptions]),
    control('pattern','Roll pattern',patterns.map(p=>[p.value,p.label])),
    control('roll','Child roll',gridRolls.map(r=>[r,r+'°'])),
    control('extension','Extend spine',Array.from({length:9},(_,i)=>[2*i,'+'+2*i])),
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
    const rows=matchingTrials(Object.fromEntries(new FormData(node))),total=rows.length;
    if(offset>=total||offset<0)offset=0;
    back.disabled=offset===0;
    next.disabled=offset+size>=total;
    count.textContent=total?`${(offset+1).toLocaleString()}–${Math.min(total,offset+size).toLocaleString()} of ${total.toLocaleString()}`:'No matches';
    footer.hidden=total<=size;
    footer.querySelector('[data-prev]').disabled=back.disabled;
    footer.querySelector('[data-next]').disabled=next.disabled;
    footer.querySelector('span').textContent=count.textContent;
    return {total,entries:rows.slice(offset,offset+size).map(p=>trialEntry(p.trial))};
  };
}
