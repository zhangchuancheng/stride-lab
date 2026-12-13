import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {agent,file,model,M} from './runner.js';
import {Righting} from '../src/right.js';
import {COMMANDS,IMPULSES,Trial} from '../src/trials.js';
import {walkTrial} from '../src/trials.js';
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const save=(f,obj)=>fs.writeFileSync('records/'+f+'.json',JSON.stringify(obj,null,2));
const report={version:M.mj_version(),assets:{},walk:{},push:[],drops:{},modes:COMMANDS};
for(const f of ['src/bud.xml','src/physics.js','src/right.js','src/trials.js','records/side.json','records/back.json',...[0,100,400,1800].map(i=>file(i))])report.assets[f]=hash(f);
for(const iter of [0,100,400,1800]){
  const b=agent(iter);
  report.walk[iter]=COMMANDS.map(cmd=>walkTrial(b,cmd));b.dispose();
  console.log('walk',iter,report.walk[iter][0]);
}
const b=agent(1800),planner=new Righting(b),trial=new Trial(b,planner),all=[];
for(const ns of IMPULSES){
  const bucket=[];
  for(let dir=0;dir<4;dir++)for(let phase=0;phase<16;phase++){
    trial.start(ns,dir,phase/16);
    while(!trial.end&&trial.age<640)trial.step();
    if(!trial.end||!Number.isFinite(trial.peak))throw Error('undecided');
    const v=trial.result();bucket.push(v);all.push(v);
  }
  const r={ns,n:bucket.length,stable:bucket.filter(x=>x.fall===-1).length,recovered:bucket.filter(x=>x.stood).length};
  report.push.push(r);
  console.log('push',r);
}
save('pushes',all);
const drops=[];
let seed=120425789;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(let test=0;test<128;test++){
  const yaw=2*Math.PI*rnd(),a=(70+220*rnd())*Math.PI/180,pitch=rnd()*.75-.375;
  b.reset(0,0,0,rnd());
  const [u,v,w]=[a/2,pitch/2,yaw/2],c=Math.cos,s=Math.sin;
  b.d.qpos.set([c(u)*c(v)*c(w)+s(u)*s(v)*s(w),s(u)*c(v)*c(w)-c(u)*s(v)*s(w),c(u)*s(v)*c(w)+s(u)*c(v)*s(w),c(u)*c(v)*s(w)-s(u)*s(v)*c(w)],3);
  b.d.qpos[2]=.57;
  for(let j=0;j<12;j++){b.d.qpos[7+j]+=(rnd()-.5)*.42;b.d.ctrl[j]=b.d.qpos[7+j];}
  for(let j=0;j<6;j++)b.d.qvel[j]=(rnd()-.5)*(j<3?1:4);
  for(let k=0;k<104;k++)M.mj_step(model,b.d);
  b.read();
  const initial=b.up;
  if(initial>.52)continue;
  planner.begin();
  while(!['success','failed'].includes(planner.status))planner.step();
  let success=planner.status==='success';
  if(success)for(let k=0;k<60;k++){b.step(COMMANDS[0]);if(b.fallen){success=false;break;}}
  drops.push({test,roll:a,pitch,yaw,initial,success,proposal:planner.action?.name,attempts:planner.attempt,tested:planner.tested});
}
save('drops',drops);
report.drops={tried:128,down:drops.length,recovered:drops.filter(x=>x.success).length};
console.log('drops',report.drops);
save('validation',report);
planner.dispose();b.dispose();model.delete();
