import {agent,model} from './runner.js';
const frames=400;
for(const it of process.argv.slice(2)){
  const b=agent(+it);
  for(let cmd of [[0,0,0],[1,0,0],[1.45,0,0],[-.6,0,0],[0,0,1.1],[0,.55,0]]){
    b.reset();let v=0,yaw=0,side=0,z=0,contacts=0,drift=0,lean=1;
    for(let k=0;k<frames;k++){
      b.step(cmd);
      if(k<50)continue;
      v+=b.forward;side+=b.side;yaw+=b.d.qvel[5];z+=b.z;
      contacts+=b.contact.reduce((s,x)=>s+x,0);
      drift+=b.speed;lean=Math.min(lean,b.up);
    }
    console.log(it,cmd.join(' '),'v/side/yaw/z/feet/abs',...[v,side,yaw,z,contacts,drift].map(x=>(x/(frames-50)).toFixed(3)),'x/y',b.x.toFixed(1),b.y.toFixed(1),'lean',lean.toFixed(2),'fall',b.fallTick);
  }
  b.dispose();
}
model.delete();
