import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
T.Object3D.DEFAULT_UP.set(0,0,1);
export const PI=Math.PI,TAU=PI*2;
const geomCache=new Map(),matCache=new Map();
function geometry(id,factory){
  if(!geomCache.has(id))geomCache.set(id,factory());
  return geomCache.get(id);
}
export function coat(color,roughness=.55,metalness=.05){
  if(color?.isMaterial)return color;
  const key=color+'/'+roughness+'/'+metalness;
  if(!matCache.has(key))matCache.set(key,new T.MeshStandardMaterial({color,roughness,metalness}));
  return matCache.get(key);
}
export function unlit(color){
  const key='glow'+color;
  if(!matCache.has(key))matCache.set(key,new T.MeshBasicMaterial({color}));
  return matCache.get(key);
}
export function mesh(parent,geometry,m,x=0,y=0,z=0,shadow=true){
  const obj=new T.Mesh(geometry,coat(m));obj.position.set(x,y,z);
  obj.castShadow=shadow;obj.receiveShadow=shadow;parent.add(obj);return obj;
}
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
export function box(p,m,size,x,y,z,r=0,seg=2){
  const id=r?'rb'+size+':'+r+':'+seg:'unit';
  const geo=geometry(id,()=>r?new RoundedBoxGeometry(...size,seg,r):new T.BoxGeometry(1,1,1));
  const b=mesh(p,geo,m,x,y,z);if(!r)b.scale.set(...size);return b;
}
export function tube(p,m,r,len,x,y,z,axis='z',sides=24,r2=r){
  const geo=geometry('c'+sides+':'+r2/r,()=>new T.CylinderGeometry(r2/r,1,1,sides));
  const c=mesh(p,geo,m,x,y,z);
  c.scale.set(r,len,r);
  if(axis==='z')c.rotation.x=PI*.5;else if(axis==='x')c.rotation.z=-PI*.5;
  return c;
}
export function rod(p,m,r,start,end,sides=12){
  const a=new T.Vector3(...start),b=new T.Vector3(...end);
  const v=b.clone().sub(a),k=a.add(b).multiplyScalar(.5);
  const c=tube(p,m,r,v.length(),...k.toArray(),'y',sides);
  c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return c;
}
export function orb(p,m,size,x,y,z,quality=20){
  const geo=geometry('s'+quality,()=>new T.SphereGeometry(1,quality,Math.ceil(quality*.7)));
  const o=mesh(p,geo,m,x,y,z);o.scale.set(...size);return o;
}
export function canvasTex(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');paint(g,w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
export function graphic(p,map,w,h,x,y,z){
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide});
  return mesh(p,geometry('sheet',()=>new T.PlaneGeometry(1,1)),mat,x,y,z,false);
}
export function panel(p,map,w,h,x,y,z){
  const b=graphic(p,map,w,h,x,y,z);b.scale.set(w,h,1);return b;
}
export function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export function pool(p,parts,receive=true,cast=true){
  // Instances are shared by color and geometry. Matrices stay local to the scenery group.
  const db=new Map();parts.updateMatrixWorld(true);
  parts.traverse(o=>{
    if(!o.isMesh)return;
    const key=o.geometry.uuid+o.material.uuid;
    if(!db.has(key))db.set(key,{g:o.geometry,m:o.material,states:[]});
    db.get(key).states.push(o.matrixWorld.clone());
  });
  for(const {g,m,states} of db.values()){
    const item=new T.InstancedMesh(g,m,states.length);
    states.forEach((state,i)=>item.setMatrixAt(i,state));
    item.castShadow=cast;item.receiveShadow=receive;item.computeBoundingSphere();p.add(item);
  }
}
export const shadowTexture=canvasTex(128,128,g=>{
  const a=g.createRadialGradient(64,64,3,64,64,63);
  a.addColorStop(0,'#0a1e39ee');a.addColorStop(.46,'#0a1e3985');a.addColorStop(1,'#0a1e3900');
  g.fillStyle=a;g.fillRect(0,0,128,128);
});
export function dropShadow(p,w,h,x=0,y=0,z=.001,opacity=.4){
  const a=panel(p,shadowTexture,w,h,x,y,z);
  a.material.opacity=opacity;a.renderOrder=2;return a;
}
