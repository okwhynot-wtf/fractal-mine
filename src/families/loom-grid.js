import {layouts,patterns} from './hopf-loom.js';

// This order fixes the trial numbers in the public catalogue. Never sort the
// source list to change browsing order. Retain the grid version for old links.
export const gridRolls=[0,10,15,22.5,30,45,60,70];
export function* gridParameters(){
  for(const {id:layout} of layouts){
    for(const {value:pattern} of patterns)for(const roll of gridRolls){
      for(let extension=0;extension<=16;extension+=2)yield {layout,pattern,roll,extension,alternate:'none'};
      for(const {id:alternate} of layouts)if(layout!==alternate)
        for(const extension of [0,8])yield {layout,alternate,pattern,roll,extension,returnRoll:45-roll};
    }
  }
}
