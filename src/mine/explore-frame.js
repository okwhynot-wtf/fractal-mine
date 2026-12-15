// Shared shell for the curve viewer and the specialised point/edge renderers.
const tabs=[['shape','Shape'],['journey','Journey'],['inspect','Inspect'],['recipe','Recipe']];
export function exploreFrame(prefix,panels,overlay=''){
  const id=name=>prefix+name;
  return `<div class="explore-heading">
    <div><button id="${id('back-results')}" class="back-results quiet">← Back to results</button>
      <p class="eyebrow" id="${id('find-family')}">RECURSIVE SPATIAL STRUCTURE</p><h1 id="${id('find-name')}">Choose a find</h1></div>
    <div class="button-row"><button id="${id('mine-this')}">Mine around this</button><button id="${id('save-find')}" class="primary">Save variation</button><button id="${id('share-find')}">Share ↗</button></div>
  </div>
  <div class="explore-layout">
    <div class="scene-column">
      <div class="stage" id="${id('stage')}">
        <div id="${id('viewer')}"></div>
        <div class="stage-label"><span class="live-dot"></span><span id="${id('stage-mode')}">EXPLORE / DRAG TO ORBIT</span></div>
        <div class="stage-actions"><button id="${id('fit-view')}" class="fit-button" aria-label="Fit entire structure">Fit view</button><button id="${id('fullscreen-view')}" class="fit-button" aria-label="Open fullscreen viewer" aria-pressed="false">Fullscreen ↗</button></div>
        <div id="${id('stage-readout')}" class="stage-readout"></div>${overlay}
      </div>
      <div class="playbar"><button id="${id('play-journey')}" class="primary">▶ Recursive journey</button><input id="${id('journey-seek')}" type="range" min="0" max="1000" value="0" aria-label="Journey position" disabled><button id="${id('free-explore')}" class="quiet">Free explore</button></div>
      <div id="${id('stage-sequence')}" class="stage-sequence" aria-label="Recursive stages" hidden></div>
      <p id="${id('journey-status')}" class="small" role="status">Follow a repeating branch inward, then return to the whole.</p>
    </div>
    <aside class="inspector" aria-label="Fractal controls">
      <div class="control-tabs" role="tablist" aria-label="Explore controls">
        ${tabs.map(([key,label],i)=>`<button id="${prefix}tab-${key}" role="tab" aria-controls="${prefix}panel-${key}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-panel="${key}">${label}</button>`).join('')}
        <span class="controls-hint">Tweak below. Watch above.</span>
      </div>
      <div class="control-panels">${panels}</div>
    </aside>
  </div>`;
}
export function wireTabs(root){
  const buttons=[...root.querySelectorAll('[data-panel]')];
  function select(id,focus=false){
    for(const tab of buttons){
      const active=tab.dataset.panel===id;
      tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
      root.querySelector('#'+tab.getAttribute('aria-controls')).hidden=!active;
      if(active&&focus)tab.focus();
    }
    root.querySelector('.control-panels').scrollTop=0;
  }
  buttons.forEach((button,i)=>{
    button.onclick=()=>select(button.dataset.panel);
    button.onkeydown=event=>{
      const n=buttons.length,next={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[event.key];
      if(Number.isInteger(next)){event.preventDefault();select(buttons[next].dataset.panel,true);}
    };
  });
  return select;
}
