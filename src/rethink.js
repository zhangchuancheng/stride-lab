// At a terminal failure, freeze the physical state and search for a new maneuver.
// The default library couples front to back. Here each fore/hind pair is independent.
// We only write servo targets to the live body after scoring the candidate rollouts.
import {clip,POSE} from './physics.js';
import {Righting} from './right.js';
import back from '../records/back.json' with {type:'json'};
import side from '../records/side.json' with {type:'json'};
const scales=[.62,1.1,.95],lo=[-.79,-1.24,-2.64],hi=[.79,2.36,-.27];
const SIZE=16,HORIZON=66;
function command(d,keys,t){
  const index=Math.floor(t/10);
  for(let i=0;i<12;i++){
    const k=i%3;
    const sign=k===0&&(i%6)>2?-1:1;
    const a=index<4?keys[index*6+(i>=6?3:0)+k]:0;
    d.ctrl[i]=clip(POSE[k]+a*sign*scales[k],lo[k],hi[k]);
  }
}
function advance(b,d,keys,t){
  command(d,keys,t);
  for(let i=0;i<4;i++)b.M.mj_step(b.model,d);
}
export class Rethink{
  constructor(bot){
    this.b=bot;this.copy=new bot.M.MjData(bot.model);
    this.simulator=new Righting({M:bot.M,model:bot.model,d:this.copy});
    this.finish=new Righting(bot);
    this.stop();
  }
  stop(){this.status='off';this.tested=0;this.age=0;this.done=false}
  begin(seed=91271){
    this.stop();this.finish.clear();this.status='search';this.seed=seed;this.iteration=0;
    this.pool=[];this.best=null;this.stable=0;this.follow=0;
    this.avg=new Float64Array(24);this.dev=new Float64Array(24).fill(1.22);
  }
  sample(){
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  evaluate(keys,second){
    const b=this.b,d=this.copy;
    b.M.mj_resetDataKeyframe(b.model,d,0);
    d.qpos.set(b.d.qpos);d.qvel.set(b.d.qvel);d.qacc_warmstart.set(b.d.qacc_warmstart);
    let load=0;
    for(let j=0;j<HORIZON;j++){
      advance(b,d,keys,j);
      const v=d.qvel;
      for(let i=6;i<18;i++)load+=v[i]*v[i];
    }
    // Evaluate the WHOLE plan, even when the first movement makes the pose worse.
    return this.simulator.predict(second)-load*1e-6;
  }
  propose(){
    // Retain moves that break a static equilibrium even before they stand up.
    const local=this.best&&this.best.score>.25&&this.tested%4!==0;
    const spread=[.05,.13,.34][this.tested%3];
    const keys=this.avg.map((mu,i)=>{
      const noise=Math.sqrt(-2*Math.log(1-this.sample()))*Math.cos(2*Math.PI*this.sample());
      return clip(local?this.best.keys[i]+spread*noise:mu+this.dev[i]*noise,-2.2,2.2);
    });
    const useBack=this.tested%4!==3;
    const second={name:useBack?'翻背':'侧滚',keys:useBack?back:side,power:this.iteration%2?.92:1,mirror:!!(this.tested%2)};
    const score=this.evaluate(keys,second);this.tested++;
    const x={keys,score,second};this.pool.push(x);
    if(!this.best||score>this.best.score)this.best=x;
    if(this.pool.length>=SIZE){
      this.pool.sort((a,b)=>b.score-a.score);
      for(let i=0;i<24;i++){
        const v=this.pool.slice(0,5).map(p=>p.keys[i]);
        const mean=v.reduce((a,b)=>a+b)/5;
        const sigma=Math.sqrt(v.reduce((s,a)=>s+(a-mean)**2,0)/5);
        this.avg[i]=.82*mean+.18*this.avg[i];
        this.dev[i]=.27*this.dev[i]+.73*Math.max(.1,sigma);
      }
      this.pool=[];this.iteration++;
      if(this.best.score>1.81||this.iteration===6)this.status='execute';
    }
  }
  step(){
    if(this.status==='search'){this.propose();return}
    if(this.done||this.status==='off')return;
    const b=this.b;
    if(this.status==='execute'){
      const x=b.x,y=b.y;
      advance(b,b.d,this.best.keys,this.age);
      b.ticks++;b.read();this.age++;b.travel+=Math.hypot(x-b.x,y-b.y);
      if(this.age===HORIZON){
        this.finish.status='rising';this.finish.attempt=3;this.finish.action=this.best.second;
        this.status='second';
      }
    }else if(this.status==='second'){
      this.finish.step();this.age++;
      if(this.finish.status==='success')this.status='confirm';
      else if(this.finish.status==='failed'){this.status='failed';this.done=true;}
    }else{
      b.step([1,0,0]);this.follow++;
      if(b.fallen||this.follow===60){
        this.status=b.fallen?'failed':'success';this.done=true;
      }
    }
  }
  dispose(){this.copy.delete();this.simulator.dispose();this.finish.dispose()}
}
