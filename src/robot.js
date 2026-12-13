import * as T from 'three';
import {box,rod,orb,tube,group,coat,unlit,panel,canvasTex,dropShadow,PI,TAU} from './craft.js';
const porcelain=0xf5f3e9,white=0xffffff,carbon=0x202c38,rubber=0x111c29,steel=0x758697,metal=0xc1c8c7;
const led=unlit(0x70fff2),rubberFinish=coat(rubber,.8,.08);
const paint=coat(0xffffff,.38,.15);paint.vertexColors=true;
const composites=new Map();
function rigid(p,key,build){
  // Bake the fixed shell, pins and trim into one draw call per rigid link.
  if(!composites.has(key)){
    const src=new T.Group();build(src);src.updateMatrixWorld();
    const xyz=[],norm=[],rgb=[],v=new T.Vector3(),N=new T.Matrix3();
    src.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material.color,geo=o.geometry;
      const a=geo.attributes.position,n=geo.attributes.normal;
      N.getNormalMatrix(o.matrixWorld);
      const size=geo.index?geo.index.count:a.count;
      for(let i=0;i<size;i++){
        const j=geo.index?geo.index.getX(i):i;
        v.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
        xyz.push(v.x,v.y,v.z);
        v.fromBufferAttribute(n,j).applyNormalMatrix(N);
        norm.push(v.x,v.y,v.z);rgb.push(m.r,m.g,m.b);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.computeBoundingSphere();composites.set(key,geo);
  }
  const mesh=new T.Mesh(composites.get(key),paint);mesh.castShadow=true;mesh.receiveShadow=true;
  p.add(mesh);
}
const mark=canvasTex(512,144,g=>{
  g.fillStyle='#172b34';g.font='bold 93px Bahnschrift, Arial';g.fillText('XM',26,112);
  g.font='bold 84px Bahnschrift, Arial';g.fillText('12',216,109);
  g.fillRect(175,45,26,13);g.fillRect(175,75,26,13);
  for(let i=0;i<3;i++){g.beginPath();const u=360+40*i;g.moveTo(u,20);g.lineTo(u+25,20);g.lineTo(u-3,116);g.lineTo(u-28,116);g.fill();}
});
const serial=canvasTex(384,96,g=>{
  g.fillStyle='#e7f5ff';g.font='bold 55px Bahnschrift, Arial';g.fillText('STRIDE',13,69);
  for(let i=0;i<8;i++)g.fillRect(231+i*16,27,i%3===0?10:4,39);
});
function fastener(p,x,y,z,axis='y'){
  tube(p,steel,.006,.0045,x,y,z,axis,10);
  tube(p,carbon,.0036,.005,x,y,z,axis,6);
}
function ringJoint(p,y,s,z,r,color){
  tube(p,rubber,r,.047,0,y,z,'y',28);
  tube(p,steel,r*.92,.005,0,y+.024*s,z,'y',28);
  tube(p,color,r*.855,.006,0,y+.028*s,z,'y',28);
  tube(p,carbon,r*.48,.007,0,y+.029*s,z,'y',24);
  tube(p,metal,r*.24,.008,0,y+.03*s,z,'y',12);
  for(let i=0;i<3;i++)tube(p,carbon,r*.078,.004,Math.cos(TAU*i/3)*r*.69,y+.031*s,z+Math.sin(TAU*i/3)*r*.69,'y',8);
}
function hull(p,accent){
  box(p,carbon,[.477,.209,.146],0,0,0,.049,3);
  box(p,porcelain,[.448,.213,.137],-.009,0,.029,.051,3);
  box(p,steel,[.289,.206,.024],-.021,0,-.051,.01);
  box(p,rubber,[.34,.19,.041],-.018,0,-.068,.019);
  box(p,carbon,[.305,.188,.055],-.032,0,.092,.024);
  box(p,accent,[.28,.182,.054],-.033,0,.103,.02);
  box(p,rubber,[.131,.091,.012],-.064,0,.13,.006);
  for(let i=0;i<7;i++)box(p,steel,[.005,.067,.006],-.112+i*.016,0,.136,.002,1);
  box(p,white,[.031,.114,.008],.052,0,.131,.003);
  box(p,accent,[.042,.214,.103],-.1,0,.038,.014);
  box(p,carbon,[.052,.217,.1],.103,0,.036,.016);
  for(const s of [-1,1]){
    box(p,rubber,[.035,.006,.075],.103,.108*s,.033,.003,1);
    for(const x of [-.143,.064])fastener(p,x,s*.106,.039);
    for(const x of [-.196,.196]){
      tube(p,carbon,.063,.105,x,.095*s,.001,'y',32);
      tube(p,metal,.061,.008,x,.117*s,.001,'y',32);
    }
  }
  // Spring-mounted head, ceramic surround, dark face glass.
  box(p,carbon,[.09,.171,.079],.211,0,.092,.022);
  const head=group(p,.245,0,.097);head.rotation.y=-.115;
  box(head,porcelain,[.169,.254,.188],0,0,0,.054,4);
  box(head,accent,[.114,.247,.171],-.032,0,-.002,.049,3);
  box(head,carbon,[.088,.246,.166],.051,0,0,.044,3);
  box(head,0x091924,[.049,.228,.149],.075,0,.001,.024,3);
  for(const s of [-1,1]){
    tube(head,carbon,.039,.012,-.019,.124*s,.008,'y',32);
    tube(head,metal,.031,.014,-.019,.125*s,.008,'y',32);
    tube(head,accent,.026,.016,-.019,.125*s,.008,'y',32);
    tube(head,carbon,.013,.016,-.019,.126*s,.008,'y',24);
    for(let i=0;i<3;i++)box(head,rubber,[.004,.002,.026],-.06+i*.009,s*.121,-.004,.0005,1);
  }
  box(head,carbon,[.061,.092,.023],.001,0,.091,.011);
  orb(head,0x264866,[.017,.017,.013],.001,0,.099,12);
  box(p,rubber,[.039,.161,.088],-.237,0,.012,.018);
  box(p,accent,[.02,.114,.036],-.256,0,.014,.009);
}
export class Pup {
  constructor(scene,accent=0xff701e){
    this.root=group(scene);
    this.links=Array.from({length:13},()=>group(this.root));
    this.shadows=Array.from({length:4},()=>dropShadow(this.root,.16,.14,0,0,.002,.72));
    this.bodyShadow=dropShadow(this.root,.94,.55);
    const base=this.links[0];
    rigid(base,'shell'+accent,p=>hull(p,accent));
    this.ears=[];this.pixels=[];
    for(const s of [-1,1]){
      const l=panel(base,mark,.123,.034,-.009,.1074*s,.033);
      l.rotation.set(PI/2,0,s>0?PI:0,'ZXY');
      const ear=group(base,.205,s*.085,.172);
      this.ears.push(ear);
      rigid(ear,'ear'+accent,p=>{
        tube(p,rubber,.02,.045,0,0,0,'y',18);
        box(p,accent,[.046,.041,.078],0,0,.033,.019);
        box(p,carbon,[.022,.033,.063],.015,0,.033,.009);
        box(p,steel,[.006,.02,.027],.024,0,.029,.002,1);
      });
      const light=box(base,led,[.014,.024,.003],.058,s*.027,.137,.001,1);light.castShadow=false;
    }
    const back=panel(base,serial,.113,.029,-.032,.051,.132);
    back.rotation.z=PI;
    const front=group(base,.245,0,.097);front.rotation.y=-.115;
    for(const s of [-1,1]){
      const eye=group(front,.101,s*.047,.008);
      const o=box(eye,led,[.007,.026,.046],0,0,0,.003,3);
      o.castShadow=false;o.receiveShadow=false;
      for(const h of [-1,1])orb(eye,led,[.0036,.013,.009],0,0,.021*h,12).castShadow=false;
      this.pixels.push(eye);
      box(front,unlit(0xff915f),[.003,.024,.006],.101,s*.073,-.026,.001,1);
    }
    for(const s of [-1,1])rod(front,led,.0021,[.101,0,-.024],[.101,.015*s,-.017],8);
    this.tail=group(base,-.241,0,.04);
    rigid(this.tail,'tail'+accent,p=>{
      tube(p,carbon,.024,.046,0,0,0,'y');
      rod(p,rubber,.014,[0,0,0],[-.079,0,.071]);
      const tip=group(p,-.079,0,.071);tip.rotation.y=-.22;
      box(tip,accent,[.041,.03,.092],0,0,.026,.014);
      box(tip,porcelain,[.042,.031,.027],0,0,.062,.012);
    });
    for(let i=0;i<4;i++){
      const s=i%2===0?1:-1;
      const hip=this.links[3*i+1],upper=this.links[3*i+2],lower=this.links[3*i+3];
      rigid(hip,'hip'+s,p=>{
        tube(p,carbon,.051,.112,0,s*.041,0,'y',24);
        tube(p,porcelain,.062,.034,0,s*.038,0,'y',32);
        tube(p,steel,.057,.006,0,s*.056,0,'y',24);
      });
      rigid(upper,'arm'+s+accent,p=>{
        box(p,carbon,[.063,.055,.222],0,0,-.109,.025);
        box(p,porcelain,[.077,.059,.168],0,0,-.086,.023);
        box(p,accent,[.079,.06,.036],0,0,-.127,.008);
        box(p,carbon,[.046,.062,.006],0,0,-.106,.002,1);
        ringJoint(p,.013*s,s,0,.054,accent);
        ringJoint(p,.009*s,s,-.215,.0375,porcelain);
        for(let j=0;j<2;j++)fastener(p,0,.029*s,-.068-j*.021);
      });
      rigid(lower,'lower'+s+accent,p=>{
        box(p,carbon,[.039,.042,.196],0,0,-.108,.017);
        box(p,steel,[.012,.047,.096],.005,0,-.09,.005);
        box(p,porcelain,[.052,.044,.1],0,0,-.131,.014);
        box(p,accent,[.054,.045,.019],0,0,-.146,.006);
        rod(p,rubber,.007,[-.024,.019*s,-.021],[-.027,.019*s,-.146]);
        tube(p,steel,.02,.021,0,0,-.182);
        tube(p,rubber,.025,.037,0,0,-.204);
        orb(p,rubber,[.036,.033,.031],0,0,-.221,18);
        tube(p,carbon,.03,.014,0,0,-.234);
      });
    }
  }
  follow(bot,time){
    const d=bot.d,r=d.xpos,q=d.xquat,feet=d.site_xpos;
    for(let i=0;i<13;i++){
      this.links[i].position.fromArray(r,(i+1)*3);
      const j=(i+1)*4;this.links[i].quaternion.set(q[j+1],q[j+2],q[j+3],q[j]);
    }
    this.bodyShadow.position.set(bot.x,bot.y,.0015);
    this.bodyShadow.rotation.z=bot.yaw;this.bodyShadow.material.opacity=Math.min(.64,.45-bot.z*.43);
    for(let i=0;i<4;i++){
      this.shadows[i].position.set(feet[3*i],feet[3*i+1],.002);
      this.shadows[i].material.opacity=.8*Math.exp(-Math.max(0,feet[3*i+2]-.031)*21);
    }
    const blink=Math.max(.064,Math.min(1,Math.abs((time+1)%4.7-2.2)*10));
    for(let j=0;j<2;j++){
      this.pixels[j].scale.z=bot.fallen?.13:blink;
      this.pixels[j].rotation.x=bot.fallen?(j?-.28:.28):0;
      this.ears[j].rotation.x=(j?-1:1)*(.22+.088*Math.sin(4*time+j));
      this.ears[j].rotation.y=bot.fallen?-1.25:-.35-.16*Math.sin(3.8*time+j*.8)-.12*Math.min(1,bot.speed);
    }
    this.tail.rotation.z=.36*Math.sin(time*(bot.speed>.35?11:5));this.tail.rotation.y=bot.fallen?-1.1:.08*Math.sin(5*time);
  }
  dispose(){
    this.root.traverse(o=>{if(o.material?.transparent)o.material.dispose();});
    this.root.removeFromParent();
  }
}
