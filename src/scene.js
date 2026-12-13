import * as T from 'three';
import {Pup} from './robot.js';
import {makeIsland} from './island.js';
export class View {
  constructor(canvas){
    this.canvas=canvas;
    const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    this.renderer=renderer;
    this.camera=new T.PerspectiveCamera(39,1,.025,260);
    this.scene=new T.Scene();
    this.island=makeIsland(this.scene);
    this.pups=[new Pup(this.scene)];
    this.focus=new T.Vector3();
    this.resize();
  }
  resize(){
    const W=this.canvas.clientWidth,H=this.canvas.clientHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65,2450/W));
    this.renderer.setSize(W,H,false);this.camera.aspect=W/H;this.camera.updateProjectionMatrix();
  }
  shot(x,y,z,az,elev,d){
    const cam=this.camera;
    this.focus.set(x,y,z);
    cam.position.set(x+Math.cos(az)*Math.cos(elev)*d,y+Math.sin(az)*Math.cos(elev)*d,z+Math.sin(elev)*d);
    cam.lookAt(this.focus);cam.updateMatrixWorld();
  }
  render(bots,t,radius=2){
    const {scene,camera,focus}=this;
    this.island.update(camera,t,focus.x,focus.y,radius);
    for(let i=0;i<this.pups.length;i++){
      const p=this.pups[i];p.root.visible=!!bots[i];
      if(bots[i])p.follow(bots[i],t);
    }
    this.renderer.render(scene,camera);
  }
}
