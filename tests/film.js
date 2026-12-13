import {createEngine} from '../src/engine.js';
import {View} from '../src/scene.js';
import {Field,Match,heart} from '../src/control.js';
import {Marks,split,Trail} from '../src/overlay.js';
import {Trial} from '../src/trials.js';
import {Righting} from '../src/right.js';
import {Rethink} from '../src/rethink.js';
import {clip,POSE} from '../src/physics.js';
const W=1600,H=900,base=document.querySelector('canvas');
base.style='width:'+W+'px;height:'+H+'px;display:block';
const eng=await createEngine(),view=new View(base),overlay=new Marks(view),trail=new Trail(view);
const paper=document.createElement('canvas');paper.width=W;paper.height=H;paper.id='film';
const g=paper.getContext('2d',{alpha:false});
const field=new Field(eng.bot()),match=new Match(eng);
const b=eng.bot(),planner=new Righting(b),trial=new Trial(b,planner),extra=new Rethink(b);
const cream='#fffef6',navy='#102e39',green='#00a497',orange='#ff6b27',mint='#85fff2';
const fonts='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
const latin='Bahnschrift,"Segoe UI",sans-serif';
let scene=-1,prev=-1;
const ease=(v)=>{v=clip(v,0,1);return v*v*(3-2*v)};
const tween=(a,b,t)=>a+(b-a)*t;
function type(str,x,y,size,color=navy,weight=700,align='left',family=fonts){
  g.textAlign=align;g.fillStyle=color;g.font=weight+' '+size+'px '+family;g.textBaseline='alphabetic';g.fillText(str,x,y);
}
function rect(x,y,w,h,r,c){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
}
function wash(from,to,strong='#0a222cee',end='#0a222c00'){
  const grad=g.createLinearGradient(...from,...to);
  grad.addColorStop(0,strong);grad.addColorStop(.55,strong.slice(0,7)+'aa');grad.addColorStop(1,end);
  g.fillStyle=grad;g.fillRect(0,0,W,H);
}
function tag(str,x=76,y=69,color=cream){
  rect(x,y-16,28,5,2,orange);type(str,x+42,y-4,23,color,600,'left',latin);
}
function subtitle(title,line){
  wash([0,H],[0,610]);
  type(title,75,777,51,cream,800);
  type(line,78,837,28,'#dfedf1',500);
}
function hero(b,t,az,el,d,z,shift=0,showPush=false,r=2){
  view.shot(b.x+Math.sin(az)*shift,b.y-Math.cos(az)*shift,z,az,el,d);
  overlay.update(b,[],t,showPush);
  view.render([b],t,r);g.drawImage(base,0,0);
}
function enter(k){
  if(k===scene)return;
  scene=k;overlay.root.visible=false;trail.clear();extra.stop();
  if(k===0)field.reset();
  if(k===1)match.start(0);
  if(k===2)b.reset();
  if(k===3)trial.start(28,0,0);
  if(k===4)trial.start(32,2,.75);
  if(k===5){
    field.reset();field.go(heart(),'爱心');trail.trace(field.b);
  }
}
function intro(t){
  enter(0);
  const q=field.b,v=ease(t/3.8);
  while(q.ticks<Math.round(Math.max(0,t-1)*50))q.step([1,0,0]);
  hero(q,t,-.24-.91*v,.106+.095*v,1.26+.67*v,.301+.009*v,.302+.102*v);
  wash([0,0],[830,0],'#0b2630ed');
  const up=1-ease(t/.58);
  g.save();g.translate(0,up*26);g.globalAlpha=1-.42*up;
  tag('STRIDE LAB     /     XM-12',85,314);
  type('小满学走路',76,447,108,cream,900);
  type('一只虚拟机器狗的 1,800 轮训练',83,525,34,cream,500);
  rect(84,587,358,3,1,'#f9ffff69');
  type('12 个关节     /     11.14 千克',84,640,25,mint,600);
  g.restore();
}
function comparison(t){
  enter(1);match.seek(Math.round(Math.min(t,8)*50));
  const rects=[0,1,2].map(i=>({left:W*i/3,bottom:H,width:W/3,height:H}));
  split(view,match.bots,4+t,rects,-1.09,.23,1.035);
  g.drawImage(base,0,0);
  wash([0,0],[0,275],'#0a2330eb');
  wash([0,H],[0,655],'#0a2330f7');
  for(let i=1;i<=2;i++)rect(Math.floor(i*W/3)-2,0,4,H,0,'#fffffff0');
  tag('01    /    同一条指令',50,73);
  type('向前走 8 秒',W*.5,83,49,cream,800,'center');
  type('目标速度   1.00 m/s',W-52,73,26,cream,600,'right');
  for(let j=0;j<3;j++){
    const x=(j+.5)*W/3,pos=match.bots[j].x;
    const u=['初始权重','第 100 轮','第 1,800 轮'][j];
    rect(x-107,135,214,56,28,j===2?orange:navy);
    type(u,x,172,28,cream,700,'center');
    type(pos.toFixed(2)+' m',x,835,68,j===2?mint:cream,700,'center',latin);
  }
  rect(0,H-10,W*match.age/400,10,0,orange);
}
function trained(t){
  enter(2);while(b.ticks<Math.round(50*(t+.3)))b.step([1.3,0,0]);
  hero(b,t+15,-1.58+.42*ease(t/3),.12,1.48+.1*t,.27,.354);
  wash([0,0],[860,0]);
  tag('02    /    强化学习',80,228);
  type('14,745,600',72,366,103,cream,700,'left',latin);
  type('次决策，学会协调四条腿。',80,433,35,cream,700);
  type('12 个关节的实际角度变化',80,537,24,mint,500);
  for(let j=0;j<12;j++){
    const x=81+j*36+Math.floor(j/3)*8;
    rect(x,569,27,145,8,'#d4ebf333');
    const h=clip((b.d.qpos[j+7]-POSE[j%3])*78,-72,72);
    rect(x,h>0?641-h:641,27,Math.max(2,Math.abs(h)),3,h>=0?mint:orange);
  }
}
function pushed(t){
  enter(3);
  const time=t<=1.2?t:t<5.68?1.2+(t-1.2)*.5:3.44+t-5.68;
  while(!trial.end&&trial.age<Math.round(time*50))trial.step();
  const az=-.48-.72*ease(t/6.5);
  hero(b,16+time,az,.21+.29*ease((t-1)/2)-.24*ease((t-4)/2),2.18,.24,0,trial.age>60&&trial.age<79);
  wash([0,0],[0,155],'#102c39d9');
  tag('03    /    向左推   28 N·s');
  type(t>=1.2&&t<5.68?'0.5×   慢放':'1×   实时',1520,71,26,cream,600,'right');
  if(t<1.2)subtitle('如果突然推它一下呢？','保持每秒 1 米的前进指令');
  else if(t<3.45)subtitle('这一下，没站住。','向左施力 0.1 秒，身体开始翻滚');
  else if(trial.stage==='recover')subtitle('它在找支点。','先在物理副本里预演，再用自己的腿撑起来');
  else subtitle('2.00 秒，重新站稳。','从失衡开始计时，再交回步行网络');
}
function stuck(t){
  enter(4);
  const time=t<2?t:Math.min(8.44,2+3.2*(t-2));
  while(!trial.end&&trial.age<Math.round(time*50))trial.step();
  if(t>=5){
    if(extra.status==='off')extra.begin();
    while(extra.status==='search')extra.step();
    const elapsed=Math.max(0,t-5.6);
    const ticks=Math.round((elapsed<3.25?elapsed*.65:2.1125+(elapsed-3.25))*50);
    while(!extra.done&&extra.age+extra.follow<ticks)extra.step();
  }
  const az=-1.28+.88*ease((t-1.35)/3.55)-1.55*ease((t-5.7)/4);
  hero(b,24+t,az,.25,tween(2.42,2.15,ease((t-2)/3)),.27,0,trial.age>60&&trial.age<76);
  wash([0,0],[0,155],'#102c39d9');
  tag(t<5?'04    /    向前推   32 N·s':'05    /    从失败现场继续');
  if(t>=2&&t<4.02)type('3.2×   加速',1520,71,26,cream,600,'right');
  if(t>5.6&&t<8.85)type('0.65×   慢放',1520,71,26,cream,600,'right');
  if(t<2)subtitle('换个方向，再推重一点。','这次朝前，起步相位调到 12/16');
  else if(t<4)subtitle('三次起身机会。','先后试算了 '+planner.tested+' 套候选动作');
  else if(t<5.62)subtitle('卡住了。','常规动作库用尽，它坐在了地上');
  else if(t<7.45)subtitle('想站起来，先躺下。','保留坐姿，现场重新搜索了 '+extra.tested+' 套组合');
  else if(t<9.34)subtitle('再接一个翻身。','这次给整套动作的结果打分');
  else subtitle('站稳了。','从失衡到站起，身体始终由关节和物理引擎驱动');
}
function finale(t){
  enter(5);
  const q=field.b;
  while(q.ticks<Math.round(t*150)&&field.left.length){field.step();trail.trace(q);}
  const s=ease(t/1.8);
  const d=tween(9.4,10.95,s);
  view.shot(-1.7,-1.23,0,-Math.PI/2,1.554,d);
  view.render([q],35+t,4.8);g.drawImage(base,0,0);
  wash([0,0],[800,0]);
  tag('06    /    最后一圈',71,285);
  type('用走过的路，',66,393,66,cream,800);
  type('画一颗心。',66,486,66,cream,800);
  type(t<6.05?'3×   加速    /    机身实际轨迹':'38 个路点    /    走完了',73,572,26,mint,500);
  type(q.travel.toFixed(2)+' m',70,663,54,cream,600,'left',latin);
  if(t>6.24){
    g.globalAlpha=ease((t-6.24)/.45);type('送给你。',72,746,32,cream);g.globalAlpha=1;
  }
}
window.frame=(t,jpg=true)=>{
  if(t<prev)scene=-1;
  prev=t;
  if(t<4)intro(t);else if(t<13)comparison(t-4);else if(t<16)trained(t-13);
  else if(t<23)pushed(t-16);else if(t<34)stuck(t-23);else finale(t-34);
  if(t>41.43){g.globalAlpha=ease((t-41.43)/.55);g.fillStyle=navy;g.fillRect(0,0,W,H);g.globalAlpha=1;}
  if(t>=33.9&&t<34&&extra.status!=='success')throw Error('rescue did not finish');
  return paper.toDataURL(jpg?'image/jpeg':'image/png',.963).split(',')[1];
};
window.ready=true;
