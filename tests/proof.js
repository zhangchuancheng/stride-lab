import {createEngine} from '../src/engine.js';
import {View} from '../src/scene.js';
const canvas=document.querySelector('canvas');
canvas.style='width:100vw;height:100vh;display:block';
const eng=await createEngine(),bot=eng.bot(),view=new View(canvas);
for(let j=0;j<55;j++)bot.step([0,0,0]);
window.show=(az=-.98,el=.195,dist=1.7,z=.278)=>{
  view.shot(bot.x,bot.y,z,az,el,dist);view.render([bot],1);
  return [bot.z,view.renderer.info.render.calls,view.renderer.info.render.triangles];
};
show();window.ready=true;
