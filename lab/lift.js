import {model,agent} from './runner.js';
const b=agent(1800);
for(const it of process.argv.slice(2)){
  const r=agent(+it,'rise');
  let score=0;
  for(const angle of [0,40,70,90,120,155,180,-70,-90,-130,-170]){
    b.reset();
    const a=angle*Math.PI/360;
    b.d.qpos[3]=Math.cos(a); b.d.qpos[4]=Math.sin(a);
    b.d.qpos[2]=.43;
    for(let j=0;j<100;j++)b.M.mj_step(model,b.d);
    b.read();
    let before=b.up,record=[];
    for(let k=0;k<200;k++){
      b.step([0,0,0],r.policy);
      if(k%40===0)record.push(b.up.toFixed(2));
      if(b.stable>=16)break;
    }
    if(b.stable>=16)score++;
    console.log(it,angle,before.toFixed(2),record.join(' '),'->',b.up.toFixed(2),b.z.toFixed(2),b.stable>=16?'up '+b.ticks:'failed');
  }
  console.log('recovered',score);
  r.dispose();
}
b.dispose();model.delete();
