// Plan with short physics rollouts at the actual state of a fall. The two proposals
// are optimized by lab/search.cpp. Only motor targets, never poses, are applied.
import back from '../records/back.json' with {type:'json'};
import side from '../records/side.json' with {type:'json'};
import {clip,POSE} from './physics.js';
const gain=[.5,1,.76],lo=[-.79,-1.24,-2.64],hi=[.79,2.36,-.27];
const neutral={name:'收腿',keys:null,mirror:false,power:1};
function target(data,plan,frame){
  const ctrl=data.ctrl;
  const {keys,mirror,power}=plan;
  const i=Math.floor(frame/6);
  for(let j=0;j<12;j++){
    const axis=j%3,c=(j+(mirror?3:0))%6;
    const delta=i<7&&keys?keys[6*i+c]*power*(mirror&&axis===0?-1:1):0;
    ctrl[j]=clip(POSE[axis]+gain[axis]*delta,lo[axis],hi[axis]);
  }
}
function cost(d){
  const q=d.qpos,v=d.qvel;
  let spin=0;
  for(let i=0;i<6;i++)spin+=v[i]*v[i]*(i<3?1:.08);
  const up=1-2*(q[4]*q[4]+q[5]*q[5]);
  return up+Math.exp(-((q[2]-.34)**2)/.0081-.28*spin-4*(1-up))-.024*Math.min(spin,4);
}
export function standing(b){
  const v=b.d.qvel;
  return b.up>.94&&b.z>.26&&b.z<.419&&b.speed<.54&&
    Math.abs(v[2])<.44&&Math.hypot(v[3],v[4],v[5])<1.4;
}
export class Righting{
  constructor(b){
    this.bot=b;
    this.sandbox=new b.M.MjData(b.model);
    this.clear();
  }
  clear(){
    this.tick=0;this.attempt=0;this.action=null;this.steady=0;this.tested=0;this.status='ready';
  }
  dispose(){this.sandbox.delete()}
  begin(){
    this.clear();this.status='settling';
    this.bot.pushLeft=0;this.bot.d.xfrc_applied.fill(0);
  }
  predict(plan){
    const {d,M,model}=this.bot,trial=this.sandbox;
    M.mj_resetDataKeyframe(model,trial,0);
    trial.qpos.set(d.qpos);trial.qvel.set(d.qvel);trial.qacc_warmstart.set(d.qacc_warmstart);
    let score=0;
    for(let i=0;i<72;i++){
      target(trial,plan,i);
      for(let k=0;k<4;k++)M.mj_step(model,trial);
      if(i>=52)score+=cost(trial)/20;
    }
    return score;
  }
  choose(){
    // Test the passive, left/right and reduced/boosted versions, preferring a stable finish.
    const isBack=this.bot.up<-.65;
    const options=[neutral];
    for(const power of [1,.86,1.13,.68,1.29]){
      for(const keys of (isBack?[back,side]:[side,back]))for(const mirror of [false,true]){
        const name=(keys===back?'翻背':'侧滚')+(mirror?' · 镜像':'');
        options.push({keys,power,mirror,name});
      }
    }
    let best=-1e9,action;
    for(const p of options){
      const value=this.predict(p);this.tested++;
      if(value>best){best=value;action=p;}
      if(best>1.90&&this.tested>=5)break;
    }
    this.best=best;this.action=action;this.tick=0;this.attempt++;this.status='rising';
  }
  step(){
    const b=this.bot;
    if(this.status==='settling'&&this.tick>=40)this.choose();
    const {d,M,model}=b;
    const x=b.x,y=b.y;
    target(d,this.action||neutral,this.tick);
    for(let j=0;j<4;j++)M.mj_step(model,d);
    this.tick++;b.ticks++;b.read();b.travel+=Math.hypot(b.x-x,b.y-y);
    this.steady=standing(b)?this.steady+1:0;
    if(this.steady>=16&&(!this.action?.keys||this.tick>=60)){
      this.status='success';b.last.fill(0);b.fallen=false;b.fallTick=-1;
    }else if(this.tick>=82){
      if(this.attempt>=3)this.status='failed';
      else{this.status='settling';this.action=null;this.tick=16;this.steady=0;}
    }
    return this.status;
  }
}
