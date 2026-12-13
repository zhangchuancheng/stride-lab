import {M,model,agent} from './runner.js';
import {Righting} from '../src/right.js';
const b=agent(1800),solver=new Righting(b);
for(const angle of [40,70,90,120,155,180,-70,-90,-130,-170]){
  b.reset();
  const a=angle*Math.PI/360;
  b.d.qpos[3]=Math.cos(a);b.d.qpos[4]=Math.sin(a);
  b.d.qpos[2]=.43;
  for(let j=0;j<100;j++)M.mj_step(model,b.d);
  b.read();const first=b.up;
  const t=performance.now();solver.begin();
  while(!['success','failed'].includes(solver.status))solver.step();
  console.log(angle,first.toFixed(2),'->',solver.status,solver.action?.name,solver.attempt,b.ticks,solver.tested,Math.round(performance.now()-t)+'ms');
}
solver.dispose();b.dispose();model.delete();
