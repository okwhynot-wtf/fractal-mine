/** Native fullscreen when allowed; a viewport-filling fallback for embedded browsers. */
export class ViewerFullscreen {
  constructor(element,button,{onResize=()=>{},document:doc=document}={}){
    this.element=element;this.button=button;this.doc=doc;this.onResize=onResize;this.active=false;this.native=false;
    this.click=()=>this.toggle();
    this.change=()=>{if(doc.fullscreenElement===element){this.native=true;if(!this.active)this.exit();}else if(this.native){this.native=false;this.close();}};
    this.key=event=>{if(event.key==='Escape'&&this.active){event.preventDefault();this.exit();}};
    button.addEventListener('click',this.click);doc.addEventListener('fullscreenchange',this.change);doc.addEventListener('keydown',this.key);
    this.update();
  }
  update(){
    this.element.classList.toggle('viewer-expanded',this.active);
    this.button.textContent=this.active?'Exit fullscreen ↙':'Fullscreen ↗';
    this.button.setAttribute('aria-label',this.active?'Exit fullscreen viewer':'Open fullscreen viewer');
    this.button.setAttribute('aria-pressed',String(this.active));
    this.button.title=this.active?'Return to the page (Esc)':'Expand the viewer';
    this.onResize();
  }
  async enter(){
    if(this.active)return;this.active=true;this.oldOverflow=this.doc.body.style.overflow;this.doc.body.style.overflow='hidden';this.update();
    // Call directly from the click handler, before yielding the user activation.
    try{if(this.element.requestFullscreen){await this.element.requestFullscreen();this.native=this.doc.fullscreenElement===this.element;if(!this.active&&this.native)await this.exit();}}
    catch{/* Embedded browsers can deny the API. The expanded viewport remains usable. */}
    this.onResize();
  }
  close(){if(!this.active)return;this.active=false;this.doc.body.style.overflow=this.oldOverflow;this.update();this.button.focus({preventScroll:true});}
  async exit(){this.close();if(this.doc.fullscreenElement===this.element){try{await this.doc.exitFullscreen();}catch{/* Already exited by the browser. */}}this.native=false;this.onResize();}
  toggle(){return this.active?this.exit():this.enter();}
  dispose(){this.exit();this.button.removeEventListener('click',this.click);this.doc.removeEventListener('fullscreenchange',this.change);this.doc.removeEventListener('keydown',this.key);}
}
