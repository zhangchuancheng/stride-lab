import * as T from 'three';
import {TAU,group,rod,unlit} from './craft.js';
import {clip} from './physics.js';
export class Trail{
  constructor(view){
    this.root=group(view.scene);
    this.ink=new T.InstancedMesh(new T.PlaneGeometry(1,1),unlit(0xff5728),2400);
    this.ink.frustumCulled=false;this.root.add(this.ink);
    this.obj=new T.Object3D();this.clear();
  }
  clear(){this.x=null;this.ink.count=0}
  trace(b){
    if(this.x===null){this.x=b.x;this.y=b.y;return}
    const dx=b.x-this.x,dy=b.y-this.y,d=Math.hypot(dx,dy);
    if(d<.038||this.ink.count>=2400)return;
    const o=this.obj;
    o.position.set(this.x+dx/2,this.y+dy/2,.0035);o.rotation.z=Math.atan2(dy,dx);
    o.scale.set(d+.046,.105,1);o.updateMatrix();
    this.ink.setMatrixAt(this.ink.count++,o.matrix);
    this.x=b.x;this.y=b.y;this.ink.instanceMatrix.needsUpdate=true;
  }
}
export class Marks{
  constructor(view){
    this.view=view;this.root=group(view.scene);
    this.pin=group(this.root);
    const amber=unlit(0xfe6d26),navy=unlit(0x123b48);
    this.ring=new T.Mesh(new T.RingGeometry(.158,.187,48),amber);
    this.pin.add(this.ring);
    rod(this.pin,navy,.009,[0,0,0],[0,0,.37]);
    const flag=new T.BufferGeometry();
    flag.setAttribute('position',new T.Float32BufferAttribute([0,0,.37,.18,0,.312,0,0,.259],3));
    this.flag=new T.Mesh(flag,new T.MeshBasicMaterial({color:0xff5a15,side:T.DoubleSide}));
    this.pin.add(this.flag);
    this.ray=new T.Raycaster();this.plane=new T.Plane(new T.Vector3(0,0,1),0);
    this.line=new T.InstancedMesh(new T.PlaneGeometry(1,1),unlit(0x008d89),420);
    this.line.frustumCulled=false;
    this.root.add(this.line);
    this.matrix=new T.Object3D();
    this.arrow=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),.67,0xff641d,.18,.18);
    this.arrow.line.visible=false;
    this.arrow.add(rod(new T.Group(),amber,.026,[0,0,0],[0,.75,0],12));
    this.root.add(this.arrow);
  }
  hit(event,wide=false){
    const {camera,canvas}=this.view,r=canvas.getBoundingClientRect();
    this.ray.setFromCamera(new T.Vector2((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2),camera);
    const t=this.ray.ray.intersectPlane(this.plane,new T.Vector3());
    if(!t||(!wide&&(t.x< -7||t.x>19||Math.abs(t.y)>8)))return null;
    return [clip(t.x,-5,17),clip(t.y,-5.3,5.3)];
  }
  update(b,route,sec,impulse){
    this.root.visible=true;
    this.pin.visible=route.length>0;
    let count=0,x=b.x,y=b.y;
    for(const [tx,ty] of route){
      const dx=tx-x,dy=ty-y,dist=Math.hypot(dx,dy),m=this.matrix;
      if(dist>.035){
        const n=Math.ceil(dist/.235);
        for(let i=0;i<n&&count<420;i++){
          m.position.set(x+dx*(i+.5)/n,y+dy*(i+.5)/n,.003);
          m.rotation.z=Math.atan2(dy,dx);m.scale.set(.61*dist/n,.033,1);m.updateMatrix();
          this.line.setMatrixAt(count++,m.matrix);
        }
      }
      x=tx;y=ty;
    }
    this.line.count=count;this.line.instanceMatrix.needsUpdate=true;
    if(this.pin.visible){
      this.pin.position.set(x,y,.003);this.pin.rotation.z=Math.atan2(this.view.camera.position.y-y,this.view.camera.position.x-x)+Math.PI/2;
      this.ring.scale.setScalar(1+.19*Math.cos(TAU*sec));
    }
    this.arrow.visible=!!impulse;
    if(impulse){
      const [u,v]=b.impulse,mag=Math.hypot(u,v)||1;
      this.arrow.position.set(b.x-.96*u/mag,b.y-.96*v/mag,b.z+.1);
      this.arrow.setDirection(new T.Vector3(u/mag,v/mag,0));
      this.arrow.setLength(.78,.18,.16);
      this.arrow.children[2].scale.y=.81;
    }
  }
}
// The same renderer and articulated geometry are reused for all three time-synchronised lanes.
export function split(view,bots,t,rects,az,el,zoom){
  const {renderer,camera,canvas}=view;
  const {width:w,height:h,top}=canvas.getBoundingClientRect(),vertical=w<=670;
  renderer.setScissorTest(true);
  for(let i=0;i<3;i++){
    const b=bots[i],r=rects[i];
    const x=Math.round(r.left),y=Math.round(h-r.bottom+top),width=Math.ceil(r.width),height=Math.ceil(r.height);
    renderer.setViewport(x,y,width,height);renderer.setScissor(x,y,width,height);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const d=zoom*(vertical?1.38:Math.max(2.15,1.42/camera.aspect));
    const offset=vertical?d*camera.aspect*.102:0;
    view.shot(b.x+offset*Math.sin(az),b.y-offset*Math.cos(az),vertical?.27:.29+.055*d,az,el,d);
    view.render([b],t);
  }
  camera.aspect=w/h;camera.updateProjectionMatrix();
  renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
}
