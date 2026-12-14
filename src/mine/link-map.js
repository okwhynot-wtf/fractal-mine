// One node per marked frame. Edges denote transverse disk piercings with
// disjoint boundaries. Order simple cycles along their path to avoid crossings.
export const ringColours=['#f0bf75','#7ee3ce','#809dfa','#ce9be5','#ee9a8c','#b6d587','#91cbeb',
  '#f7a5ca','#b5b4ff','#fdd78e','#a6eac9','#ed8656','#7ad0f5','#ffab9c','#c2e794','#e2c5ed'];

export function linkMap(size,pairs,visible=()=>true){
  const neighbours=Array.from({length:size},()=>[]);
  for(const [a,b] of pairs){neighbours[a].push(b);neighbours[b].push(a);}
  const order=[];
  function visit(i){
    if(order.includes(i))return;
    order.push(i);
    for(const j of neighbours[i])visit(j);
  }
  for(const row of neighbours)if(row.length===1)visit(neighbours.indexOf(row));
  neighbours.forEach((_,i)=>visit(i));
  const xy=neighbours.map((_,i)=>{
    const angle=Math.PI*2*order.indexOf(i)/size-Math.PI/2;
    return [(50+40*Math.cos(angle)).toFixed(2),(50+40*Math.sin(angle)).toFixed(2)];
  });
  const lines=pairs.map(([a,b])=>`<path d="M${xy[a]} L${xy[b]}" stroke="${visible(a)&&visible(b)?'#d7dbb4':'#42534e'}" stroke-width="2.4"/>`).join('');
  const nodes=xy.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${size>9?5:7}" fill="${visible(i)?ringColours[i]:'#43564e'}"/>`).join('');
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${lines}${nodes}</svg>`;
}
