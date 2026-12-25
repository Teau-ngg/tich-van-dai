// Lõi dựng hình: cảnh HDR → mây thể tích → lớp hiệu ứng → bloom, tia nắng → hậu kỳ
import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { U } from './shared.js';
import { clamp, damp } from './util.js';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

const COMP = /* glsl */`
uniform sampler2D tScene,tCloud,tVfx,tDepth,tAO;uniform mat4 uIVP;uniform vec3 uCam;uniform float uAO;
bool onStage(vec2 uv){float d=texture2D(tDepth,uv).r;if(d>=.99999)return false;vec4 w=uIVP*vec4(uv*2.-1.,d*2.-1.,1.);w/=w.w;return w.y>-5.&&dot(w.xz,w.xz)<900.;}
vec3 comp(vec2 uv){vec3 s=texture2D(tScene,uv).rgb;if(uAO>0.){float o=texture2D(tAO,uv).r,m=max(s.r,max(s.g,s.b));s*=mix(vec3(1.),mix(vec3(.10,.09,.16),vec3(1.),o),uAO*(1.-smoothstep(1.6,4.,m)));}if(!onStage(uv)){vec4 c=texture2D(tCloud,uv);s=s*(1.-c.a)+c.rgb;}
  vec4 v=texture2D(tVfx,uv);return min(s*(1.-clamp(v.a,0.,1.))+v.rgb,vec3(60.));}
`;

export class Engine {
  constructor(canvas, opts = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep });
    r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    this.maxDpr = 1.5; this.scale = 1; this.msaa = 4; this.cloudDiv = 3; this.quality = 2;
    this.fx = { exposure: 1, bloom: .55, ca: 0, vig: .32, grain: .02, ink: 0, flash: 0, sat: 1.08, radial: 0, radC: new THREE.Vector2(.5, .5), invert: 0, dof: 0, focus: 6, rays: .5, tint: new THREE.Color(1, 1, 1), lift: new THREE.Color(0, 0, 0), dim: 0 };
    this.tri = new THREE.Mesh(new THREE.BufferGeometry(), null); this.tri.frustumCulled = false;
    this.tri.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.tri.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.fsScene = new THREE.Scene(); this.fsScene.add(this.tri); this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.makeNoise(); this.makePasses(); this.W = this.H = 0; this.fps = 60; this.slow = 0; this.frame = 0;
  }
  draw(mat, rt, layer) { this.tri.material = mat; this.r.setRenderTarget(rt, layer); this.r.render(this.fsScene, this.fsCam); }

  makeNoise() {
    const r = this.r;
    // Nhiễu 2D lặp lại được: R fbm mềm, G ridge, B worley, A hạt mịn
    const n2 = new THREE.WebGLRenderTarget(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 4 });
    this.draw(pass(`varying vec2 vUv;${NOISE}
      float gn(vec2 p,float per){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
        #define Q(o) dot(h22(mod(i+o,per)+7.3)*2.-1.,f-o)
        return mix(mix(Q(vec2(0,0)),Q(vec2(1,0)),u.x),mix(Q(vec2(0,1)),Q(vec2(1,1)),u.x),u.y);}
      float wn(vec2 p,float per){vec2 i=floor(p),f=fract(p);float m=2.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 o=vec2(x,y),r=o+h22(mod(i+o,per)+3.1)-f;m=min(m,dot(r,r));}return sqrt(m);}
      void main(){float a=0.,b=0.,amp=.5,f=4.;for(int i=0;i<6;i++){float g=gn(vUv*f+float(i)*0.,f);a+=amp*g;b+=amp*(1.-abs(g)*2.2);amp*=.5;f*=2.;}
        float w=wn(vUv*8.,8.)*.6+wn(vUv*16.,16.)*.3+wn(vUv*32.,32.)*.1;float hi=gn(vUv*64.,64.)*.5+gn(vUv*128.,128.)*.35;
        gl_FragColor=vec4(a*.9+.5,b,w,hi+.5);}`), n2);
    U.tNoise.value = n2.texture; this.noise2 = n2;
    // Nhiễu 3D Perlin–Worley cho biển mây
    const N = 64, n3 = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false });
    Object.assign(n3.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const m = pass(`varying vec2 vUv;uniform float uZ;${NOISE}
      float gn(vec3 p,float per){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
        #define G(o) dot(h33(mod(i+o,per)+1.7)*2.-1.,f-o)
        return mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z);}
      float wn(vec3 p,float per){vec3 i=floor(p),f=fract(p);float m=2.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z),r=o+h33(mod(i+o,per)+5.3)-f;m=min(m,dot(r,r));}return 1.-min(sqrt(m),1.);}
      void main(){vec3 p=vec3(vUv,uZ);float pf=0.,a=.5,f=4.;for(int i=0;i<4;i++){pf+=a*gn(p*f,f);f*=2.;a*=.5;}pf=clamp(pf*1.1+.5,0.,1.);
        float w1=wn(p*4.,4.)*.62+wn(p*8.,8.)*.27+wn(p*16.,16.)*.11,w2=wn(p*8.,8.)*.62+wn(p*16.,16.)*.27+wn(p*24.,24.)*.11;
        gl_FragColor=vec4(clamp(mix(w1,1.,pf*.5)*pf*1.35,0.,1.),w1,w2,pf);}`, { uZ: { value: 0 } });
    for (let i = 0; i < N; i++) { m.uniforms.uZ.value = (i + .5) / N; this.draw(m, n3, i); }
    this.noise3 = n3; r.setRenderTarget(null);
  }

  makePasses() {
    const V2 = () => new THREE.Vector2(), T = () => ({ value: null });
    this.camU = { uIVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() } }; this.camM = { uVP: { value: new THREE.Matrix4() }, uIP: { value: new THREE.Matrix4() }, uPS: { value: V2() }, uUp: { value: new THREE.Vector4() } };
    this.texU = { tScene: T(), tCloud: T(), tVfx: T(), tDepth: U.tDepth, tAO: T(), uAO: { value: 1 } };
    // ---- Biển mây ----
    this.cloudU = {
      ...this.camU, tDepth: U.tDepth, tN3: { value: this.noise3.texture }, tNoise: U.tNoise, uTime: U.uTime, uSunDir: U.uSunDir, uFogCol: U.uFogCol, uFogSun: U.uFogSun, uRes: { value: V2() },
      uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uTop: { value: -9 }, uAmp: { value: 9 }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uSwirl: { value: 0 }, uFlashL: U.uFlashL, uSteps: { value: 44 }, uPxC: { value: V2() },
    };
    this.cloudMat = pass(/* glsl */`precision highp sampler3D;varying vec2 vUv;${NOISE}
      uniform sampler3D tN3;uniform sampler2D tDepth,tNoise;uniform mat4 uIVP;uniform vec3 uCam,uSunDir,uLit,uShade,uFogCol,uFogSun;uniform vec4 uHole;uniform float uTime,uTop,uAmp,uSwirl,uFlashL,uSteps;uniform vec2 uRes,uPxC;
      vec2 sw(vec2 q){float r=length(q);return rot(uSwirl*exp(-r*.006)*2.2)*q;}
      float topAt(vec2 q,float r){q=sw(q);vec2 w=vec2(uTime*.9,uTime*.35);
        float a=texture2D(tNoise,(q+w)*.0016).r,b=texture2D(tNoise,(q+w*1.6)*.0052+.3).r;
        float far=smoothstep(260.,1500.,r),nr=smoothstep(34.,150.,r);float bl=texture2D(tNoise,(q+w*1.3)*.0026+.61).b;
        float t=uTop-1.5+(a-.5)*uAmp*(1.6+nr*2.6+far*13.)+(b-.5)*uAmp*(1.3+nr*.6+far*2.)+(1.-smoothstep(.06,.52,bl))*uAmp*(.25+nr*1.05+far*1.2);
        float ed=length(q)-uHole.x;t-=uHole.y*exp(-ed*ed/(uHole.z*uHole.z+1.));t-=uHole.w*smoothstep(uHole.x,uHole.x*.4,length(q));
        return t;}
      float dens(vec3 p,float top,float r){float d=(top-p.y)*.2;if(d<=-.0)return 0.;
        vec3 q=vec3(sw(p.xz),p.y).xzy;vec3 w=vec3(uTime*.9,uTime*.12,uTime*.35);float lod=1.+r*.0022;
        float e=texture(tN3,(q+w)*.021/lod).g*.65+texture(tN3,(q+w*1.7)*.067/lod).b*.35;
        return clamp(d-(1.-e)*1.25,0.,1.);}
      void main(){
        float dz=texture2D(tDepth,vUv).r;vec4 w=uIVP*vec4(vUv*2.-1.,dz*2.-1.,1.);w/=w.w;
        if(dz<.99999&&w.y>-5.&&dot(w.xz,w.xz)<900.){bool ok=false;for(int k=0;k<24&&!ok;k++){float a=float(k)*.7854,rr=k<8?5.:k<16?12.:26.;vec2 q=vUv+vec2(cos(a),sin(a))*rr*uPxC;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;float d2=texture2D(tDepth,q).r;vec4 w2=uIVP*vec4(q*2.-1.,d2*2.-1.,1.);w2/=w2.w;if(d2>=.99999||w2.y<=-5.||dot(w2.xz,w2.xz)>=900.){dz=d2;w=w2;ok=true;}}if(!ok){gl_FragColor=vec4(0.);return;}}
        vec4 fw=uIVP*vec4(vUv*2.-1.,.9999,1.);fw/=fw.w;
        vec3 rd=normalize(fw.xyz-uCam);float tm=dz>=.99999||(w.y>-5.&&dot(w.xz,w.xz)<900.)?1e5:length(w.xyz-uCam);
        if(rd.y>.12){gl_FragColor=vec4(0);return;}
        float mu=max(dot(rd,uSunDir),0.),t0=28.;
        if(rd.y<0.)t0=max(t0,(uCam.y-(uTop+uAmp*3.1))/-rd.y);
        float jit=ign(gl_FragCoord.xy+fract(uTime*7.)*61.),T=1.;vec3 C=vec3(0);float N=uSteps,k=pow(2600./t0,1./N),t=t0*(1.+(k-1.)*jit);
        vec3 fogc=mix(uFogCol,uFogSun,pow(mu,5.));
        for(float i=0.;i<56.;i++){if(i>=N||t>tm||T<.015)break;vec3 p=uCam+rd*t;float dt=t*(k-1.);
          float r=length(p.xz);float hi=uTop+uAmp*(3.1+smoothstep(260.,1500.,r)*9.5);
          if(p.y<hi&&r>19.5){float top=topAt(p.xz,r),d=dens(p,top,r);
            if(d>.004){float ls=6.+r*.03;vec3 s1=p+uSunDir*ls,s2=p+uSunDir*ls*3.2;
              float o=dens(s1,topAt(s1.xz,length(s1.xz)),r)*1.1+dens(s2,topAt(s2.xz,length(s2.xz)),r)*1.7;
              float li=exp(-o*1.7)*(1.-exp(-d*5.))*1.45;float dep=clamp((top-p.y)/(uAmp*1.5),0.,1.);
              vec3 c=uShade*(1.30-dep*.85)+uLit*li*(.5+.42*pow(mu,3.)+.55*pow(mu,20.));c+=vec3(.55,.68,1.)*uFlashL*2.*li;
              float fo=1.-exp(-pow(t*.00085,1.35));c=mix(c,fogc,fo);
              float a=1.-exp(-d*min(dt,14.)*.42);C+=T*a*c;T*=1.-a;}}
          else if(p.y<-70.)break;
          t*=k;}
        float edge=smoothstep(.12,.05,rd.y);gl_FragColor=vec4(C*edge,(1.-T)*edge);}`, this.cloudU);
    this.blurMat = pass(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;void main(){vec4 c=texture2D(tA,vUv)*.2;vec2 p=uPx*1.05;for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture2D(tA,vUv+vec2(cos(a),sin(a))*p*(i%2==0?1.:1.5))*.1;}gl_FragColor=c;}`, { tA: T(), uPx: { value: V2() } });
    // ---- Bóng tiếp xúc (AO) ----
    this.aoMat = pass(`varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 uIP;uniform vec2 uPx,uPS;uniform vec4 uUp;${NOISE}
      vec3 vp(vec2 uv){vec4 c=uIP*vec4(uv*2.-1.,texture2D(tDepth,uv).r*2.-1.,1.);return c.xyz/c.w;}
      void main(){float d0=texture2D(tDepth,vUv).r;if(d0>.9999){gl_FragColor=vec4(1.,1e3,0.,1.);return;}vec3 P=vp(vUv);if(-P.z>90.){gl_FragColor=vec4(1.,-P.z,0.,1.);return;}
        vec3 a=vp(vUv+vec2(uPx.x,0.))-P,b=P-vp(vUv-vec2(uPx.x,0.)),c=vp(vUv+vec2(0.,uPx.y))-P,d=P-vp(vUv-vec2(0.,uPx.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));if(abs(dot(P,uUp.xyz)+uUp.w)<.035)N=uUp.xyz;
        float s0=0.,s1=0.,an=ign(gl_FragCoord.xy)*6.2832;for(int k=0;k<2;k++){float R=k==0?.30:1.05;vec2 rd=min(uPS*R/-P.z,vec2(.10));float s=0.;for(int i=0;i<6;i++){float f=(float(i)+.5)/6.,t=an+float(i)*2.4+float(k);vec3 v=vp(vUv+vec2(cos(t),sin(t))*sqrt(f)*rd)-P;float l=dot(v,v);s+=max(dot(v,N)-.016-.0030*-P.z,0.)/(l+.01*R)*(1.-smoothstep(R*R*.6,R*R*2.2,l));}if(k==0)s0=s*R;else s1=s*R;}
        float ao=clamp(1.-s0*.20,0.,1.)*clamp(1.-s1*.14,0.,1.);ao=mix(1.,ao,smoothstep(.7,2.6,-P.z));gl_FragColor=vec4(ao,-P.z,0.,1.);}`, { tDepth: U.tDepth, ...this.camM, uPx: { value: V2() } });
    this.aoBlur = pass(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;void main(){vec2 c=texture2D(tA,vUv).rg;float s=0.,W=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 q=texture2D(tA,vUv+vec2(x,y)*uPx*1.6).rg;float w=exp(-abs(q.g-c.g)*7./(1.+c.g*.25))*(1.-.18*float(x*x+y*y));s+=q.r*w;W+=w;}gl_FragColor=vec4(s/max(W,1e-3),c.g,0.,1.);}`, { tA: T(), uPx: { value: V2() } });
    // ---- Phản chiếu trên sàn (SSR) ----
    this.ssrU = { ...this.camU, ...this.camM, tDepth: U.tDepth, tNoise: U.tNoise, uWet: U.uWet, tA: T(), tFD: T(), uNF: U.uNF, uK: { value: 1 } };
    this.ssrMat = pass(`varying vec2 vUv;uniform sampler2D tDepth,tNoise,tA,tFD;uniform mat4 uIVP,uVP;uniform vec3 uCam;uniform vec2 uNF;uniform float uWet,uK;${NOISE}
      float lz(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
      void main(){gl_FragColor=vec4(0.);float d=texture2D(tDepth,vUv).r;if(d>=.99999)return;vec4 w=uIVP*vec4(vUv*2.-1.,d*2.-1.,1.);w/=w.w;if(abs(w.y)>.035||dot(w.xz,w.xz)>416.)return;
        vec3 V=normalize(w.xyz-uCam);vec4 f=texture2D(tFD,w.xz/41.+.5);float n=texture2D(tNoise,w.xz*.9).r,n1=texture2D(tNoise,w.xz*.11).r,n2=texture2D(tNoise,w.xz*3.1).a;
        float j=f.g*.2+(n-.5)*.05,pol=smoothstep(.01,.07,j)*smoothstep(.012,.03,f.a*.12)*smoothstep(.30,.62,n1*.6+n*.45);float pud=uWet*(1.-smoothstep(.40,.62,n1+(f.b-.5)*.25));float gl=mix(.30*pol+.05,1.,max(pud,uWet*.45));
        vec2 nx=vec2(n2-.5,texture2D(tNoise,w.zx*3.1+.4).a-.5)*mix(.085,.012,pud);vec3 N=normalize(vec3(nx.x,1.,nx.y)),R=reflect(V,N);R.y=abs(R.y);
        float t=.05+.05*ign(gl_FragCoord.xy),pt=0.,hit=0.;vec2 uv=vUv;for(int i=0;i<18;i++){vec4 q=uVP*vec4(w.xyz+R*t,1.);if(q.w<.05)break;uv=q.xy/q.w*.5+.5;if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)break;float zs=lz(texture2D(tDepth,uv).r),dz=q.w-zs;if(dz>.0&&dz<.35+t*.22){vec4 hw=uIVP*vec4(uv*2.-1.,texture2D(tDepth,uv).r*2.-1.,1.);if(hw.y/hw.w<.05){pt=t;t*=1.34;continue;}float a=pt,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;vec4 q2=uVP*vec4(w.xyz+R*m,1.);vec2 u2=q2.xy/q2.w*.5+.5;if(q2.w>lz(texture2D(tDepth,u2).r)){b=m;uv=u2;}else a=m;}hit=1.;t=b;break;}pt=t;t*=1.34;}
        if(hit<.5){vec4 q=uVP*vec4(uCam+R*4000.,1.);if(q.w<=0.)return;uv=q.xy/q.w*.5+.5;if(uv.x<0.||uv.x>1.||uv.y<0.)return;uv.y=min(uv.y,.995);t=14.;hit=.8;}
        vec2 e=smoothstep(vec2(0.),vec2(.09),uv)*smoothstep(vec2(0.),vec2(.06),1.-uv);float ed=e.x*max(e.y,.35);float lod=mix(clamp(log2(1.+t*2.6),0.,4.2),clamp(t*.12,0.,1.6),pud);
        vec3 c=textureLod(tA,uv,lod).rgb;c=min(c,vec3(7.));float fr=.045+.955*pow(1.-clamp(dot(-V,N),0.,1.),4.2);float k=fr*gl*ed*hit*uK;gl_FragColor=vec4(c*k,k);}`, this.ssrU);
    // ---- Bloom ----
    this.preMat = pass(`varying vec2 vUv;uniform vec2 uPx;${COMP}
      vec3 k(vec3 c){return c/(1.+max(c.r,max(c.g,c.b))*.25);}
      void main(){vec3 c=k(comp(vUv+uPx*vec2(-.5,-.5)))+k(comp(vUv+uPx*vec2(.5,-.5)))+k(comp(vUv+uPx*vec2(-.5,.5)))+k(comp(vUv+uPx*vec2(.5,.5)));c*=.25;
        c=c/max(1.-max(c.r,max(c.g,c.b))*.25,.02);gl_FragColor=vec4(c,1);}`, { ...this.texU, ...this.camU, uPx: { value: V2() } });
    this.downMat = pass(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;uniform float uT;
      void main(){vec2 p=uPx;vec3 c=texture2D(tA,vUv).rgb*.5;c+=(texture2D(tA,vUv+p*vec2(-1,-1)).rgb+texture2D(tA,vUv+p*vec2(1,-1)).rgb+texture2D(tA,vUv+p*vec2(-1,1)).rgb+texture2D(tA,vUv+p*vec2(1,1)).rgb)*.125;
        if(uT>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uT*.55,uT*1.9,l);}gl_FragColor=vec4(c,1);}`, { tA: T(), uPx: { value: V2() }, uT: { value: 0 } });
    this.upMat = pass(`varying vec2 vUv;uniform sampler2D tA,tB;uniform vec2 uPx;uniform float uK;
      void main(){vec2 p=uPx;vec3 c=texture2D(tB,vUv).rgb*4.;c+=2.*(texture2D(tB,vUv+vec2(p.x,0)).rgb+texture2D(tB,vUv-vec2(p.x,0)).rgb+texture2D(tB,vUv+vec2(0,p.y)).rgb+texture2D(tB,vUv-vec2(0,p.y)).rgb);
        c+=texture2D(tB,vUv+p).rgb+texture2D(tB,vUv-p).rgb+texture2D(tB,vUv+vec2(p.x,-p.y)).rgb+texture2D(tB,vUv+vec2(-p.x,p.y)).rgb;gl_FragColor=vec4(texture2D(tA,vUv).rgb+c/16.*uK,1);}`, { tA: T(), tB: T(), uPx: { value: V2() }, uK: { value: 1 } });
    // ---- Tia nắng ----
    this.rayMat = pass(`varying vec2 vUv;uniform sampler2D tA,tDepth,tCloud;uniform vec2 uC;uniform float uI,uAsp;${NOISE}
      void main(){if(uI<=0.){gl_FragColor=vec4(0);return;}vec2 d=(uC-vUv);float s=0.,w=1.,W=0.;float j=ign(gl_FragCoord.xy);vec2 st=d/26.;vec2 p=vUv+st*j;
        for(int i=0;i<26;i++){float z=step(.99999,texture2D(tDepth,p).r)*(1.-texture2D(tCloud,p).a*.8);vec2 q=(p-uC)*vec2(uAsp,1.);z*=smoothstep(.75,.0,length(q));s+=z*w;W+=w;w*=.955;p+=st;}
        gl_FragColor=vec4(vec3(s/W*uI),1);}`, { tA: T(), tDepth: U.tDepth, tCloud: this.texU.tCloud, uC: { value: V2() }, uI: { value: 0 }, uAsp: { value: 1 } });
    // ---- Hậu kỳ cuối ----
    this.outU = {
      ...this.texU, ...this.camU, tBloom: T(), tRays: T(), tDist: T(), tHalf: T(), uRes: U.uRes, uTime: U.uTime, uSunCol: U.uSunCol, uNF: U.uNF, uExp: { value: 1 }, uBloom: { value: .5 }, uCA: { value: 0 }, uVig: { value: .3 }, uGrain: { value: .03 }, uInk: { value: 0 }, uFlash: { value: 0 }, uSat: { value: 1 },
      uRadial: { value: 0 }, uRC: { value: V2() }, uInv: { value: 0 }, uDof: { value: 0 }, uFocus: { value: 6 }, uTint: { value: new THREE.Color(1, 1, 1) }, uLift: { value: new THREE.Color(0, 0, 0) }, uDim: { value: 0 }, uAsp: { value: 1 }, tSSR: T(), uCon: { value: .5 },
    };
    this.outMat = pass(`varying vec2 vUv;uniform sampler2D tBloom,tRays,tDist,tHalf,tSSR;uniform float uCon;uniform vec2 uRes,uRC,uNF;uniform vec3 uSunCol,uTint,uLift;uniform float uTime,uExp,uBloom,uCA,uVig,uGrain,uInk,uFlash,uSat,uRadial,uInv,uDof,uFocus,uDim,uAsp;${NOISE}${COMP}
      float lz(vec2 uv){float d=texture2D(tDepth,uv).r;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
      vec3 aces(vec3 x){x*=.72;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 uv=vUv;vec2 off=(texture2D(tDist,uv).rg-texture2D(tDist,uv).ba);uv=clamp(uv+off*.09,vec2(.001),vec2(.999));
        vec3 c;
        if(uCA>.0005){vec2 d=(uv-.5)*uCA;c=vec3(comp(uv-d).r,comp(uv).g,comp(uv+d).b);}else c=comp(uv);
        {float d=texture2D(tDepth,uv).r;if(d<.99999){vec4 w=uIVP*vec4(uv*2.-1.,d*2.-1.,1.);w/=w.w;if(abs(w.y)<.04&&dot(w.xz,w.xz)<420.){vec4 r=texture2D(tSSR,uv);vec4 v=texture2D(tVfx,uv);float o=1.-clamp(v.a,0.,1.);c=c*(1.-r.a*.55*o)+r.rgb*o;}}}
        if(uDof>.01){float z=lz(uv);float co=clamp(abs(z-uFocus)/max(uFocus,1.)*1.1-.18,0.,1.)*uDof;if(co>.02){vec3 b=vec3(0);float W=0.;for(int i=0;i<14;i++){float fi=float(i),a=fi*2.4,r=sqrt((fi+.5)/14.)*co*.011;vec2 o=vec2(cos(a)/uAsp,sin(a))*r;float zz=lz(uv+o);float w=zz<z-.6*uFocus*.3?.15:1.;b+=texture2D(tHalf,uv+o).rgb*w;W+=w;}c=mix(c,b/W,smoothstep(.02,.25,co));}}
        if(uRadial>.002){vec2 d=(uRC-uv)*uRadial;float j=ign(gl_FragCoord.xy);vec3 b=vec3(0);for(int i=0;i<10;i++)b+=texture2D(tHalf,uv+d*(float(i)+j)*.1).rgb;c=mix(c,b*.1,min(.62,uRadial*14.));}
        c+=texture2D(tBloom,uv).rgb*uBloom;c+=texture2D(tRays,uv).r*uSunCol*.16;
        c*=uExp*uTint;c=c*(1.-uDim);
        c=aces(c);float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uSat);
        c=c+uLift*(1.-c)*(1.-l);c=mix(c,c*c*(3.-2.*c),uCon);
        if(uInk>.001){float e=0.;vec2 px=1.6/uRes;float z=lz(uv);e=abs(lz(uv+vec2(px.x,0))-z)+abs(lz(uv+vec2(0,px.y))-z);e=smoothstep(.12,.9,e/z*6.);
          float paper=.93+.07*fbm(uv*vec2(uAsp,1.)*90.);float ink=smoothstep(.04,.75,l);vec3 g=mix(vec3(.09,.1,.13),vec3(.93,.91,.86),ink)*paper;g*=1.-e*.75;c=mix(c,g,uInk*(1.-smoothstep(.55,1.,max(c.r,max(c.g,c.b))-l+.0)*.8));}
        if(uInv>.001){float s=smoothstep(.34,.4,l);c=mix(c,vec3(1.-s),uInv);}
        c=mix(c,vec3(1.,.985,.95),clamp(uFlash,0.,1.));
        vec2 q=(vUv-.5)*vec2(mix(1.,uAsp,.35),1.);c*=1.-uVig*smoothstep(.25,1.05,length(q)*1.35);
        c=pow(max(c,0.),vec3(1./2.2));gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`, this.outU);
    this.aaMat = pass(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;uniform float uTime,uGrain,uSharp;${NOISE}
      void main(){vec4 M=texture2D(tA,vUv);vec4 n=texture2D(tA,vUv+vec2(0.,uPx.y)),s=texture2D(tA,vUv-vec2(0.,uPx.y)),e=texture2D(tA,vUv+vec2(uPx.x,0.)),w=texture2D(tA,vUv-vec2(uPx.x,0.));float mn=min(M.a,min(min(n.a,s.a),min(e.a,w.a))),mx=max(M.a,max(max(n.a,s.a),max(e.a,w.a))),R=mx-mn;vec3 c=M.rgb;
        if(R>max(.045,mx*.125)){float nw=texture2D(tA,vUv+vec2(-uPx.x,uPx.y)).a,ne=texture2D(tA,vUv+uPx).a,sw=texture2D(tA,vUv-uPx).a,se=texture2D(tA,vUv+vec2(uPx.x,-uPx.y)).a;float H=abs(nw+sw-2.*w.a)+2.*abs(n.a+s.a-2.*M.a)+abs(ne+se-2.*e.a),Vv=abs(nw+ne-2.*n.a)+2.*abs(w.a+e.a-2.*M.a)+abs(sw+se-2.*s.a);bool hz=H>=Vv;
          float l1=hz?s.a:w.a,l2=hz?n.a:e.a,g1=abs(l1-M.a),g2=abs(l2-M.a);bool st=g1>=g2;float gs=.25*max(g1,g2),sl=hz?uPx.y:uPx.x,la=0.;if(st){sl=-sl;la=.5*(l1+M.a);}else la=.5*(l2+M.a);vec2 uv=vUv;if(hz)uv.y+=sl*.5;else uv.x+=sl*.5;vec2 o=hz?vec2(uPx.x,0.):vec2(0.,uPx.y),a=uv-o,b=uv+o;float ea=0.,eb=0.;bool da=false,db=false;float q=1.;
          for(int i=0;i<9;i++){if(!da){ea=texture2D(tA,a).a-la;da=abs(ea)>=gs;}if(!db){eb=texture2D(tA,b).a-la;db=abs(eb)>=gs;}if(da&&db)break;q=i<3?1.:i<6?2.:4.;if(!da)a-=o*q;if(!db)b+=o*q;}
          float A=hz?vUv.x-a.x:vUv.y-a.y,B=hz?b.x-vUv.x:b.y-vUv.y;bool nr=A<B;float D=min(A,B),po=-D/(A+B)+.5;bool ok=((nr?ea:eb)<0.)!=(M.a<la);float f=ok?po:0.;float av=(2.*(n.a+s.a+e.a+w.a)+nw+ne+sw+se)/12.,sp=clamp(abs(av-M.a)/R,0.,1.);sp=(-2.*sp+3.)*sp*sp;f=max(f,sp*sp*.6);vec2 u=vUv;if(hz)u.y+=f*sl;else u.x+=f*sl;c=texture2D(tA,u).rgb;}
        else{vec3 bl=(n.rgb+s.rgb+e.rgb+w.rgb)*.25;vec3 lo=min(M.rgb,min(min(n.rgb,s.rgb),min(e.rgb,w.rgb))),hi=max(M.rgb,max(max(n.rgb,s.rgb),max(e.rgb,w.rgb)));c=clamp(M.rgb+(M.rgb-bl)*uSharp,lo-.02,hi+.02);}
        c+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*uGrain;gl_FragColor=vec4(c,1.);}`, { tA: T(), uPx: { value: V2() }, uTime: U.uTime, uGrain: { value: .02 }, uSharp: { value: .55 } });
    this.copyDist = null;
  }

  setQuality(q, auto = false) { // 0 nhẹ, 1 vừa, 2 cao, 3 tối đa. auto: giữ hiệu ứng mức vừa, còn độ nét tăng dần tới khi máy vừa đủ sức
    this.quality = q; this.auto = auto; this.msaa = q >= 2 ? 4 : 0; this.maxDpr = auto ? 2 : [1, 1.15, 1.6, 2][q]; this.cloudDiv = [5, 3, 2.5, 2.5][q]; this.cloudU.uSteps.value = [26, 40, 50, 56][q]; this.shadowSize = [1024, 1536, 2048, 3072][q]; this.W = 0;
    const native = Math.min(window.devicePixelRatio || 1, this.maxDpr), s0 = auto ? Math.min(1, 1.15 / native) : 1; this.slot = { menu: { s: s0, top: 1, t: 0 }, fight: { s: s0, top: 1, t: 0 } }; this.mode = 'menu'; this.scale = s0; this.slow = 0; this.frame = 0;
  }
  setMode(m) { if (this.mode === m) return; const o = this.slot[this.mode]; o.s = this.scale; this.mode = m; const n = this.slot[m]; if (this.auto && m === 'fight' && !n.used) { n.used = true; n.s = Math.max(Math.min(1, 1.15 / Math.min(window.devicePixelRatio || 1, this.maxDpr)) * .9, o.s * .86); } this.scale = n.s; this.slow = 0; this.frame = 0; } // sảnh và trận nhớ riêng, vì trong trận nặng hơn
  resize(w, h) {
    const pr = Math.min(window.devicePixelRatio || 1, this.maxDpr) * this.scale;
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    this.r.setPixelRatio(1); this.r.setSize(W, H, false); U.uRes.value.set(W, H);
    for (const k of ['rtAO', 'rtAOb', 'rtSSR', 'rtLdr', 'rtScene', 'rtVfx', 'rtCloud', 'rtCloudA', 'rtDist', 'rtRays']) this[k]?.dispose(); this.mips?.forEach(m => { m.a.dispose(); m.b.dispose(); });
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rtScene = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, depthTexture: dt, samples: this.msaa });
    const vk = this.quality ? Math.min(1, 1300 / H) : .5, cd = Math.max(this.cloudDiv, H / 430), hk = Math.min(.5, 760 / H), hw = Math.max(2, Math.round(W * hk)), hh = Math.max(2, Math.round(H * hk)); this.rtVfx = new THREE.WebGLRenderTarget(Math.round(W * vk), Math.round(H * vk), o);
    U.uVRes.value.set(this.rtVfx.width, this.rtVfx.height);
    this.rtCloud = new THREE.WebGLRenderTarget(Math.ceil(W / cd), Math.ceil(H / cd), o);
    this.rtCloudA = this.rtCloud.clone();
    this.rtDist = new THREE.WebGLRenderTarget(hw, hh, o); this.rtRays = new THREE.WebGLRenderTarget(hw >> 1, hh >> 1, o);
    this.rtAO = new THREE.WebGLRenderTarget(hw, hh, o); this.rtAOb = this.rtAO.clone(); this.rtSSR = new THREE.WebGLRenderTarget(hw, hh, o); this.rtLdr = new THREE.WebGLRenderTarget(W, H, { ...o, type: THREE.UnsignedByteType });
    this.mips = []; let mw = hw, mh = hh; for (let i = 0; i < 7 && mw > 6 && mh > 6; i++) { this.mips.push({ w: mw, h: mh, a: new THREE.WebGLRenderTarget(mw, mh, i ? o : { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), b: new THREE.WebGLRenderTarget(mw, mh, o) }); mw >>= 1; mh >>= 1; }
    U.tDepth.value = dt; this.texU.tScene.value = this.rtScene.texture; this.texU.tCloud.value = this.rtCloud.texture; this.texU.tVfx.value = this.rtVfx.texture; this.texU.tAO.value = this.rtAOb.texture; this.cloudU.uPxC.value.set(1 / this.rtCloud.width, 1 / this.rtCloud.height);
  }
  autoScale(dt) { // giữ nhịp hình: đuối thì hạ độ nét, dư sức thì nâng dần tới độ phân giải thật của màn hình
    this.fps = damp(this.fps, 1 / Math.max(dt, .002), 2, dt); this.frame++; if (this.noAuto || this.frame < 30) return;
    // tần số quét của màn hình: nhịp nhanh nhất giữ được qua nhiều khung liền nhau
    const h = this.hist || (this.hist = []); h.push(dt); if (h.length > 24) h.shift(); if (h.length === 24) { const m = [...h].sort((x, y) => x - y)[5], z = Math.round(1 / m); if (z > (this.hz || 0) && z < 400) this.hz = z; }
    const hz = this.hz || 60, S = this.slot[this.mode], low = this.auto ? .5 / Math.min(window.devicePixelRatio || 1, this.maxDpr) * 1.1 : this.quality === 3 ? .45 : .6; if (!this.goal && this.frame > 90) this.goal = hz > 80 && this.fps > hz * .9 ? hz : Math.min(60, hz); const g = this.goal || Math.min(60, hz); S.t += dt;
    this.slow = this.fps < g * .91 ? this.slow + dt * (this.fps < g * .7 ? 2 : 1) : this.fps > g * .965 ? Math.min(this.slow, 0) - dt : this.slow * .98;
    if (this.slow > 1.2 && this.scale > low) { const k = clamp(Math.sqrt(this.fps / g) * .97, .74, .94); S.miss = S.t; this.scale = Math.max(low, this.scale * k); S.top = Math.min(S.top, this.scale * 1.03); this.slow = 0; this.frame = 0; if (this.goal > 80 && this.scale < .75 / Math.min(window.devicePixelRatio || 1, this.maxDpr)) this.goal = 60; return; }
    // nâng: ngoài sảnh thử nhanh từng nấc, trong trận chỉ thử khi đã êm lâu; nấc nào từng bị giật thì chừa lại
    const wait = this.mode === 'menu' ? 1.1 : 9; if (this.slow < -wait && this.scale < 1) { if (S.miss !== undefined && S.t - S.miss > 90) { S.top = 1; S.miss = undefined; } const n = Math.min(1, S.top, this.scale * (this.mode === 'menu' ? 1.13 : 1.07)); if (n > this.scale * 1.02) { this.scale = n; this.frame = 0; } this.slow = 0; }
  }
  render(scene, vfx, dist, cam) {
    const skip = this.skip || {};
    const r = this.r, f = this.fx; r.info.reset();
    cam.updateMatrixWorld(); this.camU.uIVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert(); this.camU.uCam.value.setFromMatrixPosition(cam.matrixWorld); this.camM.uVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse); this.camM.uIP.value.copy(cam.projectionMatrixInverse); { const e = cam.matrixWorldInverse.elements; this.camM.uUp.value.set(e[4], e[5], e[6], cam.position.y); } this.camM.uPS.value.set(cam.projectionMatrix.elements[0] * .5, cam.projectionMatrix.elements[5] * .5); const hq = this.quality > 0, hao = hq && !skip.ao, hss = hq && !skip.ssr; U.uNF.value.set(cam.near, cam.far);
    r.setRenderTarget(this.rtScene); r.setClearColor(0, 1); r.clear(true, true, false); r.render(scene, cam);
    this.texU.uAO.value = hao ? 1 : 0; if (hao) { this.aoMat.uniforms.uPx.value.set(1 / this.W, 1 / this.H); this.draw(this.aoMat, this.rtAO); this.aoBlur.uniforms.tA.value = this.rtAO.texture; this.aoBlur.uniforms.uPx.value.set(1 / this.rtAO.width, 1 / this.rtAO.height); this.draw(this.aoBlur, this.rtAOb); }
    this.draw(this.cloudMat, this.rtCloudA); this.blurMat.uniforms.tA.value = this.rtCloudA.texture; this.blurMat.uniforms.uPx.value.set(1 / this.rtCloud.width, 1 / this.rtCloud.height); this.draw(this.blurMat, this.rtCloud);
    r.setRenderTarget(this.rtVfx); r.setClearColor(0, 0); r.clear(true, false, false); r.render(vfx, cam);
    r.setRenderTarget(this.rtDist); r.clear(true, false, false); if (dist.children.some(c => c.visible)) r.render(dist, cam);
    // bloom
    const M = this.mips; this.preMat.uniforms.uPx.value.set(1 / this.W, 1 / this.H); this.draw(this.preMat, M[0].a);
    if (hss && this.floorD) { this.ssrU.tFD.value = this.floorD; this.ssrU.tA.value = M[0].a.texture; this.draw(this.ssrMat, this.rtSSR); } else { r.setRenderTarget(this.rtSSR); r.clear(true, false, false); }
    const d = this.downMat.uniforms; for (let i = 1; i < M.length; i++) { d.tA.value = M[i - 1].a.texture; d.uPx.value.set(1 / M[i - 1].w, 1 / M[i - 1].h); d.uT.value = i === 1 ? 1.15 : 0; this.draw(this.downMat, M[i].a); }
    const u = this.upMat.uniforms; let last = M[M.length - 1].a; for (let i = M.length - 2; i >= 1; i--) { u.tA.value = M[i].a.texture; u.tB.value = last.texture; u.uPx.value.set(1 / M[i + 1].w, 1 / M[i + 1].h); u.uK.value = .95; this.draw(this.upMat, M[i].b); last = M[i].b; }
    // tia nắng
    const s = new THREE.Vector3().copy(U.uSunDir.value).multiplyScalar(3000).add(cam.position).project(cam), fw = cam.getWorldDirection(new THREE.Vector3()).dot(U.uSunDir.value);
    this.rayMat.uniforms.uC.value.set(s.x * .5 + .5, s.y * .5 + .5); this.rayMat.uniforms.uAsp.value = this.W / this.H; this.rayMat.uniforms.uI.value = fw > .1 ? f.rays * clamp((fw - .1) * 1.6) : 0; this.draw(this.rayMat, this.rtRays);
    // hậu kỳ
    const o = this.outU; o.tBloom.value = last.texture; o.tRays.value = this.rtRays.texture; o.tDist.value = this.rtDist.texture; o.tHalf.value = M[0].a.texture; o.uAsp.value = this.W / this.H;
    o.uExp.value = f.exposure; o.uBloom.value = f.bloom; o.uCA.value = f.ca; o.uVig.value = f.vig; o.uGrain.value = f.grain; o.uInk.value = f.ink; o.uFlash.value = f.flash; o.uSat.value = f.sat; o.uRadial.value = f.radial; o.uRC.value.copy(f.radC); o.uInv.value = f.invert; o.uDof.value = f.dof; o.uFocus.value = f.focus; o.uTint.value.copy(f.tint); o.uLift.value.copy(f.lift); o.uDim.value = f.dim;
    o.tSSR.value = this.rtSSR.texture; o.uCon.value = f.contrast ?? .5; this.draw(this.outMat, this.rtLdr); const a = this.aaMat.uniforms; a.tA.value = this.rtLdr.texture; a.uPx.value.set(1 / this.W, 1 / this.H); a.uGrain.value = f.grain; a.uSharp.value = f.sharp ?? .55; this.draw(this.aaMat, null);
  }
}
