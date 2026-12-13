import * as T from 'three';
import {box,mesh,tube,rod,orb,group,pool,coat,canvasTex,random,dropShadow,panel,TAU,PI} from './craft.js';
import skyURL from './sky.jpg';

const cream=0xf4f3e8,red=0xf66832,navy=0x203b4c,teal=0x008c90;
const rng=random(712),range=(l,h)=>l+(h-l)*rng(),pick=a=>a[Math.floor(rng()*a.length)];
export const LIMIT={xmin:-7,xmax:19,ymin:-8,ymax:8};
const VERT=`varying vec3 point;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  point=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
function seascape(scene){
  const tex=new T.TextureLoader().load(skyURL);tex.wrapS=T.RepeatWrapping;tex.anisotropy=4;
  const sky=new T.Mesh(new T.SphereGeometry(200,48,24),new T.ShaderMaterial({
    vertexShader:VERT,depthWrite:false,side:T.BackSide,uniforms:{clouds:{value:tex},sec:{value:0}},
    fragmentShader:`varying vec3 point;uniform sampler2D clouds;uniform float sec;
      void main(){
        vec3 dir=normalize(point-cameraPosition);
        vec2 uv=vec2(atan(dir.y,dir.x)/6.283185+.145+sec*.0014,asin(clamp(dir.z,0.,1.))/1.2);
        vec3 c=texture2D(clouds,uv).rgb;
        c=mix(vec3(.79,.921,.978),c,smoothstep(-.06,.08,dir.z));
        gl_FragColor=vec4(c,1.);
      }`}));
  scene.add(sky);sky.renderOrder=-5;
  const water=new T.Mesh(new T.PlaneGeometry(340,340),new T.ShaderMaterial({
    vertexShader:VERT,uniforms:{sec:{value:0}},
    fragmentShader:`varying vec3 point;uniform float sec;
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
    }
    float n(vec2 p){
      vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
    }
    void main(){
      vec2 st=point.xy;float d=distance(cameraPosition,point);
      float q=n(st*.56+vec2(sec*.13,0.));
      float u=n(st*vec2(.85,5.3)+q*2.5+vec2(0.,sec*.44));
      float v=n(st*vec2(2.7,12.)+vec2(1.,-.31*sec));
      float m=u*.63+v*.24+.13*q;
      vec3 ocean=mix(vec3(.04,.55,.72),vec3(.17,.83,.82),.50*q+.5*(1.-smoothstep(10.,30.,d)));
      ocean+=.064*(m-.3)+smoothstep(.70,.87,m)*.52;
      ocean=mix(ocean,vec3(.61,.84,.95),smoothstep(24.,155.,d));
      gl_FragColor=vec4(ocean,1.);
    }`}));
  water.position.z=-.72;scene.add(water);
  return (camera,t)=>{sky.position.copy(camera.position);sky.material.uniforms.sec.value=t;water.material.uniforms.sec.value=t;};
}
function tileTexture(){
  const tex=canvasTex(1024,1024,(g,w,h)=>{
    const image=g.createImageData(w,h),d=image.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let i=(y*w+x)*4;
      const dist=Math.min(x,y,w-1-x,h-1-y);
      let grit=range(-6,6)+3*Math.sin(PI*x/128)*Math.cos(PI*y/512)+2*Math.cos(TAU*y/128);
      if(dist<1.8)grit-=54;else if(dist<3.7)grit+=17;else if(dist<8)grit-=5;
      d[i]=191+grit;d[i+1]=203+grit;d[i+2]=210+grit;d[i+3]=255;
    }
    g.putImageData(image,0,0);
    for(const x of [31,993])for(const y of [31,993]){
      g.beginPath();g.arc(x,y,6,0,TAU);g.fillStyle='#8695a1';g.fill();
      g.beginPath();g.arc(x,y-1,4.5,0,TAU);g.fillStyle='#c1cbd4';g.fill();
      g.strokeStyle='#8b97a2';g.beginPath();g.moveTo(x-2.5,y+1);g.lineTo(x+2.5,y-2);g.stroke();
    }
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(14,9);tex.offset.set(.25,.18);return tex;
}
function deck(scene){
  const land=new T.Mesh(new T.PlaneGeometry(28,18),new T.MeshStandardMaterial({map:tileTexture(),roughness:.84,metalness:.03}));
  land.position.x=6;land.receiveShadow=true;scene.add(land);
  const p=new T.Group();
  box(p,navy,[28,18,.95],6,0,-.48);
  const stripe=(x,y,w,l,col,z=.0009)=>box(p,col,[w,l,.001],x,y,z);
  for(let s of [-1,1]){
    stripe(6,s*2.23,27.5,.068,cream);stripe(6,s*2.35,27.5,.021,cream);
    stripe(6,s*7.95,27.6,.094,red);
    stripe(6,s*1.08,27.6,.037,0xf5f4e6);
    for(let i=-7;i<=19;i++){
      stripe(i,s*1.14,.014,.089,0xefede6);
      stripe(i+.48,s*2.52,.49,.072,0xf6a340);
      stripe(i,s*8.5,.6,.18,cream);
    }
  }
  for(let i=-7;i<=19;i++)for(let j=0;j<5;j++){
    if(Math.abs(i+j*.2)>.94)stripe(i+j*.2,0,.012,j===0?.22:.07,0xf7f9f8);
  }
  for(const y of [-.58,.58])for(const x of [-3,3,6,9,12,15]){
    for(let i=0;i<2;i++)for(const s of [-1,1])stripe(x+i*.13,y+s*.065,.19,.047,0xf5f8f6).rotation.z=-s*.72;
  }
  for(let j=0;j<4;j++){
    const facing=j*PI/2;
    const q=group(p,6+13.8*Math.cos(facing),8.8*Math.sin(facing),0);
    q.rotation.z=facing;
    const len=j%2?27:17;
    box(q,cream,[.32,len+.5,.15],0,0,.073);
    box(q,navy,[.26,len+.5,.028],-.02,0,.121);
    for(let i=-len/2;i<=len/2;i+=1){
      box(q,red,[.25,.52,.03],-.02,i,.138);
      if(i%2!==.5)continue;
      box(q,navy,[.064,.08,.51],.052,i,.35);
      box(q,red,[.093,.103,.13],.052,i,.563);
    }
    for(const h of [.31,.6])box(q,cream,[.04,len,.03],.05,0,h);
  }
  const ring=canvasTex(1536,1536,(g,w,h)=>{
    g.translate(w/2,h/2);g.strokeStyle='#fffefa';g.lineWidth=19;
    for(let i=0;i<4;i++){
      g.beginPath();g.arc(0,0,674,i*PI/2+.13,(i+1)*PI/2-.13);g.stroke();
      g.save();g.rotate(i*PI/2);g.fillStyle='#ff7322';g.fillRect(642,-66,44,132);g.restore();
    }
    for(let i=0;i<96;i++){
      g.save();g.rotate(i*TAU/96);g.fillStyle='#ffffffd0';g.fillRect(707,-2,i%4?13:27,5);g.restore();
    }
    g.fillStyle='#f8fcff';g.textAlign='center';g.font='bold 78px Bahnschrift,Arial';g.fillText('01',0,614);
  });
  const disk=panel(scene,ring,1.85,1.85,0,0,.0011);disk.rotation.z=.59;disk.renderOrder=1;
  function bollard(x,y,size){
    const b=group(p,x,y,0);b.scale.setScalar(size);
    dropShadow(scene,.68*size,.52*size,x-.047,y+.04,.0024,.45);
    box(b,navy,[.285,.285,.036],0,0,.018);
    tube(b,red,.133,.132,0,0,.102,'z',12,.103);
    tube(b,cream,.103,.073,0,0,.204,'z',12,.084);
    tube(b,red,.084,.11,0,0,.295,'z',12,.053);
    tube(b,cream,.053,.052,0,0,.376,'z',12,.041);
    tube(b,red,.041,.079,0,0,.44,'z',12,.024);
  }
  for(const y of [-5.74,5.74])for(const x of [-6.75,-1,2.8,6.4,9.6,13,17.5])bollard(x,y,range(.78,1.07));
  for(const x of [2,15.2])for(const s of [-1,1]){
    const y=7*s;
    dropShadow(scene,3.9,1.52,x-.12,y+.1,.0024,.47);
    box(p,navy,[2.1,.69,.51],x,y,.255);
    box(p,cream,[2.15,.75,.09],x,y,.52);
    for(let i=0;i<21;i++){
      const r=range(.21,.41);
      orb(p,pick([0x36806b,0x60ac77,0xa3c15f]),[r,r*.82,r*1.2],x+range(-.87,.87),y+range(-.12,.12),.5+range(.02,.2),10);
    }
  }
  pool(scene,p,true,false);
  for(let i=0;i<5;i++){
    const a=canvasTex(512,180,g=>{
      g.fillStyle='rgba(255,255,255,.86)';g.font='bold 121px Bahnschrift,Arial';g.textAlign='center';
      g.fillText('0'+(i+1)+'  /  05',256,135);
    });
    panel(scene,a,1.5,.53,-5+i*5,1.78,.001);
  }
  return land;
}
function surroundings(scene){
  const cluster=new T.Group(), fans=[],boats=[],gulls=[];
  function island(x,y,r,h){
    const g=group(cluster,x,y,-.75);
    const rock=pick([0x76969b,0x59858a,0x6a899d]);
    orb(g,rock,[r,r*.72,h],0,0,-.13,11);
    orb(g,0x69a978,[r*.94,r*.7,h*.85],0,0,h*.21,12);
    for(let i=0;i<23;i++){
      const a=range(0,TAU),b=range(.65,1.13);
      orb(g,pick([0x79a6a2,0x5f8794,0x889ea6]),[r*.22,r*.16,h*range(.24,.57)],Math.cos(a)*r*b,Math.sin(a)*r*.7*b,-.03,8);
    }
    for(let i=0;i<18;i++){
      const a=range(0,TAU),b=range(.25,.94),w=range(.3,.77);
      orb(g,pick([0x28806e,0x3d9171,0x73a95d]),[w,w,w*1.6],Math.cos(a)*r*b,Math.sin(a)*r*.7*b,h*Math.sqrt(1-b*b)*.91,9);
    }
    return g;
  }
  function beacon(x,y,r,h){
    const land=island(x,y,r,h),l=group(land,0,0,h*.96);
    tube(l,cream,.99,2.3,0,0,1.15,'z',14,.76);
    tube(l,red,.76,.82,0,0,2.7,'z',14,.66);
    tube(l,cream,.66,.77,0,0,3.49,'z',14,.61);
    tube(l,navy,.84,.16,0,0,3.91,'z',16);
    tube(l,0x3282a2,.56,.72,0,0,4.31,'z',16);
    tube(l,red,.77,.45,0,0,4.9,'z',16,.025);
    rod(l,navy,.029,[0,0,5],[0,0,5.69]);
    for(let i=0;i<8;i++)box(l,navy,[.04,.04,.77],.55*Math.cos(i*PI/4),.55*Math.sin(i*PI/4),4.31);
    for(let i=0;i<3;i++)box(l,navy,[.26,.24,.47],.47,-.57,1.4+i*.85);
    box(l,cream,[2.2,1.4,1.1],2,.2,.37);
    box(l,red,[2.36,1.56,.25],2,.2,.96);
  }
  function fan(x,y,r,scale){
    island(x,y,r,1.87);
    const g=group(cluster,x,y,1);g.scale.setScalar(scale);
    tube(g,cream,.32,9,0,0,4.5,'z',12,.15);
    tube(g,red,.3,.37,0,0,1.6,'z',12);
    box(g,cream,[.64,1.1,.55],0,0,9);
    const mount=group(scene,x,y-.63*scale,1+9*scale);
    mount.scale.setScalar(scale);mount.rotation.z=.3;
    const rotor=group(mount);fans.push(rotor);
    for(let j=0;j<3;j++){
      const wing=group(rotor);wing.rotation.y=TAU*j/3;
      tube(wing,cream,.145,3.61,.0,0,1.95,'z',6,.045);
      tube(wing,red,.045,.38,.0,0,3.94,'z',6,.025);
    }
    orb(rotor,cream,[.315,.4,.315],0,0,0,15);
  }
  beacon(-8,32,5.9,2.24);
  beacon(42,-21,6,2.85);
  for(const pos of [[-30,16,5,.87],[-44,13,4,.72],[-32,32,4,.69],[31,30,5,.83],[42,27,4,.72],[6,-32,5,1],[-12,-41,4,.7]])fan(...pos);
  for(let i=0;i<42;i++){
    const a=i*TAU/42,d=range(67,115),r=range(10,30);
    const o=orb(cluster,pick([0x6395a6,0x6d9caf,0x618cb1]),[r,r,range(3,14)],d*Math.cos(a),d*Math.sin(a),-2,10);
    o.rotation.y=range(-.25,.25);
  }
  for(let i=0;i<9;i++){
    const boat=group(scene),mast=range(1.5,3.2);
    const a=i*TAU/9+1.08;
    boat.position.set(35*Math.cos(a)+4,25*Math.sin(a),-.59);boat.rotation.z=a-.76;
    boats.push(boat);
    orb(boat,cream,[mast*.5,mast*.16,.18],0,0,0,12);
    tube(boat,navy,.02,mast,0,0,mast*.5);
    for(let s of [-1,1]){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,0,mast,.05*s,0,.31,mast*.44*s,0,.27],3));
      geo.computeVertexNormals();const m=new T.MeshStandardMaterial({color:s>0?cream:i%2?red:teal,side:T.DoubleSide});
      mesh(boat,geo,m);
    }
  }
  for(let i=0;i<9;i++){
    const bird=group(scene);gulls.push(bird);bird.rotation.z=range(-.8,.7);
    for(let s of [1,-1])rod(bird,0x50657c,.025,[0,0,0],[.3*s,.04,.12],6);
  }
  pool(scene,cluster,false,false);
  return t=>{
    fans.forEach((f,i)=>f.rotation.y=t*(.53+.017*i)+i);
    boats.forEach((b,i)=>{b.position.z=-.56+.06*Math.sin(t*1.4+i*11);b.rotation.x=.052*Math.sin(t*1.8+i);});
    gulls.forEach((b,i)=>{const a=2.38+i*.047+t*.06;b.position.set(19*Math.cos(a),19*Math.sin(a),3+i*.24+Math.sin(t+i));b.rotation.x=.23*Math.sin(t*3+i);});
  };
}
export function makeIsland(scene){
  scene.fog=new T.FogExp2(0xc7e7f6,.0165);
  const sky=seascape(scene),land=deck(scene),sea=surroundings(scene);
  const hemi=new T.HemisphereLight(0xe3efff,0xffedd5,1.73);
  const sun=new T.DirectionalLight(0xfff2d9,2.18);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-2,right:2,bottom:-2,top:2,near:.2,far:24});
  sun.shadow.normalBias=.0027;sun.shadow.bias=-.00013;sun.shadow.radius=3;
  const edge=new T.DirectionalLight(0xd9f4ff,1.13);edge.position.set(-4,6,3.5);
  scene.add(sun,sun.target,hemi,edge);
  return {
    land,
    update(cam,t,x,y,r=2){
      sky(cam,t);sea(t);
      sun.position.set(x+3.8,y-3.6,6.1);sun.target.position.set(x,y,0);
      const c=sun.shadow.camera;if(c.right!==r){Object.assign(c,{left:-r,right:r,bottom:-r,top:r});c.updateProjectionMatrix();}
    }
  };
}
