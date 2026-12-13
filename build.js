import {build} from 'esbuild';
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const b64=p=>fs.readFileSync(p).toString('base64');
const test=process.argv.includes('--proof');
const film=process.argv.includes('--film');
const latest=1800;
const wasm=b64('node_modules/@mujoco/mujoco/mujoco.wasm');
const policies={};
for(const i of [0,100,400,latest])policies[i]=b64('records/learn/policy-'+String(i).padStart(4,'0')+'.bin');
const bundle=await build({
  entryPoints:[film?'tests/film.js':test?'tests/proof.js':'src/main.js'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',
  minify:true,legalComments:'none',charset:'utf8',external:['module'],
  loader:{'.jpg':'dataurl','.xml':'text','.svg':'text'},
  define:{'process':'undefined'}
});
const licenses=['Three.js (MIT)','node_modules/three/LICENSE','MuJoCo WASM 3.8.0 (Apache 2.0), bundled and minified for this offline application.','src/mujoco-license.txt','src/mujoco-third-party.txt'].map(x=>x.includes('/')?read(x):x).join('\n');
const report=JSON.parse(read('records/validation.json'));
const paired=JSON.parse(read('records/paired.json'));
report.paired=['policy','planner'].map(k=>paired.filter(o=>o[k].ok).length);
report.failures=JSON.parse(read('records/pushes.json')).filter(o=>o.fall>=0&&!o.stood);
report.training=read('records/learn/training.jsonl').trim().split('\n').map(s=>JSON.parse(s)).map(r=>[r.iteration,+r.speed_error.toFixed(4),+r.reward.toFixed(4)]);
const data={wasm,policies,latest,report};
const script=bundle.outputFiles[0].text;
const shell=test||film?'<meta charset="utf-8"><style>body{margin:0}</style><canvas id="view"></canvas><!--SCRIPT-->':read('src/index.html').replace('/*STYLE*/',()=>read('src/style.css'));
const out=shell.replace('<!--SCRIPT-->',()=>'<script type="application/json" id="license">'+JSON.stringify(licenses).replaceAll('<','\\u003c')+'</script><script type="application/json" id="assets">'+JSON.stringify(data)+'</script><script type="module">'+script.replaceAll('</script','<\\/script')+'</script>');
const dest=film?'tests/film.html':test?'tests/proof.html':'小满学走路.html';
fs.writeFileSync(dest,out);
console.log(dest,fs.statSync(dest).size,'bytes');
if(!test&&!film){
  fs.mkdirSync('docs',{recursive:true});
  fs.copyFileSync(dest,'docs/index.html');
  console.log('GitHub Pages: docs/index.html');
}
