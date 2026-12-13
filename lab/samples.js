import {agent,model} from './runner.js';
import {COMMANDS,shove} from '../src/trials.js';
const b=agent(1800);
for(let i=0;i<32;i++){
  b.reset(0,0,i*.16,(i%8)/8);
  for(let j=0;j<128;j++){
    const cmd=COMMANDS[(i+Math.floor(j/32))%4];
    if(j===45)shove(b,14,i%4);
    const d=b.d;
    const before=j%4===0?{q:Array.from(d.qpos),v:Array.from(d.qvel),warm:Array.from(d.qacc_warmstart),phase:b.phase,last:Array.from(b.last),cmd}:null;
    b.step(cmd);
    if(before)console.log(JSON.stringify({...before,obs:Array.from(b.obs),act:Array.from(b.last),force:Array.from(d.xfrc_applied),ctrl:Array.from(d.ctrl),qx:Array.from(d.qpos),vx:Array.from(d.qvel)}));
  }
}
b.dispose();model.delete();
