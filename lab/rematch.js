import {agent,model} from './runner.js';
import {Trial} from '../src/trials.js';
import {Righting} from '../src/right.js';
import {Rethink} from '../src/rethink.js';
import fs from 'node:fs';
const failed=JSON.parse(fs.readFileSync('records/pushes.json')).filter(x=>x.fall>=0&&!x.stood);
const b=agent(1800),plan=new Righting(b),t=new Trial(b,plan),re=new Rethink(b);
const rows=[];
for(const f of failed){
  t.start(f.ns,f.dir,f.phase);while(!t.end)t.step();
  const q=Array.from(b.d.qpos),v=Array.from(b.d.qvel),z=b.z,up=b.up;
  re.begin();
  while(!re.done){
    if(re.status==='search'&&(v.some((x,i)=>x!==b.d.qvel[i])||q.some((x,i)=>x!==b.d.qpos[i])))throw Error('state changed');
    re.step();
  }
  const r={ns:f.ns,phase:f.phase,up,z,status:re.status,tested:re.tested,score:re.best.score,ticks:re.age,finishZ:b.z};
  console.log(r);rows.push(r);
}
fs.writeFileSync('records/rematch.json',JSON.stringify(rows,null,2));
re.dispose();plan.dispose();b.dispose();model.delete();
