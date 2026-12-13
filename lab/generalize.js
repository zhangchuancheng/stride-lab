// Frozen-controller evaluation. Separate distribution; no updates, no picking phases.
import {agent,model} from './runner.js';
import {Righting} from '../src/right.js';
import {Rethink} from '../src/rethink.js';
import fs from 'node:fs';
let seed=78120325;
const uniform=(x,y)=>x+(y-x)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const b=agent(1800),p=new Righting(b),r=new Rethink(b),rows=[];
for(let i=0;i<256;i++){
  const mu=uniform(.34,1.06),phase=uniform(0,1),cmd=[uniform(.27,1.45),0,0],angle=uniform(-Math.PI,Math.PI),ns=uniform(18,50);
  for(let j=0;j<model.ngeom;j++)model.geom_friction[3*j]=mu;
  b.reset(0,0,0,phase);
  for(let k=0;k<200&&!b.fallen;k++){
    if(k===60)b.push(Math.cos(b.yaw+angle),Math.sin(b.yaw+angle),ns);
    b.step(cmd);
  }
  const fall=b.fallTick;
  let status='stable',extra=0;
  if(b.fallen){
    p.begin();
    while(!['failed','success'].includes(p.status))p.step();
    if(p.status==='success'){
      for(let j=0;j<60&&!b.fallen;j++)b.step([1,0,0]);
      status=b.fallen?'relapse':'recovered';
    }else{
      r.begin();while(!r.done)r.step();
      status=r.status==='success'?'rescued':'failed';extra=r.tested;
    }
  }
  rows.push({i,mu,phase,speed:cmd[0],angle,ns,fall,status,extra});
}
const tally=group=>group.reduce((t,v)=>{t[v.status]=(t[v.status]||0)+1;return t},{});
console.log('all',tally(rows));
for(const [a,z] of [[.34,.58],[.58,.82],[.82,1.06]])console.log(a,z,tally(rows.filter(v=>v.mu>=a&&v.mu<z)));
fs.writeFileSync('records/generalize.json',JSON.stringify(rows,null,2));
r.dispose();p.dispose();b.dispose();model.delete();
