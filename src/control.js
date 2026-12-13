import {clip,POSE} from './physics.js';
import {shove,COMMANDS} from './trials.js';
import {Righting} from './right.js';

export const deltaAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const circuit=[[4,0],[7,1.9],[10,1],[11,-1.5],[7,-3.4],[3,-2.4],[0,0]];
// The guide supplies destinations only. The line drawn by Trail is the measured path.
export function heart(cx=0,cy=0){
  const route=[];
  let x=cx,y=cy;
  for(let i=1;i<=720;i++){
    const t=i*Math.PI/360;
    const u=cx+2.88*Math.sin(t)**3,v=cy+.18*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)-5);
    if(Math.hypot(u-x,v-y)>.48||i===360||i===720){route.push([u,v]);x=u;y=v;}
  }
  return route;
}
export class Field{
  constructor(bot){
    this.b=bot;this.plan=new Righting(bot);
    this.keys=new Set();this.reset();
  }
  reset(){
    const b=this.b;b.reset();this.plan.clear();
    // Let gravity settle the passive standing posture under the position servos.
    for(let j=0;j<164;j++)b.M.mj_step(b.model,b.d);
    b.read();this.keys.clear();this.left=[];this.rest=0;this.event='';this.hold=0;
    this.state='准备就绪';this.pushDelay=0;this.recovering=false;this.manual=false;this.passed=0;this.notice=0;
    this.stopped=false;this.edge=false;this.path='';this.elapsed=0;
  }
  notify(msg,n=90){this.event=msg;this.notice=n;}
  cancel(){this.left=[];this.path=''}
  go(route,kind){
    this.left=route.map(x=>[...x]);this.path=kind;this.passed=0;this.notice=0;this.keys.clear();
    this.edge=false;this.elapsed=0;
  }
  push(force){
    if(this.stopped||this.pushDelay||this.recovering||this.edge)return false;
    shove(this.b,force);this.pushDelay=45;
    this.notify('向左推了 '+force+' N·s',42);
    return true;
  }
  command(){
    const b=this.b,k=this.keys;
    const axis=(x,y)=>Number(k.has(x))-Number(k.has(y));
    const x=clip(axis('KeyW','KeyS')+axis('ArrowUp','ArrowDown'),-1,1);
    const w=clip(axis('KeyA','KeyD')+axis('ArrowLeft','ArrowRight'),-1,1);
    const y=axis('KeyQ','KeyE');
    const quick=k.has('ShiftLeft')||k.has('ShiftRight');
    this.manual=!!(x||w||y);
    if(this.manual){
      this.cancel();
      return [x*(x<0?.73:quick?1.56:w||y?.79:1.05),y*.58,w*(x?1.12:1.45)];
    }
    while(this.left.length){
      const [tx,ty]=this.left[0],dx=tx-b.x,dy=ty-b.y;
      const len=Math.hypot(dx,dy),last=this.left.length===1;
      if(len<(last?.18:.32)){
        this.left.shift();this.passed++;
        if(last){
          this.notify(this.path==='巡游'?'巡游完成 · '+(this.elapsed*.02).toFixed(1)+' 秒':this.path==='路线'||this.path==='爱心'?'路线完成':'到达目标');
          this.path='';break;
        }
        continue;
      }
      const err=deltaAngle(Math.atan2(dy,dx)-b.yaw);
      const omega=clip(3.3*err-.024,-1.5,1.5);
      const speed=Math.min(last?1.85*len:1.22,1.28)*clip(1.12-Math.abs(err)*.95,0,1);
      return [speed,0,omega];
    }
    return [0,0,0];
  }
  step(){
    if(this.stopped)return;
    const {b,plan:p}=this;
    if(this.notice>0)this.notice--;
    if(this.pushDelay>0)this.pushDelay--;
    if(this.left.length)this.elapsed++;
    if(this.recovering){
      p.step();
      this.state=p.status==='settling'?'失衡 · 缓冲中':'正在起身';
      if(p.status==='success'){
        this.recovering=false;this.rest=0;
        this.notify(p.tested?'站稳了 · 预演了 '+p.tested+' 种动作':'重新站稳了');
        this.state='恢复平衡';
      }else if(p.status==='failed'){
        this.stopped=true;this.state='起身失败';this.cancel();
        this.notify('这次没站起来 · 按 R 或右上角复位',Infinity);
      }
      return;
    }
    const cmd=this.command();
    const moving=cmd.some(Boolean)||this.pushDelay>0;
    this.rest=moving?0:this.rest+1;
    if(!moving&&b.ticks===0)return;
    if(this.rest>54&&b.up>.96&&b.speed<.32){
      const {d,M,model}=b;
      const x=b.x,y=b.y;
      for(let j=0;j<12;j++)d.ctrl[j]=POSE[j%3];
      d.xfrc_applied.fill(0);
      for(let j=0;j<4;j++)M.mj_step(model,d);
      b.read();b.last.fill(0);b.ticks++;b.travel+=Math.hypot(b.x-x,b.y-y);
      this.state='原地待命';
    }else{
      b.step(cmd);
      this.state=this.pushDelay?'正在平衡':this.path==='路线'?'循线行走':this.path==='巡游'?'自主巡游':this.path?'走向目标':this.manual?'手动控制':'正在停步';
      if(b.fallen){
        this.recovering=true;p.begin();this.state='失去平衡';this.notice=0;
      }
    }
    if(!this.edge&&(b.x< -5.7||b.x>17.7||Math.abs(b.y)>6.5)){
      this.go([[6,0]],'回场');this.edge=true;this.notify('接近边缘 · 自动回场');
    }
    if(this.edge&&b.x> -5&&b.x<17&&Math.abs(b.y)<5.8){
      this.edge=false;this.cancel();
    }
  }
}
export class Match{
  constructor(engine){
    this.iters=[0,100,1800];this.bots=this.iters.map(i=>engine.bot(i));
    this.start(0);
  }
  start(order=this.order){
    this.bots.forEach(b=>b.reset());this.angles=[0,0,0];this.age=0;this.order=order;this.end=false;
  }
  step(){
    if(this.end)return;
    this.bots.forEach((b,i)=>{
      if(b.fallen)return;
      const old=b.yaw;
      b.step(COMMANDS[this.order]);this.angles[i]+=deltaAngle(b.yaw-old);
    });
    this.age++;this.end=this.age===400;
  }
  seek(age){
    if(age<this.age)this.start();
    while(this.age<age&&!this.end)this.step();
  }
}
