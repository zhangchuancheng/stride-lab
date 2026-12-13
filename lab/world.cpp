// Vectorized MuJoCo environments for the stride trainer. One independent mjData per robot.
#include <mujoco/mujoco.h>
#include <omp.h>
#include <cmath>
#include <algorithm>
#include <cstdio>
#include <vector>
#include <cstdint>
#ifdef _WIN32
#define API extern "C" __declspec(dllexport)
#else
#define API extern "C"
#endif
constexpr int NO=50, NA=12;
constexpr double dt=.02, twopi=6.2831853071795864769;
#ifdef RIGHTING
const double actionScale[3]={.46,.89,.74};
#else
const double actionScale[3]={.32,.52,.58};
#endif
static double sq(double a){return a*a;}
struct Env {
  mjData *d;
  uint32_t key;
  int age=0, change=0, nextPush=0, push=0;
  double phase=0,cmd[3],last[NA],feet[12],force[2],v[3],gravity[3];
  double rand01(){
    key^=key<<13;key^=key>>17;key^=key<<5;
    return double(key)*(1./4294967296.);
  }
  double rnd(double l,double r){return l+(r-l)*rand01();}
  void command(double level){
    const double p=rand01();
    cmd[0]=rnd(.27,1.0+.64*level);
    cmd[1]=rnd(-.12,.12)*(.5+level);
    cmd[2]=rnd(-.28,.28)*(1+2*level);
    if(p<.105){cmd[0]=cmd[1]=cmd[2]=0;}
    else if(p<.24){cmd[0]=rnd(-.9,-.18);cmd[1]=rnd(-.4,.4)*level;}
    else if(p<.39){cmd[0]=rnd(-.2,.4);cmd[1]=rnd(.22,.44+.33*level)*(rand01()<.5?1:-1);}
    else if(p<.55){cmd[0]=p<.475?0:rnd(.15,.8);cmd[1]=0;cmd[2]=(rand01()<.5?1:-1)*rnd(.45,.96+.83*level);}
    change=age+int(rnd(80,201));
  }
  void init(mjModel* m,double level){
    mj_resetDataKeyframe(m,d,0);
    age=0; phase=rand01(); push=0; nextPush=int(rnd(60,180));command(level);
#ifdef RIGHTING
    cmd[0]=cmd[1]=cmd[2]=0;change=0;
    const double difficulty=rand01();
    const double roll=(rand01()<.5?-1.:1.)*(difficulty<.09?rnd(.03,.58):
      difficulty<.47?rnd(.84,1.86):rnd(1.34,1.92+1.32*level));
    double rx[4]={std::cos(.5*roll),std::sin(.5*roll),0,0};
    const double pitch=rnd(-.52,.52);
    double ry[4]={std::cos(.5*pitch),0,std::sin(.5*pitch),0};
    mju_mulQuat(d->qpos+3,rx,ry);
    d->qpos[2]=.44;
    for(int k=0;k<12;k++){
      last[k]=rnd(-.72,.72);
      d->ctrl[k]=m->key_ctrl[k]+last[k]*actionScale[k%3];
      d->qpos[7+k]=d->ctrl[k];
    }
    for(int j=0;j<6;j++)d->qvel[j]=rnd(-1.7,1.7)*(j<3?.4:1.);
    mj_forward(m,d);
    for(int j=0;j<d->ncon;j++)d->qpos[2]+=std::max(0.,-d->contact[j].dist);
    int settle=int(rnd(8,48));
    for(int k=0;k<settle;k++)mj_step(m,d);
#else
    for(int j=0;j<NA;j++){
      d->qpos[7+j]+=rnd(-.08,.08);
      last[j]=0;
    }
    for(int j=0;j<6;j++)d->qvel[j]=rnd(-.18,.18);
    d->qpos[2]+=rnd(0,.05)*level;
#endif
    mj_forward(m,d);
    std::copy(d->site_xpos,d->site_xpos+12,feet);
  }
  void sense(){
    double mat[9];mju_quat2Mat(mat,d->qpos+3);
    mju_mulMatTVec3(v,mat,d->qvel);
    for(int j=0;j<3;j++)gravity[j]=-mat[6+j];
  }
  void observations(float *o){
    sense();
    for(int i=0;i<3;i++){
      o[i]=v[i];o[i+3]=d->qvel[i+3]*.35;
      o[i+6]=gravity[i];o[i+9]=cmd[i];
    }
    o[12]=sin(twopi*phase);o[13]=cos(twopi*phase);
#ifdef RIGHTING
    o[9]=(d->qpos[2]-.27)*5.;o[10]=o[11]=o[12]=o[13]=0.;
#endif
    const double pose[3]={0,.735,-1.46};
    for(int k=0;k<NA;k++){
      o[14+k]=(d->qpos[7+k]-pose[k%3])*1.7;
      o[26+k]=d->qvel[6+k]*.06;
      o[38+k]=last[k];
    }
  }
  void advance(mjModel* m,float* a,float* o,float* r,float* term,float* timeout,float* stats,double level){
    double rate=0,work=0,dev=0;
    for(int k=0;k<NA;k++){
      double u=std::clamp<double>(a[k],-1.8,1.8);
      rate+=sq(u-last[k]);last[k]=u;
      d->ctrl[k]=m->key_ctrl[k]+actionScale[k%3]*u;
    }
#ifndef RIGHTING
    if(age>=nextPush && level>.08){
      double amp=rnd(12,20+92*level),angle=twopi*rand01();
      force[0]=amp*cos(angle);force[1]=amp*sin(angle);
      push=5;nextPush=age+int(rnd(100,215));
    }
    for(int j=0;j<2;j++)d->xfrc_applied[6+j]=push?force[j]:0;
    if(push>0)--push;
#endif
    for(int j=0;j<4;j++)mj_step(m,d);
    ++age;
    phase+=dt*(2.15+.28*std::abs(cmd[0]));phase-=std::floor(phase);
    sense();
    const double z=d->qpos[2],upright=-gravity[2];
#ifdef RIGHTING
    const double spin=sq(d->qvel[3])+sq(d->qvel[4])+sq(d->qvel[5]);
    const double tv=sq(v[0])+sq(v[1])+sq(v[2]);
    for(int j=0;j<12;j++){
      dev+=sq(d->qpos[7+j]-m->key_qpos[7+j]);
      work+=sq(d->actuator_force[j])*.001;
    }
    const bool ok=upright>.94 && z>.269 && z<.40 && tv<.38 && spin<2.5 && dev<3.2;
    change=ok?change+1:0;
    const bool win=change>=16;
    const bool end=age>=155;
    const double even=.5*(1+upright);
    const double straight=std::exp(-4.4*(1-upright));
    const double atHeight=std::exp(-100*sq(z-.337));
    double reward=1.35*even + .85*straight + straight*atHeight*(1.0+std::exp(-.32*dev))
        + straight*.7*std::exp(-.06*spin-.8*tv)
        + .4*even*std::min(1.,z/.32)
        - .004*std::min(work,60.)-.004*std::min(rate,35.)-.005*std::min(spin,32.);
    *r=float(.09*(reward-2.62)+(win?5.:0.));
    *term=win||end;*timeout=0;
    stats[0]=upright;stats[1]=dev;stats[2]=end&&!win;stats[3]=z;stats[4]=win;
    if(win||end)init(m,level);
    observations(o);
#else
    const bool fallen=z<.162||upright<.52||z>.68||!std::isfinite(z);
    const bool end=age>=500;
    const double speed=std::sqrt(sq(cmd[0])+sq(cmd[1])+.13*sq(cmd[2]));
    const bool moving=speed>.07;
    const double err=sq(cmd[0]-v[0])+sq(cmd[1]-v[1]);
    const double yawerr=sq(cmd[2]-d->qvel[5]);
    double match=0,slip=0,clear=0;
    for(int j=0;j<4;j++){
      const double ref=sin(twopi*phase)*((j==0||j==3)?1:-1);
      const double h=d->site_xpos[j*3+2]-.031;
      const bool contact=h<.004;
      if(!moving||ref<-.12)match+=contact;
      else if(ref>.28){
        match+=!contact;
        clear+=std::exp(-sq((h-.071)*25));
      }
      if(contact)slip+=std::min(3.,(sq(d->site_xpos[3*j]-feet[j*3])+sq(d->site_xpos[3*j+1]-feet[j*3+1]))/(dt*dt));
    }
    std::copy(d->site_xpos,d->site_xpos+12,feet);
    for(int k=0;k<NA;k++){
      dev+=sq(d->qpos[7+k]-m->key_qpos[7+k])*(k%3==0?1.75:.3);
      work+=sq(d->actuator_force[k])*.001+sq(d->qvel[k+6])*.001;
    }
    const double track=std::exp(-err/.23),turn=std::exp(-yawerr/.36);
    double reward=1.9*track+.9*turn+.40+.14*match+.115*clear
      - .24*sq(v[2])-.055*(sq(d->qvel[3])+sq(d->qvel[4]))
      - 3.4*(1-upright)-16*sq(z-.337)-.021*rate
      - .042*work-.042*slip-dev*(moving?.091:.38);
    *r=fallen?-1.8f:float(.1*std::max(0.,reward));
    *term=fallen||end; *timeout=end&&!fallen;
    stats[0]=std::sqrt(err);stats[1]=std::abs(cmd[2]-d->qvel[5]);stats[2]=fallen;stats[3]=z;stats[4]=match*.25;
    if(fallen||end)init(m,level);
    else if(age>=change)command(level);
    observations(o);
#endif
  }
};
static mjModel* model=nullptr;
static std::vector<Env> envs;
static int workers;
API int setup(const char* path,int n,int threads,int seed,float *o){
  char err[2048]={0};
  model=mj_loadXML(path,nullptr,err,sizeof(err));
  if(!model){fprintf(stderr,"%s\n",err);return 1;}
  if(model->nq!=19||model->nbody!=14||model->nu!=12||model->nsite!=4)return 2;
  envs.resize(n);workers=threads;
  for(int i=0;i<n;i++){
    Env& e=envs[i];
    e.key=uint32_t(seed)+uint32_t(i+1)*2654435761u;
    e.d=mj_makeData(model);e.init(model,0);
#ifndef RIGHTING
    e.age=int(e.rand01()*400);e.command(0);e.nextPush+=e.age;
#endif
    e.observations(o+i*NO);
  }
  return 0;
}
API void advance(float* a,float* o,float* r,float* term,float* timeout,float* stats,double level){
  int n=int(envs.size());
  #pragma omp parallel for num_threads(workers) schedule(dynamic,8)
  for(int i=0;i<n;i++)envs[i].advance(model,a+i*NA,o+i*NO,r+i,term+i,timeout+i,stats+i*5,level);
}
API void finish(){
  for(auto& e:envs)mj_deleteData(e.d);
  envs.clear();mj_deleteModel(model);model=nullptr;
}
