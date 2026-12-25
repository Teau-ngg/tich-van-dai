// Hàm GLSL dùng chung
export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;
// Sương mù theo độ cao, có tán xạ về phía mặt trời
export const FOG = /* glsl */`
uniform vec3 uFogCol,uFogSun,uSunDir;uniform vec4 uFogP;
vec4 fogAt(vec3 wp){
  vec3 d=wp-cameraPosition;float L=length(d);d/=max(L,1e-4);
  float b=uFogP.y,h0=cameraPosition.y-uFogP.z,by=b*d.y;
  float k=abs(by*L)>1e-3?(1.-exp(-by*L))/by:L;
  float f=1.-exp(-uFogP.x*exp(-b*max(h0,-8.))*k);
  float s=pow(max(dot(d,uSunDir),0.),5.);
  return vec4(mix(uFogCol,uFogSun,s),clamp(f,0.,uFogP.w));
}`;
export const BUMP = /* glsl */`
vec3 bumpN(vec3 N,vec3 P,float h){vec3 sx=dFdx(P),sy=dFdy(P),r1=cross(sy,N),r2=cross(N,sx);float det=dot(sx,r1);
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*N-g);}`;
