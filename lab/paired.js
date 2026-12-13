// Replay the exact seeded drops and use the same pass rule for both controllers.
import fs from 'node:fs';
import {agent,model,M} from './runner.js';
import {Righting,standing} from '../src/right.js';
import assert from 'node:assert/strict';
const saved=JSON.parse(fs.readFileSync('records/drops.json'));
const b=agent(1800),net=agent(1500,'rise'),p=new Righting(b);
const paired=[];
let seed=120425789;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(let i=0;i<128;i++){
  const yaw=2*Math.PI*rnd(),a=(70+220*rnd())*Math.PI/180,pitch=rnd()*.75-.375;
  b.reset(0,0,0,rnd());
  const [u,v,w]=[a/2,pitch/2,yaw/2],c=Math.cos,s=Math.sin;
  b.d.qpos.set([c(u)*c(v)*c(w)+s(u)*s(v)*s(w),s(u)*c(v)*c(w)-c(u)*s(v)*s(w),c(u)*s(v)*c(w)+s(u)*c(v)*s(w),c(u)*c(v)*s(w)-s(u)*s(v)*c(w)],3);
  b.d.qpos[2]=.57;
  for(let j=0;j<12;j++){b.d.qpos[7+j]+=(rnd()-.5)*.42;b.d.ctrl[j]=b.d.qpos[7+j];}
  for(let j=0;j<6;j++)b.d.qvel[j]=(rnd()-.5)*(j<3?1:4);
  for(let k=0;k<104;k++)M.mj_step(model,b.d);
  b.read();
  assert.equal(b.up,saved[i].initial);
  const pose=b.d.qpos.slice(),vel=b.d.qvel.slice(),warm=b.d.qacc_warmstart.slice(),phase=b.phase;
  function run(plan){
    b.reset(0,0,0,phase);
    b.d.qpos.set(pose);b.d.qvel.set(vel);b.d.qacc_warmstart.set(warm);b.read();
    if(plan)p.begin();
    let stable=0,ready=0,ok=false;
    for(let k=1;k<=360;k++){
      if(!plan)b.step([0,0,0],net.policy);
      else p.step();
      stable=standing(b)?stable+1:0;
      if(stable>=16&&(!plan||p.status==='success')){ready=k;break;}
      if(plan&&p.status==='failed')break;
    }
    if(ready){
      b.phase=phase;b.last.fill(0);b.fallen=false;b.fallTick=-1;
      for(let k=0;k<60&&!b.fallen;k++)b.step([1,0,0]);
      ok=!b.fallen;
    }
    return {ready,ok};
  }
  const policy=run(false),planner=run(true);
  assert.equal(planner.ok,saved[i].success);
  paired.push({i,policy,planner});
}
fs.writeFileSync('records/paired.json',JSON.stringify(paired,null,2));
for(const method of ['policy','planner'])console.log(method,'ready',paired.filter(x=>x[method].ready).length,'continue',paired.filter(x=>x[method].ok).length,'/',paired.length);
p.dispose();b.dispose();net.dispose();model.delete();
