/** Invalidate inherited source claims after changing the explicit recipe. */
export function invalidateSourceClaims(config){
  if(config.provenance&&typeof config.provenance==='object'&&!Array.isArray(config.provenance)){
    delete config.provenance.idealFormulaProperties;
    config.provenance.formulaMatched=false;
    config.provenance.kind='Unassessed variation of ancestral source maps';
    const caveat='The explicit recipe has changed. Source formulas and parameters record ancestry only; source contact, separation, dimension and symmetry conclusions are not transferred.';
    const prior=Array.isArray(config.provenance.caveats)?config.provenance.caveats.filter(value=>typeof value==='string'):[];
    config.provenance.caveats=[...new Set([...prior,caveat])];
  }
  if(config.novelty)config.novelty={classification:'Unassessed variation',confidence:'unassessed',historicalNovelty:false};
  config.reference=false;config.verifiedReference=false;
  return config;
}
