/** Keep a list's DOM, filters and scroll position intact while visiting the viewer. */
export class ViewNavigation {
  constructor({views,initialView,show,beforeChange=()=>true,window:win=window}){
    this.win=win;this.views=views;this.current=initialView;this.show=show;this.beforeChange=beforeChange;this.started=false;this.positions=new Map();this.focus=new Map();
    this.previousRestoration=win.history.scrollRestoration;win.history.scrollRestoration='manual';
    this.onHistory=()=>{const view=win.location.hash.slice(1);if(views.includes(view))this.go(view,{history:'none',scroll:win.history.state?.view===view?win.history.state.scroll:undefined});};
    win.addEventListener('hashchange',this.onHistory);
  }
  start(){this.started=true;this.stamp();if(!this.win.location.hash)this.win.history.replaceState(this.win.history.state,'',`#${this.current}`);}
  stamp(){this.win.history.replaceState({...this.win.history.state,view:this.current,scroll:this.win.scrollY},'');}
  go(view,{history='push',top=false,scroll,hash}={}){
    if(!this.views.includes(view)||this.beforeChange(view)===false)return false;
    const changed=view!==this.current;
    if(changed){
      this.positions.set(this.current,this.win.scrollY);this.focus.set(this.current,this.win.document.activeElement);
      // A history traversal has already selected the destination entry: never overwrite it.
      if(history!=='none')this.stamp();
    }
    const position=top?0:scroll??(changed?this.positions.get(view)??0:this.win.scrollY);
    this.current=view;this.show(view);
    if(history!=='none'){
      const method=this.started&&changed&&history==='push'?'pushState':'replaceState';
      this.win.history[method]({view,scroll:position},'',hash??`#${view}`);
    }
    this.win.scrollTo({top:position,behavior:'instant'});
    if(changed&&!top){const focus=this.focus.get(view);if(focus?.isConnected)focus.focus({preventScroll:true});}
    return true;
  }
  dispose(){this.win.removeEventListener('hashchange',this.onHistory);this.win.history.scrollRestoration=this.previousRestoration;}
}
