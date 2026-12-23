// gcc -O3 -march=native -shared -fPIC rast.c -o rast.so
#include <math.h>
#include <stdint.h>
#include <float.h>
// tris n: xy px (already projected: x,y pixel, z depth larger = nearer), colours rgb per vertex, id per tri
void rast(int n,const float*P,const float*C,const int*ID,int W,int H,float*Z,float*RGB,int*IDB,int*TRI){
 for(int t=0;t<n;t++){const float*p=P+9*t,*c=C+9*t;
  float x0=p[0],y0=p[1],x1=p[3],y1=p[4],x2=p[6],y2=p[7];float A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(A)<1e-9f)continue;
  int ax=(int)floorf(fminf(x0,fminf(x1,x2))),bx=(int)ceilf(fmaxf(x0,fmaxf(x1,x2))),ay=(int)floorf(fminf(y0,fminf(y1,y2))),by=(int)ceilf(fmaxf(y0,fmaxf(y1,y2)));
  if(ax<0)ax=0;if(ay<0)ay=0;if(bx>W-1)bx=W-1;if(by>H-1)by=H-1;
  for(int y=ay;y<=by;y++)for(int x=ax;x<=bx;x++){float X=x+.5f,Y=y+.5f;float w1=((X-x0)*(y2-y0)-(x2-x0)*(Y-y0))/A,w2=((x1-x0)*(Y-y0)-(X-x0)*(y1-y0))/A,w0=1-w1-w2;
   if(w0<-1e-5f||w1<-1e-5f||w2<-1e-5f)continue;float z=w0*p[2]+w1*p[5]+w2*p[8];int i=y*W+x;if(z>Z[i]){Z[i]=z;for(int k=0;k<3;k++)RGB[3*i+k]=w0*c[k]+w1*c[3+k]+w2*c[6+k];IDB[i]=ID[t];TRI[i]=t;}}}
}
