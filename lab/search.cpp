// Cross-entropy search for self-righting motions. No reset or external forces after release.
#include <mujoco/mujoco.h>
#include <omp.h>
#include <cstdio>
#include <cmath>
#include <array>
#include <random>
#include <vector>
#include <algorithm>
constexpr int N=10, K=7, H=6, P=H*K;
const double PI=3.141592653589793;
struct Candidate{
  std::array<double,P> x;
  double score,up,z,spin;
};
double squared(double a){return a*a;}
void trial(mjModel *m,mjData*d,Candidate& c,double start,double shift,int hold){
  mj_resetDataKeyframe(m,d,0);
  d->qpos[2]=.43;
  d->qpos[3]=cos(start/2);d->qpos[4]=sin(start/2);
  for(int j=0;j<hold;j++)mj_step(m,d);
  d->qvel[3]+=shift;
  double score=0,peak=-1;
  const double scale[3]={.5,1.,.76};
  const double low[3]={-.79,-1.24,-2.64},high[3]={.79,2.36,-.27};
  for(int step=0;step<K*6+30;step++){
    const int i=step/6;
    for(int j=0;j<12;j++){
      double u=i<K?c.x[i*H+j%H]:0.;
      d->ctrl[j]=std::clamp(m->key_ctrl[j]+scale[j%3]*u,low[j%3],high[j%3]);
    }
    for(int a=0;a<4;a++)mj_step(m,d);
    double up=1.-2*(squared(d->qpos[4])+squared(d->qpos[5]));
    double z=d->qpos[2];
    double spin=0;
    for(int k=0;k<6;k++)spin+=squared(d->qvel[k])*(k<3?1.:.08);
    const double stable=std::exp(-squared((z-.34)/.09)-.28*spin-4*(1-up));
    peak=std::max(peak,up);
    score+=((up+1)*.5+.6*stable+std::min(z,.34)-.04*std::min(3.,spin))*(step>=K*6?1.:.16);
    c.up=up;c.z=z;c.spin=spin;
  }
  c.score=score+peak*5+5*c.up;
}
int main(int argc,char**argv){
  if(argc!=4)return 2;
  double angle=atof(argv[1])*PI/180.;
  char err[1024]={0};auto m=mj_loadXML("src/bud.xml",nullptr,err,sizeof(err));if(!m){puts(err);return 2;}
  mjData* batch[N];for(int i=0;i<N;i++)batch[i]=mj_makeData(m);
  std::mt19937 gen(atoi(argv[2]));std::normal_distribution<double> noise;
  const int pop=216, elite=24;
  std::vector<Candidate> s(pop);
  std::array<double,P> mu{},sd{};sd.fill(1.16);
  Candidate best{};best.score=-1e3;
  for(int round=0;round<44;round++){
    for(auto& e:s)for(int i=0;i<P;i++)e.x[i]=std::clamp(mu[i]+sd[i]*noise(gen),-2.,2.);
    if(round>0)s[0]=best;
    const int cases=round<14?1:round<28?3:5;
    #pragma omp parallel for num_threads(7) schedule(dynamic,3)
    for(int k=0;k<pop;k++){
      auto d=batch[omp_get_thread_num()];
      double score=0,worst=1e6;
      for(int a=0;a<cases;a++){
        trial(m,d,s[k],angle,(a-1)*.06,200+a*3);
        score+=s[k].score;worst=std::min(worst,s[k].score);
      }
      s[k].score=.65*score/cases+.35*worst;
    }
    std::sort(s.begin(),s.end(),[](const Candidate&a,const Candidate&b){return a.score>b.score;});
    best=s[0];
    if(round%4==0||round==43){
      printf("i %d best %.3f up %.3f z %.3f spin %.3f elite %.3f\n",round,best.score,best.up,best.z,best.spin,s[elite-1].score);fflush(stdout);
      FILE*f=fopen(argv[3],"w");if(!f)return 3;
      fprintf(f,"[");for(int j=0;j<P;j++)fprintf(f,"%s%.8f",j?",":"",best.x[j]);fprintf(f,"]\n");fclose(f);
    }
    for(int j=0;j<P;j++){
      double avg=0,var=0;
      for(int k=0;k<elite;k++)avg+=s[k].x[j]/elite;
      for(int k=0;k<elite;k++)var+=squared(s[k].x[j]-avg)/elite;
      mu[j]=.85*avg+.15*mu[j];sd[j]=.28*sd[j]+.72*std::max(.055,std::sqrt(var));
    }
  }
  for(auto d:batch)mj_deleteData(d);
  mj_deleteModel(m);
}
