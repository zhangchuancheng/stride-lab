import loadMujoco from '@mujoco/mujoco';
import xml from './bud.xml';
import {read64,Policy,Bot} from './physics.js';
export async function createEngine(){
  const pack=document.getElementById('assets');
  const assets=JSON.parse(pack.textContent);
  const M=await loadMujoco({wasmBinary:read64(assets.wasm),locateFile:path=>path});
  const model=M.MjModel.from_xml_string(xml);
  const policies=new Map();
  for(const [iter,weights] of Object.entries(assets.policies))policies.set(+iter,new Policy(read64(weights)));
  const latest=assets.latest;
  const report=assets.report;
  pack.remove();
  return {M,model,policies,latest,report,bot:(it=latest)=>new Bot(M,model,policies.get(it))};
}
