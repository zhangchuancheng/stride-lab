import {POSE,clip} from './physics.js';
export const $=s=>document.querySelector(s);
const shapes={
  heart:'M12 21 3 12C-2 5 7 0 12 7C17 0 26 5 21 12Z',
  paw:'M7 16c-2 3 0 6 3 5l2-1 2 1c3 1 5-2 3-5l-3-4q-2-2-4 0Z M3 8a1.7 2.4 -25 1 1-.1 0M8.4 3a1.6 2.5 -10 1 1-.1 0M15.9 3a1.6 2.5 10 1 1-.1 0M21 8a1.7 2.4 25 1 1-.1 0',
  split:'M10 4H4q-1 0-1 1v14q0 1 1 1h6ZM14 4h6q1 0 1 1v14q0 1-1 1h-6Z',
  wind:'M2 8h9a3 3 0 1 0-3-3M3 12h16a3 3 0 1 0-3-3M5 16h10a3 3 0 1 1-3 3',
  sound:'M11 4L6 8H3v8h3l5 4zM15 8q4 4 0 8m3.5-11q6.3 7 0 14',
  mute:'M11 4L6 8H3v8h3l5 4zM16 10l5 5m0-5-5 5',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  graph:'M2 12h4l3-8 5 16 3-8h5',
  pause:'M7 5h2v14H7zM15 5h2v14h-2z',
  camera:'M3 7h4l2-3h6l2 3h4q1 0 1 1v11H2V8q0-1 1-1z M16 12.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  reset:'M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7',
  foot:'M7 19A2 2 0 1 1 3 19A2 2 0 1 1 7 19ZM7 19h9a3.5 3.5 0 1 0 0-7H8a3.5 3.5 0 1 1 0-7h6m2 0 4 0-3-3m3 3-3 3',
  pen:'M4 16l12-12q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4M13 21h8',
  hand:'M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-13 3l-3-6q-1-3 2-2l2 2',
  help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.1',
  stop:'M5 5h14v14H5z',x:'M5 5l14 14M19 5 5 19',play:'M6 4l14 8-14 8z'
};
export function icon(e,k){
  if(e.dataset.drawn===k)return;
  e.dataset.drawn=k;
  e.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="'+(['pause','stop','play'].includes(k)?'currentColor':'none')+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[k]+'"/></svg>';
}
document.querySelectorAll('i[data-i]').forEach(e=>icon(e,e.dataset.i));
export function setText(selector,value){
  const e=$(selector);
  if(e.textContent!==value)e.textContent=value;
}
export function select(selector,i){
  [...$(selector).children].forEach((b,j)=>{
    b.classList.toggle('active',j===i);b.setAttribute('aria-pressed',String(j===i));
  });
}
export class Sensors{
  constructor(){
    this.traces=[];this.sound=null;this.enabled=false;this.last=0;
    $('#sound').onclick=()=>{
      if(!this.sound)this.sound=new AudioContext();
      this.sound.resume();this.enabled=!this.enabled;
      icon($('#sound i'),this.enabled?'sound':'mute');
      $('#sound').title=$('#sound').ariaLabel=this.enabled?'关闭声音':'开启声音';
      this.note(580,860,.11,.06);this.note(880,1000,.2,.04,.1);
    };
    $('#detail').onclick=()=>{
      $('#signals').hidden=!$('#signals').hidden;
      $('#detail').setAttribute('aria-expanded',String(!$('#signals').hidden));
    };
  }
  note(f,g,d,v=.04,delay=0){
    if(!this.enabled)return;
    const ctx=this.sound,t=ctx.currentTime+delay;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(f,t);
    osc.frequency.exponentialRampToValueAtTime(g,t+d);
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(v,t+.006);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
    osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+d+.01);
  }
  update(b){
    const bits=b.contact.reduce((acc,v,i)=>acc+(v<<i),0);
    const prev=this.traces.at(-1)??15;
    if(this.enabled&&(bits&~prev)&&this.sound.currentTime>this.last+.06){
      this.last=this.sound.currentTime;
      this.note(160+(bits%3)*20,48,.085,Math.min(.095,.014+.05*b.speed));
      this.note(960,530,.03,.015);
    }
    this.traces.push(bits);if(this.traces.length>100)this.traces.shift();
  }
  draw(b){
    if($('#signals').hidden)return;
    const ctx=$('#feet').getContext('2d'),s=$('#servo').getContext('2d');
    ctx.clearRect(0,0,488,152);s.clearRect(0,0,488,116);
    ctx.font=s.font='23px "Microsoft YaHei UI"';s.textAlign='center';
    ['左前','右前','左后','右后'].forEach((name,i)=>{
      ctx.fillStyle=s.fillStyle='#415e69';ctx.fillText(name,0,30+i*37);
      s.fillText(name,i*122+61,110);
      ctx.fillStyle='#e5edec';ctx.fillRect(66,i*37+7,414,23);
      ctx.fillStyle=[0,3].includes(i)?'#008c84':'#ef7434';
      this.traces.forEach((bits,k)=>{
        if(bits&(1<<i))ctx.fillRect(66+(100-this.traces.length+k)*4.14,7+i*37,4.5,23);
      });
      for(let j=0;j<3;j++){
        const x=122*i+11+j*35;
        s.fillStyle='#e7edee';s.fillRect(x,0,28,76);
        s.fillStyle='#99b4b8';s.fillRect(x,37,28,2);
        const h=clip((b.d.qpos[7+3*i+j]-POSE[j])*34,-38,38);
        s.fillStyle=h>0?'#008c84':'#ef7434';s.fillRect(x,38,28,-h);
      }
    });
  }
}
