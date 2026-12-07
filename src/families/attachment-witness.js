/** Independent single-vertex attachment witness for retained polygonal grammars.
 * It inspects actual coefficients and graph indices, never a family label.
 */
import {validateConfig} from '../engine/generate.js';
import {applyAffine,norm,sub} from '../engine/math.js';
export function verifyPolyhedralAttachments(config,{tolerance=1e-9,maxSegments=512,maxRules=160}={}){
  const result={valid:false,seedConnected:false,allChildrenAttached:false,attachmentSites:0,maxResidual:0,tolerance,status:'not verified',errors:[],scope:'Finite endpoint identities and connected retained seed graphs, checked in floating arithmetic. This does not classify embedding, linking, voids or infinite-set homology.'};
  try{
    if(!Number.isFinite(tolerance)||tolerance<=0||tolerance>1e-5)throw new Error('Invalid attachment tolerance');
    if(!Number.isInteger(maxSegments)||maxSegments<1||maxSegments>4096||!Number.isInteger(maxRules)||maxRules<1||maxRules>1000)throw new Error('Invalid attachment work budget');
    const errors=validateConfig(config);if(errors.length)throw new Error(errors.join('; '));
    if(config.constructionMode!=='condensation')throw new Error('This attachment witness requires retained seeds');
    if(!config.rules.length||config.rules.length>maxRules)throw new Error('Attachment rule budget exceeded or empty');
    const components=new Map(config.components.map(c=>[c.id,c])),sites=[];
    for(const component of components.values()){
      const seed=component.seed;if(seed.type!=='graph'||seed.matrix||seed.translation)throw new Error('Witness requires explicit graph vertices');
      const n=seed.vertices?.length;if(!n||n>maxSegments+1||!seed.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw new Error('Invalid graph vertices or vertex budget exceeded');
      const adjacency=Array.from({length:n},()=>[]);let edges=0;
      for(const path of seed.edges??[]){if(!Array.isArray(path)||path.length<2||path.some(v=>!Number.isInteger(v)||v<0||v>=n))throw new Error('Invalid graph edges');for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(a===b)continue;adjacency[a].push(b);adjacency[b].push(a);edges++;}}
      if(!edges||edges>maxSegments)throw new Error('Seed segment budget exceeded or empty');
      const seen=new Set([0]),todo=[0];while(todo.length)for(const v of adjacency[todo.pop()])if(!seen.has(v)){seen.add(v);todo.push(v);}if(seen.size!==n)throw new Error(`Seed ${component.id} is disconnected`);
    }
    result.seedConnected=true;
    for(const rule of config.rules){
      const parent=components.get(rule.from),child=components.get(rule.to),a=rule.attachment;
      if(!a||!Number.isInteger(a.childVertex)||!Number.isInteger(a.parentVertex)||!child.seed.vertices[a.childVertex]||!parent.seed.vertices[a.parentVertex])throw new Error(`Rule ${rule.id} lacks valid attachment indices`);
      const point=parent.seed.vertices[a.parentVertex],residual=norm(sub(applyAffine(rule,child.seed.vertices[a.childVertex]),point));if(!Number.isFinite(residual)||residual>tolerance)throw new Error(`Rule ${rule.id} misses its attachment vertex`);result.maxResidual=Math.max(result.maxResidual,residual);if(!sites.some(s=>s.type===rule.from&&norm(sub(s.point,point))<=tolerance))sites.push({type:rule.from,point});
    }
    result.attachmentSites=sites.length;result.allChildrenAttached=true;result.valid=true;result.status='numerically verified retained-seed child attachments';
  }catch(error){result.errors.push(error.message);}
  return result;
}
