// 확인용 간단 래스터라이저: 12 float/정점 삼각형 → PPM
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef struct{float x,y,z;}V3;
static int W,H;static float *zb;static unsigned char *img;
static float ex,ey=1.6f,ez,fx,fy,fz,rx,ry,rz,ux,uy,uz,tX,tY;
static void tri(V3 c0,V3 c1,V3 c2,float r,float g,float b){ // 카메라 공간(x 오른쪽,y 위,z 앞)
  float sx[3],sy[3],iz[3];V3 c[3]={c0,c1,c2};
  for(int k=0;k<3;k++){iz[k]=1.f/c[k].z;sx[k]=(c[k].x*iz[k]/tX*0.5f+0.5f)*W;sy[k]=(0.5f-c[k].y*iz[k]/tY*0.5f)*H;}
  float A=(sx[1]-sx[0])*(sy[2]-sy[0])-(sx[2]-sx[0])*(sy[1]-sy[0]);if(fabsf(A)<1e-6f)return;
  int x0=(int)fmaxf(0,floorf(fminf(sx[0],fminf(sx[1],sx[2])))),x1=(int)fminf(W-1,ceilf(fmaxf(sx[0],fmaxf(sx[1],sx[2]))));
  int y0=(int)fmaxf(0,floorf(fminf(sy[0],fminf(sy[1],sy[2])))),y1=(int)fminf(H-1,ceilf(fmaxf(sy[0],fmaxf(sy[1],sy[2]))));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+0.5f,py=y+0.5f;
    float w0=((sx[1]-px)*(sy[2]-py)-(sx[2]-px)*(sy[1]-py))/A,w1=((sx[2]-px)*(sy[0]-py)-(sx[0]-px)*(sy[2]-py))/A,w2=1-w0-w1;
    if(w0<0||w1<0||w2<0)continue;float z=1.f/(w0*iz[0]+w1*iz[1]+w2*iz[2]);int k=y*W+x;if(z>=zb[k])continue;zb[k]=z;
    float fg=1-expf(-z*z/(55.f*55.f));fg*=0.92f;
    img[k*3]=(unsigned char)fminf(255,255*(r*(1-fg)+0.788f*fg));img[k*3+1]=(unsigned char)fminf(255,255*(g*(1-fg)+0.804f*fg));img[k*3+2]=(unsigned char)fminf(255,255*(b*(1-fg)+0.824f*fg));}}
static V3 cs(float*p){float dx=p[0]-ex,dy=p[1]-ey,dz=p[2]-ez;V3 o={dx*rx+dy*ry+dz*rz,dx*ux+dy*uy+dz*uz,dx*fx+dy*fy+dz*fz};return o;}
static V3 lerp(V3 a,V3 b,float t){V3 o={a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t};return o;}
static void draw(float*p){ // 정점 3개
  V3 c[3];for(int k=0;k<3;k++)c[k]=cs(p+k*12);
  float*q=p;float nx=q[3],ny=q[4],nz=q[5];float vx=ex-q[0],vy=ey-q[1],vz=ez-q[2];if(nx*vx+ny*vy+nz*vz<0){nx=-nx;ny=-ny;nz=-nz;}
  float m=q[9],r=q[6],g=q[7],b=q[8],e=0;
  if(m>10.5f){r=0.788f;g=0.804f;b=0.824f;}else{if(m>9.5f)e=1;else if(m>4.5f&&m<5.5f)e=0.75f;else if(m>3.5f&&m<4.5f)e=0.6f;
    float L=0.64f+0.24f*fmaxf(ny,0)+0.07f*nx+0.04f*nz-0.08f*fmaxf(-ny,0);float s=L*(1-e)+e*1.12f;r*=s;g*=s;b*=s;}
  const float N=0.15f;V3 in[3]={c[0],c[1],c[2]},out[4];int n=0;
  for(int k=0;k<3;k++){V3 a=in[k],bb=in[(k+1)%3];int ia=a.z>=N,ib=bb.z>=N;if(ia)out[n++]=a;if(ia!=ib)out[n++]=lerp(a,bb,(N-a.z)/(bb.z-a.z));}
  if(n>=3)tri(out[0],out[1],out[2],r,g,b);if(n==4)tri(out[0],out[2],out[3],r,g,b);}
int main(int argc,char**argv){
  W=atoi(argv[2]);H=atoi(argv[3]);ex=atof(argv[4]);ez=atof(argv[5]);float yaw=atof(argv[6]),pitch=atof(argv[7]),hf=atof(argv[8]);
  float cp=cosf(pitch);fx=sinf(yaw)*cp;fy=sinf(pitch);fz=-cosf(yaw)*cp;rx=cosf(yaw);ry=0;rz=sinf(yaw);ux=ry*fz-rz*fy;uy=rz*fx-rx*fz;uz=rx*fy-ry*fx;
  tX=tanf(hf/2);tY=tX*H/W;zb=malloc(sizeof(float)*W*H);img=malloc(W*H*3);for(int i=0;i<W*H;i++){zb[i]=1e9f;img[i*3]=201;img[i*3+1]=205;img[i*3+2]=210;}
  for(int a=9;a<argc;a++){FILE*f=fopen(argv[a],"rb");fseek(f,0,SEEK_END);long n=ftell(f);fseek(f,0,SEEK_SET);float*v=malloc(n);fread(v,1,n,f);fclose(f);long nv=n/48;for(long t=0;t+2<nv;t+=3)draw(v+t*12);free(v);}
  FILE*o=fopen(argv[1],"wb");fprintf(o,"P6 %d %d 255\n",W,H);fwrite(img,1,W*H*3,o);fclose(o);return 0;}
