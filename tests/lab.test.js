import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {agent,model} from '../lab/runner.js';
import {Trial} from '../src/trials.js';
import {Field,heart,circuit,Match} from '../src/control.js';
import {Righting} from '../src/right.js';
import {Rethink} from '../src/rethink.js';
const data=name=>JSON.parse(fs.readFileSync('records/'+name+'.json'));
const report=data('validation');
after(()=>model.delete());
test('the evidence is for the shipped model, policies, solver and trial definitions',()=>{
  for(const [f,h] of Object.entries(report.assets)){
    assert.equal(createHash('sha256').update(fs.readFileSync(f.replaceAll('\\','/'))).digest('hex'),h,f);
  }
  const summary=fs.readFileSync('records/learn/training.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(summary.at(-1).decisions,14745600);
  assert.equal(summary.at(-1).iteration,1800);
  assert.equal(summary.some((r,i)=>i&&r.decisions<=summary[i-1].decisions),false);
  const pushes=data('pushes');
  assert.equal(new Set(pushes.map(v=>[v.ns,v.dir,v.phase].join('/'))).size,768);
  assert.equal(pushes.filter(v=>v.fall>=0).length,192);
  assert.equal(pushes.filter(v=>v.stood).length,189);
  assert.deepEqual(data('paired').reduce(([a,b],v)=>[a+Number(v.policy.ok),b+Number(v.planner.ok)],[0,0]),[7,128]);
  const rows=data('generalize');
  assert.equal(rows.length,256);
  assert.deepEqual(['stable','recovered','rescued'].map(s=>rows.filter(r=>r.status===s).length),[96,159,1]);
});
test('8-second prediction with no steering assistance and deterministic timeline seeks',()=>{
  const m=new Match({bot:agent});
  m.seek(400);
  for(const [i,n] of m.iters.entries()){
    const b=m.bots[i],goal=report.walk[n][0];
    assert.ok(Math.abs(b.x-goal.x)<1e-8&&Math.abs(b.y-goal.y)<1e-8);
  }
  m.start(1);m.seek(300);
  assert.equal(m.bots[1].fallTick,109);assert.ok(!m.bots[2].fallen);
  m.seek(30);assert.ok(!m.bots[1].fallen);m.seek(109);assert.ok(m.bots[1].fallen);
  for(const b of m.bots)b.dispose();
});
test('impulse is integrated over five policy ticks only',()=>{
  const b=agent(1800);b.push(3,4,20);
  for(let i=0;i<7;i++){
    b.step([1,0,0]);
    assert.deepEqual(Array.from(b.d.xfrc_applied.slice(6,8)),i<5?[120,160]:[0,0]);
  }
  b.dispose();
});
test('new search keeps failed state intact and never resets the live physics clock',()=>{
  const b=agent(1800),p=new Righting(b),t=new Trial(b,p),extra=new Rethink(b);
  for(const [ns,phase] of [[32,.75],[36,.625],[36,.875]]){
    t.start(ns,2,phase);
    while(!t.end&&t.age<600)t.step();
    assert.ok(t.end&&t.fell&&!t.recovered&&p.status==='failed');assert.equal(p.tested,63);
    const time=b.d.time,q=b.d.qpos.slice(),v=b.d.qvel.slice();
    extra.begin();while(extra.status==='search')extra.step();
    assert.equal(time,b.d.time);assert.deepEqual(q,b.d.qpos);assert.deepEqual(v,b.d.qvel);
    while(!extra.done){
      const old=b.d.time,x=b.x,y=b.y,z=b.z;
      extra.step();
      assert.ok(Math.abs(b.d.time-old-.02)<1e-10);
      assert.ok(Math.hypot(x-b.x,y-b.y,z-b.z)<.15);
    }
    assert.equal(extra.status,'success');assert.equal(extra.follow,60);assert.ok(b.up>.9);
  }
  extra.dispose();p.dispose();b.dispose();
});
test('both reference routes finish and return to within 19 cm of origin',()=>{
  const f=new Field(agent(1800));
  for(const route of [circuit,heart()]){
    f.reset();f.go(route,'路线');
    for(let j=0;j<1500&&f.left.length;j++)f.step();
    assert.equal(f.passed,route.length);assert.ok(!f.stopped);
    assert.ok(Math.hypot(f.b.x,f.b.y)<.19);
    if(route!==circuit)assert.ok(f.b.travel>17&&f.b.travel<19);
  }
  f.plan.dispose();f.b.dispose();
});
