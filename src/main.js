import {createEngine} from './engine.js';
import {View} from './scene.js';
import {Field,Match,circuit,deltaAngle,heart} from './control.js';
import {DT,clip} from './physics.js';
import {Righting} from './right.js';
import {Rethink} from './rethink.js';
import {Trial,IMPULSES,tilt} from './trials.js';
import {Marks,Trail,split} from './overlay.js';
import {$,icon,setText,select,Sensors} from './hud.js';
import {openBook} from './notes.js';

async function start(){
  const canvas=$('#view'),eng=await createEngine();
  const view=new View(canvas),marks=new Marks(view),sensor=new Sensors(),trail=new Trail(view);
  let board=null;
  const field=new Field(eng.bot()),match=new Match(eng);
  const testBot=eng.bot(),trial=new Trial(testBot,new Righting(testBot));
  const extras={field:new Rethink(field.b),stress:new Rethink(testBot)};
  const extra=()=>extras[mode];
  const inExtra=()=>!!extra()&&extra().status!=='off';
  const lost=()=>mode==='field'?field.stopped:mode==='stress'&&active&&trial.end&&trial.fell&&!trial.recovered;
  const over=()=>inExtra()?extra().done:running().end||running().stopped;
  const modes=['field','match','stress'],rates=[1,.5,.25,2];
  const keys=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
  const panes=[...$('#lanes').children];
  const orbit={az:-.89,el:.173,zoom:1,mode:0};
  let mode='field',rate=0,paused=false,pen=false,sketch=[],gesture,active=false,dir=0;
  let last=0,sim=0,clock=0,cx=0,cy=0,cz=.265,flash='',until=0,loadFrame=0,rects;
  const running=()=>mode==='field'?field:mode==='stress'?trial:match;
  const bot=()=>mode==='field'?field.b:testBot;
  const say=(msg,ms=1600)=>{flash=msg;until=performance.now()+ms};
  const opt=(e,v)=>{if(e.disabled!==v)e.disabled=v};
  const hide=(e,value)=>{if(e.hidden!==value)e.hidden=value};
  function setPen(on){
    pen=on;sketch=[];gesture=null;
    canvas.classList.toggle('pen',pen);$('#sketch').classList.toggle('active',pen);
    setText('#sketch span',pen?'取消绘制':'画条路线');
  }
  function look(){
    board=null;
    orbit.mode=0;orbit.zoom=1;
    orbit.az=mode==='stress'?-1.12:mode==='match'?-1.14:-.89;
    orbit.el=mode==='stress'?.315:mode==='match'?.28:.173;
  }
  function showAngle(){
    if(pen)return;
    board=null;
    orbit.mode=(orbit.mode+1)%3;orbit.zoom=1;
    if(!orbit.mode)look();
    else if(orbit.mode===1){orbit.az=Math.PI+bot().yaw;orbit.el=.4;}
    else{orbit.az=-Math.PI/2;orbit.el=1.27;}
    say(['斜侧视角','跟随视角','俯视视角'][orbit.mode],900);
  }
  function replay(){
    setPen(false);paused=false;sim=0;until=0;sensor.traces=[];
    board=null;trail.clear();
    extra()?.stop();
    cx=cy=0;cz=.265;
    if(mode==='field')field.reset();
    if(mode==='match'){
      match.start();select('#orders',match.order);
      setText('#aim',['向前 1 m/s','向左 0.55 m/s','左转 1.1 rad/s','后退 0.6 m/s'][match.order]);
    }
    if(mode==='stress'){
      trial.start(IMPULSES[+$('#force').value],dir,+$('#phase').value/16);
      active=true;
    }
  }
  function resize(){
    view.resize();rects=panes.map(e=>e.getBoundingClientRect());
  }
  function switchTo(index){
    mode=modes[index];document.body.dataset.mode=mode;
    modes.forEach(id=>$('#'+id).hidden=id!==mode);
    $('#lanes').hidden=mode!=='match';$('#data').hidden=mode==='match';
    $('#impactStats').hidden=mode!=='stress';$('#camera').hidden=mode==='match';
    $('#signals').hidden=true;$('#detail').setAttribute('aria-expanded','false');
    select('nav',index);select('#dirs',dir);
    field.keys.clear();rate=0;look();replay();resize();
    if(mode==='stress')active=false;
  }
  function pause(){
    if(pen)setPen(false);
    else if(mode==='stress'&&!active)replay();
    else if(over())replay();
    else paused=!paused;
  }
  function params(){
    setText('#ns',IMPULSES[+$('#force').value]+' N·s');setText('#phi',$('#phase').value+'/16');
    select('#dirs',dir);
    if(mode==='stress'){replay();active=false;}
  }
  function step(){
    if(inExtra()){
      const r=extra();
      if(!r.done){
        if(r.status!=='search')sensor.update(bot());
        r.step();
        if(r.status==='success'){
          sensor.note(525,640,.15);sensor.note(786,920,.16,.04,.115);
          if(mode==='field'){
            field.stopped=false;field.recovering=false;field.rest=0;field.plan.clear();
            field.notify('找到新动作，重新站稳了');field.keys.clear();r.stop();
          }
        }
      }
      return;
    }
    if(mode==='match'){match.step();return;}
    if(mode==='stress'&&(!active||trial.end))return;
    if(mode==='stress'&&trial.age===60&&trial.ns>0)sensor.note(170,40,.24,.16);
    running().step();sensor.update(bot());
    if(mode==='field'&&['爱心','路线'].includes(field.path))trail.trace(field.b);
    const p=mode==='stress'?trial.planner:field.plan;
    if(p.status==='success'&&p!==step.previous){
      sensor.note(525,640,.15);sensor.note(786,920,.16,.04,.115);step.previous=p;
    }else if(p.status!=='success')step.previous=null;
  }
  function displayMatch(){
    const j=match.order;
    if(+$('#seek').value!==match.age)$('#seek').value=match.age;
    setText('#timer',(match.age*DT).toFixed(2)+' / 8 s');
    match.bots.forEach((b,i)=>{
      const o=panes[i].querySelector('output');
      const dist=j===1?b.y:j===3?-b.x:b.x;
      const text=b.fallen?(b.fallTick*DT).toFixed(2)+' 秒跌倒':j===2?'转过 '+(match.angles[i]*180/Math.PI).toFixed(0)+'°':['前进 ','左移 ','','后退 '][j]+dist.toFixed(2)+' m';
      if(o.textContent!==text)o.textContent=text;
    });
  }
  function displayTest(){
    const p=trial.planner,t=trial.age;
    let msg=!active?'等待开始':t<=60?'准备受力':t<=65&&trial.ns?'施加推力':'保持平衡';
    if(trial.stage==='recover')msg=p.status==='settling'?'倒地缓冲':'第 '+p.attempt+' 次起身';
    if(trial.stage==='confirm')msg='起身后继续走';
    if(trial.end)msg=!trial.fell?'全程站稳':trial.recovered?'起身成功':'起身失败';
    setText('#state',msg);
    $('#detail').classList.toggle('busy',trial.fell&&!trial.recovered);
    setText('#infoA',trial.fell?'预演 '+p.tested+' 种动作':'峰值 '+trial.peak.toFixed(1)+'°');
    setText('#infoB',trial.recovered?'用时 '+trial.recoveryTime.toFixed(2)+' s':(t*.02).toFixed(2)+' s');
    setText('#test span',active?'重新测试':'开始测试');icon($('#test i'),active?'reset':'play');
    return !active?'':trial.end?trial.recovered?'重新站稳，并继续走了 1.2 秒':trial.fell?'没能恢复 · 试试换一个起步相位':'4 秒测试完成 · 没摔倒':t<=60?'距离推力 '+((60-t)*DT).toFixed(2)+' 秒':t<83?(trial.ns?trial.ns+' N·s　'+['向左','向右','向前','向后'][dir]:'零冲量对照'):p.status==='rising'?p.action.name+'　× '+p.action.power.toFixed(2):'';
  }
  function displayField(){
    const p=field.plan;
    const following=!!field.left.length,block=field.recovering||field.stopped||field.edge;
    setText('#roam span',pen?'画颗爱心':following?'停止行走':'自主巡游');
    $('#roam').classList.toggle('stop',following&&!pen);icon($('#roam i'),pen?'heart':following?'stop':'foot');
    opt($('#roam'),block);opt($('#sketch'),block);
    for(const id of ['#nudge','#knock'])opt($(id),block||field.pushDelay>0||pen);
    setText('#state',pen?'绘制路线':field.path==='爱心'?'留下足迹':field.state);
    $('#detail').classList.toggle('busy',field.recovering||field.pushDelay>0);
    return pen?'按住画一条路，或点「画颗爱心」':field.notice?field.event:field.recovering&&p.action?'预演 '+p.tested+' 种动作 · '+p.action.name:field.path==='巡游'?'巡游路点　'+(field.passed+1)+' / '+circuit.length:board?'橙色线是小满实际走过的路':'';
  }
  function display(){
    let notice='';
    const stopped=paused||over()||pen||(mode==='stress'&&!active);
    hide($('#retry'),!lost()||inExtra());
    icon($('#pause i'),stopped?'play':'pause');
    $('#pause').classList.toggle('active',paused);$('#pause').ariaLabel=stopped?'继续':'暂停';
    setText('#rate',rates[rate]+'×');
    if(mode==='match')displayMatch();
    else{
      const b=bot();
      setText('#speed',(b.speed<.01?0:b.speed).toFixed(2));setText('#tilt',tilt(b).toFixed(1));setText('#travel',b.travel.toFixed(2));
      notice=mode==='field'?displayField():displayTest();
      if(lost()&&!inExtra())notice='常规动作没能起身 · 试试现场搜索';
      if(inExtra()){
        const r=extra();
        const messages={
          search:['寻找新动作','保留当前姿势 · 正在试第 '+(r.tested+1)+' 套组合'],
          execute:['尝试新动作','第一步 · 改变支撑姿势'],
          second:['尝试新动作','第二步 · '+(r.best?.second.name??'')+'起身'],
          confirm:['恢复步行','继续走 1.2 秒，确认能保持平衡'],
          success:['重新站稳','新动作成功 · 继续走完了 1.2 秒'],
          failed:['仍未站稳','换个起步相位再试']
        };
        const [status,msg]=messages[r.status];
        setText('#state',status);notice=msg;
        $('#detail').classList.toggle('busy',r.status!=='success');
        setText('#infoA','新组合 '+r.tested+' 套');setText('#infoB','执行 '+(r.age*.02).toFixed(2)+' s');
      }
      sensor.draw(b);
    }
    if(paused&&!pen)notice='已暂停　·　点 ▶ 继续';
    if(performance.now()<until)notice=flash;
    hide($('#toast'),!notice);setText('#toast',notice);
  }
  function render(dt){
    if(mode==='match'){
      marks.root.visible=false;
      split(view,match.bots,clock,rects,orbit.az,orbit.el,orbit.zoom);return;
    }
    const b=bot(),aspect=view.camera.aspect;
    const smooth=1-Math.exp(-dt*12),impact=mode==='stress';
    cx+=(b.x-cx)*smooth;cy+=(b.y-cy)*smooth;cz+=(clip(b.z*.65+.03,.16,.29)-cz)*smooth;
    if(orbit.mode===1)orbit.az+=deltaAngle(b.yaw+Math.PI-orbit.az)*dt*5;
    if(pen)view.shot(clip(b.x+2,-2,14),clip(b.y,-2,2),0,-Math.PI/2,1.565,Math.max(10,6/aspect));
    else if(board)view.shot(board[0],board[1],0,-Math.PI/2,1.565,Math.max(12.4,9.75/aspect));
    else{
      const far=impact?2.43:1.93;
      const scale=Math.max(1,1.25/aspect);
      const d=scale*orbit.zoom*([far,2.45,5.8][orbit.mode]);
      view.shot(cx,cy,cz,orbit.az,orbit.el,d);
    }
    const plan=pen?sketch:impact||field.path==='爱心'?[]:field.left;
    const pushed=impact?trial.ns&&trial.age>60&&trial.age<76:field.pushDelay>29;
    marks.update(b,plan,clock,pushed);
    view.render([b],clock,pen||board?3.6:2.15);
  }
  function tick(ms){
    const dt=last?clip((ms-last)/1000,0,.12):.016;last=ms;
    if(!$('#sheet').open&&!document.hidden){
      if(!paused&&!pen){
        const elapsed=dt*rates[rate];clock+=elapsed;sim+=elapsed;
        while(sim>=DT){step();sim-=DT;}
      }
      render(dt);display();
      if(++loadFrame===2){$('#loading').hidden=true;window.ready=true;}
    }
    requestAnimationFrame(tick);
  }
  const clicks=(id,fn)=>[...$(id).children].forEach((btn,i)=>btn.onclick=()=>fn(i));
  clicks('nav',switchTo);
  clicks('#orders',i=>{match.order=i;replay()});
  clicks('#dirs',i=>{dir=i;params()});
  $('#test').onclick=replay;
  $('#retry').onclick=()=>{
    if(!lost()||inExtra())return;
    paused=false;until=0;extra().begin();
  };
  $('#failcase').onclick=()=>{
    const f=eng.report.failures[0];
    $('#force').value=IMPULSES.indexOf(f.ns);$('#phase').value=f.phase*16;dir=f.dir;params();replay();
  };
  $('#force').oninput=$('#phase').oninput=params;
  $('#seek').oninput=e=>{paused=true;match.seek(+e.target.value);};
  $('#rematch').onclick=replay;
  $('#roam').onclick=()=>{
    if(pen){
      const b=field.b,x=clip(b.x,-2,14),y=clip(b.y,-1,3.5);
      board=[x,y-1.23];trail.clear();trail.trace(b);
      field.go(heart(x,y),'爱心');setPen(false);paused=false;return;
    }
    board=null;
    setPen(false);paused=false;
    if(field.left.length)field.cancel();else field.go(circuit,'巡游');
  };
  $('#sketch').onclick=()=>{setPen(!pen);paused=false;until=0};
  function push(n){paused=false;board=null;if(field.push(n))sensor.note(165,37,.21,.12)}
  $('#nudge').onclick=()=>push(12);$('#knock').onclick=()=>push(28);
  $('#pause').onclick=pause;$('#rate').onclick=()=>{
    rate=(rate+1)%rates.length;setText('#rate',rates[rate]+'×');
  };
  $('#camera').onclick=showAngle;
  $('#reset').onclick=()=>{look();replay();if(mode==='stress')active=false};
  $('#notebook').onclick=()=>openBook(eng.report);
  $('#help').onclick=()=>openBook(eng.report,true);
  $('#close').onclick=()=>$('#sheet').close();
  $('#sheet').onclick=e=>{
    const r=$('#sheet').getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#sheet').close();
  };
  $('#expand').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{say('请用浏览器全屏功能');}
  };
  if(!document.fullscreenEnabled)$('#expand').hidden=true;
  window.addEventListener('resize',resize);
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('blur',()=>field.keys.clear());
  document.addEventListener('keydown',e=>{
    if($('#sheet').open||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.target.tagName==='INPUT'&&e.code.startsWith('Arrow'))return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)pause();return;}
    if(e.code==='KeyR'&&!e.repeat)$('#reset').click();
    if(e.code==='KeyC'&&mode!=='match'&&!e.repeat)showAngle();
    if(e.code==='Escape'&&pen)setPen(false);
    if(mode==='field'&&keys.includes(e.code)&&!field.edge&&!field.stopped){
      e.preventDefault();if(pen)setPen(false);paused=false;board=null;field.keys.add(e.code);
    }
  });
  document.addEventListener('keyup',e=>field.keys.delete(e.code));
  function point(e,extra=false){
    const p=marks.hit(e,true),q=sketch.at(-1);
    if(p&&sketch.length<96&&(!q||Math.hypot(p[0]-q[0],p[1]-q[1])>(extra?.1:.45)))sketch.push(p);
  }
  canvas.onpointerdown=e=>{
    if(gesture||e.button!==0)return;
    gesture={x:e.clientX,y:e.clientY,az:orbit.az,el:orbit.el,id:e.pointerId,drag:false};
    canvas.setPointerCapture(e.pointerId);
    if(pen)point(e);
  };
  canvas.onpointermove=e=>{
    if(!gesture||e.pointerId!==gesture.id)return;
    if(pen){point(e);return;}
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(Math.hypot(dx,dy)>5)gesture.drag=true;
    if(!gesture.drag)return;
    board=null;orbit.mode=0;orbit.az=gesture.az-.007*dx;
    orbit.el=clip(gesture.el+.005*dy,.04,1.49);
  };
  canvas.onpointercancel=()=>{gesture=null;sketch=[]};
  canvas.onpointerup=e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    const {drag}=gesture;gesture=null;
    if(mode!=='field'||field.stopped||field.recovering||field.edge)return;
    if(pen){
      point(e,true);if(sketch.length){board=null;trail.clear();trail.trace(field.b);field.go(sketch,'路线')}setPen(false);paused=false;
    }else if(!drag){
      const p=marks.hit(e);
      if(p){field.go([p],'目标');paused=false;board=null;}
      else say('请点训练场内的地面');
    }
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();if(!pen){board=null;orbit.zoom=clip(orbit.zoom*Math.exp(.001*e.deltaY),.61,3.6);}
  },{passive:false});
  switchTo(0);
  requestAnimationFrame(tick);
}
start().catch(e=>{
  console.error(e);$('#loading span').hidden=true;setText('#loading b','暂时无法启动仿真');
  setText('#loading small','请用开启硬件加速的新版 Edge 或 Chrome 打开。'+String(e.message).slice(0,120));
});
