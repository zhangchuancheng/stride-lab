import {clip,DT} from './physics.js';
export const COMMANDS=[[1,0,0],[0,.55,0],[0,0,1.1],[-.6,0,0]];
export const IMPULSES=[0,8,12,14,16,18,20,22,24,28,32,36];
export const DIRS=['左侧','右侧','前方','后方'];
export const tilt=b=>Math.acos(clip(b.up,-1,1))*180/Math.PI;
export function shove(b,ns,dir=0){
  const a=b.yaw+[Math.PI/2,-Math.PI/2,0,Math.PI][dir];
  b.push(Math.cos(a),Math.sin(a),ns);
}
export function walkTrial(b,cmd){
  b.reset();
  let vx=0,vy=0,w=0,high=0,frames=0;
  for(let j=0;j<400;j++){
    b.step(cmd);
    high=Math.max(high,tilt(b));
    if(j>=50){vx+=b.forward;vy+=b.side;w+=b.d.qvel[5];frames++;}
    if(b.fallen)break;
  }
  return {x:b.x,y:b.y,forward:vx/Math.max(frames,1),side:vy/Math.max(frames,1),yaw:w/Math.max(frames,1),peak:high,fall:b.fallTick};
}
export class Trial{
  constructor(bot,planner){
    this.bot=bot;this.planner=planner;
  }
  start(ns=20,dir=0,phase=0){
    this.ns=ns;this.dir=dir;this.phase=phase;
    this.bot.reset(0,0,0,phase);
    this.planner.clear();
    this.age=0;this.stage='walk';this.fell=false;this.peak=0;this.low=1;this.recovered=false;
    this.end=false;this.recoveryTime=0;this.follow=0;
  }
  step(){
    if(this.end)return;
    const b=this.bot,p=this.planner;
    if(this.stage==='walk'){
      if(this.age===60)shove(b,this.ns,this.dir);
      b.step(COMMANDS[0]);
      this.peak=Math.max(this.peak,tilt(b));this.low=Math.min(this.low,b.z);
      if(b.fallen){
        this.stage='recover';this.fell=true;this.when=b.ticks;p.begin();
      }else if(this.age>=199)this.end=true;
    }else if(this.stage==='recover'){
      p.step();
      if(p.status==='success'){
        this.stage='confirm';this.recoveryTime=(b.ticks-this.when)*DT;
      }else if(p.status==='failed'){this.end=true;}
    }else{
      b.step(COMMANDS[0]);this.follow++;
      if(b.fallen||this.follow>=60){
        this.recovered=!b.fallen;this.end=true;
      }
    }
    this.age++;
  }
  result(){
    const p=this.planner;
    return {ns:this.ns,dir:this.dir,phase:this.phase,peak:this.peak,minZ:this.low,
      fall:this.fell?this.when:-1,stood:this.recovered,seconds:this.recoveryTime,attempts:p.attempt,tested:p.tested};
  }
}
