// Shared by the lab, validation suite and player. MuJoCo Z is up, X is forward.
export const DT=.02, INPUTS=50, OUTPUTS=12, DIMS=[50,128,96,64,12];
export const POSE=[0,.735,-1.46], SCALE=[.32,.52,.58], TAGS=['FL','FR','RL','RR'];
export const RIGHT=[.46,.89,.74];
export const clip=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export const read64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export class Policy {
  constructor(raw){
    const params=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    const layers=[];
    let offset=0;
    for(let i=1;i<DIMS.length;i++){
      const n=DIMS[i-1],m=DIMS[i];
      const w=params.subarray(offset,offset+n*m);offset+=n*m;
      const b=params.subarray(offset,offset+m);offset+=m;
      layers.push({w,b,n,m,out:new Float32Array(m)});
    }
    if(offset!==params.length||!params.every(Number.isFinite))throw Error('网络权重长度或数值异常');
    this.layers=layers;
  }
  forward(obs){
    let x=obs;
    for(let k=0;k<this.layers.length;k++){
      const {w,b,n,m,out}=this.layers[k];
      for(let i=0,a=0;i<m;i++){
        let s=b[i];
        for(let j=0;j<n;j++)s+=x[j]*w[a++];
        out[i]=(k===3||s>=0)?s:Math.expm1(s);
      }
      x=out;
    }
    return x;
  }
}
export function rotation(q,R=new Float64Array(9)){
  const w=q[3],x=q[4],y=q[5],z=q[6];
  R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-w*z);R[2]=2*(x*z+w*y);
  R[3]=2*(x*y+w*z);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-w*x);
  R[6]=2*(x*z-w*y);R[7]=2*(y*z+w*x);R[8]=1-2*(x*x+y*y);
  return R;
}
export function observe(q,v,cmd,phase,last,obs,R){
  rotation(q,R);
  for(let i=0;i<3;i++){
    obs[i]=R[i]*v[0]+R[i+3]*v[1]+R[i+6]*v[2];
    obs[3+i]=v[3+i]*.35;obs[6+i]=-R[6+i];obs[9+i]=cmd[i];
  }
  obs[12]=Math.sin(phase*2*Math.PI);obs[13]=Math.cos(phase*2*Math.PI);
  for(let j=0;j<12;j++){
    obs[j+14]=(q[7+j]-POSE[j%3])*1.7;
    obs[j+26]=v[6+j]*.06;obs[j+38]=last[j];
  }
  return obs;
}
export class Bot {
  constructor(M,model,policy){
    this.M=M;this.model=model;this.policy=policy;
    this.d=new M.MjData(model);
    this.obs=new Float32Array(50);this.rot=new Float64Array(9);
    this.last=new Float32Array(12);this.contact=new Uint8Array(4);
    this.impulse=[0,0];this.reset();
  }
  reset(x=0,y=0,yaw=0,phase=0){
    const {M,model,d}=this;
    M.mj_resetDataKeyframe(model,d,0);
    d.qpos[0]=x;d.qpos[1]=y;d.qpos[3]=Math.cos(yaw/2);d.qpos[6]=Math.sin(yaw/2);
    M.mj_forward(model,d);
    this.last.fill(0);this.phase=phase;this.ticks=0;this.fallen=false;
    this.fallTick=-1;this.pushLeft=0;this.travel=0;this.impulse.fill(0);this.stable=0;
    this.read();
  }
  read(){
    const q=this.d.qpos,v=this.d.qvel,R=rotation(q,this.rot);
    this.x=q[0];this.y=q[1];this.z=q[2];this.up=R[8];
    this.yaw=Math.atan2(R[3],R[0]);
    this.roll=Math.atan2(R[7],R[8]);
    this.pitch=Math.asin(clip(-R[6],-1,1));
    this.vx=v[0];this.vy=v[1];this.speed=Math.hypot(this.vx,this.vy);
    this.forward=v[0]*R[0]+v[1]*R[3]+v[2]*R[6];
    this.side=v[0]*R[1]+v[1]*R[4]+v[2]*R[7];
    const feet=this.d.site_xpos;
    for(let k=0;k<4;k++)this.contact[k]=feet[3*k+2]<=.035?1:0;
  }
  push(dx,dy,ns){
    const mag=Math.hypot(dx,dy);
    if(mag<1e-9||!Number.isFinite(ns))return;
    this.impulse=[dx*ns/mag,dy*ns/mag];this.pushLeft=5;
  }
  step(cmd,recovery=null){
    const {d,M,model,obs,rot,last}=this;
    observe(d.qpos,d.qvel,cmd,this.phase,last,obs,rot);
    if(recovery){
      obs[9]=(d.qpos[2]-.27)*5;obs.fill(0,10,14);
    }
    const out=(recovery||this.policy).forward(obs);
    const u=d.ctrl;
    for(let j=0;j<12;j++){
      last[j]=clip(out[j],-1.8,1.8);
      u[j]=POSE[j%3]+last[j]*(recovery?RIGHT:SCALE)[j%3];
    }
    const F=d.xfrc_applied;
    F[6]=this.pushLeft?this.impulse[0]*10:0;F[7]=this.pushLeft?this.impulse[1]*10:0;
    if(this.pushLeft>0)--this.pushLeft;
    for(let j=0;j<4;j++)M.mj_step(model,d);
    this.phase=(this.phase+DT*(2.15+.28*Math.abs(cmd[0])))%1;
    this.ticks++;
    const oldX=this.x,oldY=this.y;
    this.read();
    this.travel+=Math.hypot(this.x-oldX,this.y-oldY);
    if(recovery){
      let delta=0;
      const q=d.qpos,v=d.qvel;
      for(let i=0;i<12;i++)delta+=(q[7+i]-POSE[i%3])**2;
      const ok=this.up>.94&&this.z>.269&&this.z<.40&&
        v[0]**2+v[1]**2+v[2]**2<.38&&v[3]**2+v[4]**2+v[5]**2<2.5&&delta<3.2;
      this.stable=ok?this.stable+1:0;
    }else this.stable=0;
    if(!this.fallen&&(this.z<.162||this.up<.52||this.z>.68||!Number.isFinite(this.z))){
      this.fallen=true;this.fallTick=this.ticks;
    }
  }
  dispose(){this.d.delete()}
}
