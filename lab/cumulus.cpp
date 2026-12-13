// Panoramic sky baker. March a noisy, sunlit cumulus layer on a spherical field of view.
#include <cmath>
#include <algorithm>
#include <cstdio>
#include <vector>
#include <cstdint>
#include <omp.h>
const int W=4096,H=768;
const float TAU=6.28318530718f;
float samples[128*128*128];
struct V{
  float x,y,z;
  V operator+(const V&b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator*(float f)const{return {x*f,y*f,z*f};}
  float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
};
float sat(float f){return std::clamp(f,0.f,1.f);}
float mix(float x,float y,float a){return x+(y-x)*a;}
float ease(float a){return a*a*(3-2*a);}
float noise(V p){
  int x=int(std::floor(p.x)),y=int(std::floor(p.y)),z=int(std::floor(p.z));
  float a=ease(p.x-x),b=ease(p.y-y),c=ease(p.z-z);
  auto plane=[&](int k){
    int i=(x&127),j=(x+1)&127,r=(y&127)*128,s=((y+1)&127)*128;
    const float* q=samples+(k&127)*16384;
    return mix(mix(q[r+i],q[r+j],a),mix(q[s+i],q[s+j],a),b);
  };
  return mix(plane(z),plane(z+1),c);
}
float fog(V p,int oct){
  float h=p.z-1.68f;
  if(h<-.73f||h>1.33f)return 0;
  p.x*=.86f;p.y*=.86f;p.z*=1.15f;
  float f=noise(p*.57f)*.55f+noise(p*1.14f)*.25f+noise(p*2.35f)*.125f;
  if(oct>3)f+=noise(p*5.2f)*.052f+noise(p*10.78f)*.028f+noise(p*21.85f)*.014f;
  else f+=.047f;
  f-=.51f+.139f*h*h+std::max(0.f,-h-.35f)*.64f;
  return sat(f*6.7f);
}
int main(){
  uint32_t seed=781997;
  for(float& t:samples){seed=seed*1664525u+1013904223u;t=seed*(1.f/4294967296.f);}
  std::vector<unsigned char> img(3*W*H);
  V light={.3235f,-.5007f,.803f};
  #pragma omp parallel for num_threads(5) schedule(dynamic,1)
  for(int j=0;j<H;j++){
    float el=(H-j-.5f)/H*1.20f;
    for(int i=0;i<W;i++){
      float phi=(i+.5f)*TAU/W;
      V d={cosf(phi)*cosf(el),sinf(phi)*cosf(el),sinf(el)};
      float q=std::pow(std::max(d.z,0.f),.55f);
      V sky=V{.91,.974,1}*(1-q)+V{.07,.51,.839}*q;
      float sun=sat(d.dot(light));
      sky=sky+V{.35f,.26f,.17f}*std::pow(sun,9.f);
      float trans=1;
      V col={0,0,0};
      if(el>.028f){
        float begin=.94f/d.z,end=std::min(37.f,3.0f/d.z);
        float step=(end-begin)/88;
        for(int k=0;k<88&&trans>.009f;k++){
          float l=begin+(k+.5f)*step;
          V p=d*l+V{-1.1f,2.1f,0};
          float rho=fog(p,6);
          if(rho<.001f)continue;
          float shade=std::exp(-.95f*fog(p+light*.16f,3)-.84f*fog(p+light*.38f,3)-.67f*fog(p+light*.74f,3));
          float bl=sat(.88f*shade+.28f*(p.z-1.05f)+.09f);
          V cl=V{.61f,.77f,.887f}*(1-bl)+V{1.09f,1.09f,1.065f}*bl;
          float haze=1-std::exp(-.033f*l);
          cl=cl*(1-haze)+sky*haze;
          float alpha=1-std::exp(-step*12*rho);
          col=col+cl*(trans*alpha);trans*=1-alpha;
        }
      }
      col=col+sky*trans;
      float grain=1.45f*(samples[(i*331+j*71)&65535]-.5f);
      for(int k=0;k<3;k++)img[(j*W+i)*3+k]=std::clamp(255*(&col.x)[k]+grain,0.f,255.f);
    }
  }
  FILE* f=fopen("lab/sky.rgb","wb");if(!f)return 2;
  fwrite(img.data(),1,img.size(),f);fclose(f);
}
