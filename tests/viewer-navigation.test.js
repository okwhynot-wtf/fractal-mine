import test from 'node:test';
import assert from 'node:assert/strict';
import {ViewNavigation} from '../src/view-navigation.js';
import {ViewerFullscreen} from '../src/viewer-fullscreen.js';

function windowMock(){
  const events=new Map(),entries=[{hash:'#catalogue',state:null}];let index=0;
  const win={scrollY:0,location:{hash:'#catalogue'},document:{activeElement:null},addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name),scrollTo:({top})=>{win.scrollY=top;}};
  win.history={scrollRestoration:'auto',get state(){return entries[index].state;},replaceState(state,_,hash){entries[index]={state,hash:hash??win.location.hash};win.location.hash=entries[index].hash;},pushState(state,_,hash){entries.splice(++index);entries.push({state,hash});win.location.hash=hash;},back(){index--;win.location.hash=entries[index].hash;events.get('hashchange')?.();},forward(){index++;win.location.hash=entries[index].hash;events.get('hashchange')?.();}};
  return {win,entries};
}

test('opening a find preserves the list position and returning through browser Back restores it',()=>{
  const {win,entries}=windowMock(),shown=[],nav=new ViewNavigation({views:['catalogue','explore','collection'],initialView:'catalogue',window:win,show:view=>shown.push(view)});
  nav.start();win.scrollY=1876;nav.go('explore',{top:true});assert.equal(win.scrollY,0);assert.equal(entries[0].state.scroll,1876);
  win.history.back();assert.equal(nav.current,'catalogue');assert.equal(win.scrollY,1876);assert.equal(entries[0].state.view,'catalogue');
  win.history.forward();assert.equal(nav.current,'explore');assert.equal(win.scrollY,0);
  win.scrollY=90;nav.go('catalogue');assert.equal(win.scrollY,1876);nav.go('catalogue');assert.equal(win.scrollY,1876);
  assert.deepEqual(shown,['explore','catalogue','explore','catalogue','catalogue']);nav.dispose();assert.equal(win.history.scrollRestoration,'auto');
});

test('saved-list positions are independent and startup does not add phantom history entries',()=>{
  const {win,entries}=windowMock(),nav=new ViewNavigation({views:['catalogue','explore','collection'],initialView:'catalogue',window:win,show(){}});
  nav.go('explore');nav.go('catalogue');nav.start();assert.equal(entries.length,1);
  win.scrollY=1500;nav.go('collection');win.scrollY=700;nav.go('explore',{top:true});nav.go('collection');assert.equal(win.scrollY,700);nav.go('catalogue');assert.equal(win.scrollY,1500);
});

function fullscreenMock({denied=false}={}){
  const events=new Map(),classes=new Set(),attributes={};let resizes=0,focusCount=0;
  const doc={body:{style:{overflow:'auto'}},fullscreenElement:null,addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name),async exitFullscreen(){this.fullscreenElement=null;events.get('fullscreenchange')?.();}};
  const element={classList:{toggle(name,on){on?classes.add(name):classes.delete(name);}},async requestFullscreen(){if(denied)throw new Error('Embedded browser denied fullscreen');doc.fullscreenElement=element;events.get('fullscreenchange')?.();}};
  const button={addEventListener(){},removeEventListener(){},setAttribute:(key,value)=>{attributes[key]=value;},focus(){focusCount++;}};
  const full=new ViewerFullscreen(element,button,{document:doc,onResize(){resizes++;}});
  return {doc,element,button,full,classes,attributes,events,get resizes(){return resizes;},get focusCount(){return focusCount;}};
}

test('native fullscreen and browser Escape restore the canvas layout, button and page scrolling',async()=>{
  const m=fullscreenMock();await m.full.enter();assert.equal(m.doc.fullscreenElement,m.element);assert.ok(m.classes.has('viewer-expanded'));assert.equal(m.attributes['aria-pressed'],'true');assert.equal(m.doc.body.style.overflow,'hidden');
  await m.doc.exitFullscreen();assert.equal(m.full.active,false);assert.ok(!m.classes.has('viewer-expanded'));assert.equal(m.attributes['aria-pressed'],'false');assert.equal(m.doc.body.style.overflow,'auto');assert.ok(m.resizes>=3);assert.equal(m.focusCount,1);
});

test('denied native fullscreen still expands within the browser and exits cleanly with Escape',async()=>{
  const m=fullscreenMock({denied:true});await m.full.enter();assert.equal(m.doc.fullscreenElement,null);assert.ok(m.classes.has('viewer-expanded'));assert.equal(m.full.active,true);
  let prevented=false;m.events.get('keydown')({key:'Escape',preventDefault(){prevented=true;}});
  assert.ok(prevented);assert.equal(m.full.active,false);assert.equal(m.doc.body.style.overflow,'auto');assert.equal(m.attributes['aria-label'],'Open fullscreen viewer');
});
