// Tịch Vân Đài: đấu đài đá trên đỉnh núi giữa biển mây
import * as THREE from 'three';
import { U, std } from './shared.js';
import { NOISE } from './glsl.js';
import { rng, noise3, ridge3, fbm3, lerp, clamp, smooth, TAU, damp } from './util.js';
import { merge, xf, cbox, lathe, grid, tube, roof, paint } from './geo.js';

export const R_ARENA = 18.2;

// Sàn đài lưu dưới dạng trường khoảng cách nên nét chạm luôn sắc dù nhìn gần. R: nét khảm, G: khe đá, B: mã phiến, A: vết nứt
function bakeFloor(eng) {
  const S = 2048, D = new THREE.WebGLRenderTarget(S, S, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  eng.draw(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', uniforms: { tNoise: U.tNoise }, depthTest: false, depthWrite: false, fragmentShader: /* glsl */`varying vec2 vUv;uniform sampler2D tNoise;${NOISE}
    const float PI=3.14159265;float J=.2,C=1.,ID=.5;
    float cap(vec2 p,vec2 a,vec2 b,float r0,float r1){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h)-mix(r0,r1,h);}
    float tri(vec2 p,vec2 a,vec2 b,vec2 c){vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);float s=sign(e0.x*e2.y-e0.y*e2.x);vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));return -sqrt(d.x)*sign(d.y);}
    float star(vec2 p,float r,float n,float m){float an=PI/n,en=PI/m;vec2 ac=vec2(cos(an),sin(an)),ec=vec2(cos(en),sin(en));float bn=mod(atan(p.x,p.y)+an,2.*an)-an;p=length(p)*vec2(cos(bn),abs(sin(bn)));p-=r*ac;p+=ec*clamp(-dot(p,ec),0.,r*ac.y/ec.y);return length(p)*sign(p.x);}
    float bird(vec2 p){ // chim bay, mỏ dài, mào ngả sau
      float d=cap(p,vec2(-.30,.0),vec2(.16,.02),.045,.085);d=min(d,cap(p,vec2(.16,.03),vec2(.36,.12),.05,.036));d=min(d,length(p-vec2(.38,.125))-.052);d=min(d,cap(p,vec2(.40,.125),vec2(.74,.085),.028,.004));d=min(d,cap(p,vec2(.35,.16),vec2(.12,.25),.020,.004));
      d=min(d,tri(p,vec2(.12,.03),vec2(-.14,.03),vec2(-.30,.40)));d=min(d,tri(p,vec2(.10,-.02),vec2(-.13,-.02),vec2(-.20,-.34)));d=min(d,tri(p,vec2(-.26,.02),vec2(-.68,.13),vec2(-.60,-.02)));d=min(d,tri(p,vec2(-.26,.0),vec2(-.62,-.05),vec2(-.52,-.15)));
      float v=min(abs(cap(p,vec2(-.02,.05),vec2(-.24,.33),0.,0.)),abs(cap(p,vec2(-.03,-.05),vec2(-.18,-.28),0.,0.)));d=max(d,.012-v);d=max(d,.016-length(p-vec2(.39,.13)));return d;}
    void line(float d,float w){C=min(C,abs(d)-w);}
    void slab(float r,float a,float r0,float r1,float n,float o){float s=(a/(2.*PI)+.5)*n+o,c=floor(s),f=fract(s);ID=h21(vec2(mod(c,n),r0*7.3+1.7));J=min(min(r-r0,r1-r),min(f,1.-f)/n*2.*PI*r);}
    vec3 vor(vec2 x){vec2 n=floor(x),f=fract(x),mg,mr;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return vec3(md,mr);}
    void main(){vec2 p=(vUv-.5)*41.;float r=length(p),a=atan(p.y,p.x),T=a/(2.*PI)+.5;
      if(r<2.0){J=min(.2,2.-r);ID=.62;C=star(p,1.46,14.,8.3);float an=PI/14.,bn=mod(atan(p.x,p.y),2.*an)-an;vec2 q=r*vec2(sin(bn),cos(bn));for(int k=0;k<3;k++){float o=float(k)*.115;C=min(C,max(abs(q.y-abs(q.x)*2.1-(.86+o))/2.33-.009,abs(q.x)-.21*(r-.55)));}C=max(C,-(abs(r-.40)-.012));C=max(C,-(length(p)-.10));C=min(C,length(p)-.07);line(r-1.55,.013);line(r-1.88,.022);float s=(fract(T*56.)-.5)/56.*2.*PI*r;C=min(C,length(vec2(s,r-1.715))-.036);}
      else if(r<2.7){J=min(r-2.,2.7-r);ID=.4;float n=28.,s=(fract(T*n)-.5)/n*2.*PI*r;vec2 q=vec2(s,r-2.35);C=min(abs(length(q)-.165)-.014,length(q)-.055);float w=2.*PI*r/n;vec2 e=vec2(s-w*.5,r-2.35);C=min(C,cap(e,vec2(-w*.5+.10,.135),vec2(w*.5-.10,-.135),.012,.012));line(r-2.09,.012);line(r-2.61,.012);}
      else if(r<4.1)slab(r,a,2.7,4.1,16.,0.);else if(r<5.4)slab(r,a,4.1,5.4,22.,.5);
      else if(r<7.0){J=min(r-5.4,7.-r);ID=.45;float n=16.,s=(fract(T*n)-.5)/n*2.*PI*6.2;C=bird(vec2(s,r-6.17)/1.42)*1.42;line(r-5.52,.014);line(r-6.88,.014);float c=(fract(T*150.)-.5)/150.*2.*PI*r;C=min(C,max(abs(c)-.022,abs(r-6.77)-.058));C=min(C,max(abs(c)-.018,abs(r-5.62)-.05));}
      else if(r<8.4)slab(r,a,7.,8.4,32.,0.);else if(r<9.8)slab(r,a,8.4,9.8,38.,.5);else if(r<11.2)slab(r,a,9.8,11.2,44.,0.);
      else if(r<12.3){J=min(r-11.2,12.3-r);ID=.5;float n=40.,s=(fract(T*n)-.5)/n*2.*PI*r,k=2.*PI*n;float y=r-11.75;for(int i=0;i<2;i++){float ph=T*k+float(i)*PI;C=min(C,abs(y-.19*sin(ph))/sqrt(1.+pow(.19*n/r*cos(ph),2.))-.020);}vec2 q=vec2(s,y);C=min(C,min(length(q-vec2(0.,.0))-.045,1.));line(y+.44,.016);line(y-.44,.016);line(y+.36,.008);line(y-.36,.008);}
      else if(r<13.7)slab(r,a,12.3,13.7,52.,.5);else if(r<15.1)slab(r,a,13.7,15.1,58.,0.);else if(r<16.5)slab(r,a,15.1,16.5,62.,.5);else if(r<18.){slab(r,a,16.5,18.,68.,0.);}
      else if(r<18.7){J=min(r-18.,18.7-r);ID=.42;float s=(fract(T*190.)-.5)/190.*2.*PI*r;float z=abs(fract(T*95.)-.5)*2.;C=abs(r-18.35-(z-.5)*.30)*.62-.020;line(r-18.1,.014);line(r-18.6,.014);}
      else slab(r,a,18.7,20.6,60.,.5);
      vec4 n1=texture2D(tNoise,p*.045);vec2 wp=p+vec2(texture2D(tNoise,p*.19).r,texture2D(tNoise,p.yx*.19+.3).r)*.9;float k1=vor(wp*.40).x/.40+(1.-smoothstep(.50,.62,n1.r))*.16,k2=vor(wp*1.25+9.).x/1.25+(1.-smoothstep(.57,.66,n1.r))*.16;
      gl_FragColor=vec4(clamp(C/.2+.5,0.,1.),clamp(J/.2,0.,1.),ID,clamp(min(k1,k2)/.12,0.,1.));}` }), D);
  return D.texture;
}
const FLOOR = { // độ cao, màu, độ nhám của sàn tính ngay khi vẽ
  fPars: `uniform sampler2D tFD;uniform vec3 uGlow;uniform vec4 uPulse;vec4 fD,fN;float fJ,fC,fK,pud,inl,fF;
    float fHt(vec2 p){vec4 t=texture2D(tFD,p/41.+.5);float a=texture2D(tNoise,p*.9).r-.5,b=(texture2D(tNoise,p*3.7).a-.5)*fF;float j=t.g*.2+a*.05+b*.014,k=t.a*.12+b*.010;return smoothstep(.004,.05,j)*.030-.007*smoothstep(.005,-.005,(t.r-.5)*.2)-.017*smoothstep(.020,.0,k)+a*.015+b*.0042+t.b*.010;}
    float rip(vec2 p){float s=0.;for(int k=0;k<2;k++){vec2 q=p*(2.1+float(k)*1.3)+float(k)*7.7;vec2 i=floor(q),f=fract(q)-.5;float h=h21(i+float(k)*3.);float tt=uTime*(.9+h*.5)+h*7.,t=fract(tt);vec2 o=(h22(i+floor(tt))-.5)*.5;float d=length(f-o);s+=sin((d-t*.45)*48.)*(1.-smoothstep(.0,.09,abs(d-t*.45)))*(1.-t);}return s;}`,
  fColor: `vec2 fp=vWPos.xz;float fz=length(vWPos-cameraPosition);fF=1.-smoothstep(5.,17.,fz);fD=texture2D(tFD,fp/41.+.5);fN=vec4(texture2D(tNoise,fp*.045).r,texture2D(tNoise,fp*.19).r,texture2D(tNoise,fp*.9).r,texture2D(tNoise,fp*3.7).a);float fv=texture2D(tNoise,fp*.33+.2).g,fw=texture2D(tNoise,fp*1.9).b;
    fJ=fD.g*.2+(fN.b-.5)*.05+(fN.a-.5)*.014*fF;fC=(fD.r-.5)*.2;fK=fD.a*.12+(fN.a-.5)*.010*fF;float aa=max(fwidth(fC),.0015);inl=(1.-smoothstep(-aa,aa,fC))*smoothstep(.34,.44,fN.g*.5+fN.b*.5);
    vec3 st=mix(vec3(.060,.068,.085),vec3(.150,.152,.160),clamp(fD.b*.55+fN.r*.75-.18,0.,1.));st*=.62+.55*fN.b+.35*(fN.a-.5)*fF+.25*fN.g;st=mix(st,vec3(.165,.128,.098),smoothstep(.48,.72,fN.r)*.55);st+=vec3(.050,.052,.056)*smoothstep(.60,.80,fv)*fF;st+=vec3(.10)*step(.80,fN.a)*fF*.35;st*=.78+.30*fw;
    float gv=(1.-smoothstep(.0,.045,fJ))*mix(1.,.42,smoothstep(8.,24.,fz));float ms=smoothstep(.30,.75,gv+(fN.g-.5)*1.1)*smoothstep(.47,.60,fN.r);st*=1.-gv*.72;st=mix(st,mix(vec3(.030,.048,.018),vec3(.085,.105,.032),fN.a),ms*.85);st*=1.-.75*(1.-smoothstep(.0,.018,fK));st*=1.-.5*(1.-smoothstep(.0,.030,abs(fC)))*(1.-inl);
    float pat=smoothstep(.45,.66,fN.g*.6+fN.b*.4);st=mix(st,mix(vec3(.46,.265,.095),vec3(.115,.215,.170),pat*.75)*(.65+.6*fN.b),inl);pud=uWet*(1.-smoothstep(.40,.62,fN.r+(fD.b-.5)*.25));diffuseColor.rgb*=st*(1.-uWet*.38);`,
  fRough: 'roughnessFactor=mix(.92,.40,smoothstep(.01,.07,fJ)*smoothstep(.30,.62,fN.r*.6+fN.b*.45));roughnessFactor=mix(roughnessFactor,.36+.25*fN.a,inl);roughnessFactor=mix(roughnessFactor,.24,uWet*.75);roughnessFactor=mix(roughnessFactor,.05,pud);',
  fMetal: 'metalnessFactor=inl*(.92-.5*smoothstep(.45,.66,fN.g*.6+fN.b*.4));',
  fNormal: 'float fe=max(.007,fz*.0011);float h0=fHt(fp),h1=fHt(fp+vec2(fe,0.)),h2=fHt(fp+vec2(0.,fe));vec2 ng=-vec2(h1-h0,h2-h0)/fe*(1.-pud)*mix(.22,1.,fF);float rp=uWet>.02?rip(fp)*.10*uWet:0.;normal=normalize((viewMatrix*vec4(normalize(vec3(ng.x+rp,1.,ng.y+rp)),0.)).xyz);',
  fEnd: `float fr=length(fp);float wv=uPulse.w>0.?exp(-pow((length(fp-uPulse.xy)-uPulse.z)*.9,2.))*uPulse.w:0.;outgoingLight+=uGlow*inl*(1.2+.5*sin(fr*1.6-uTime*4.))+uGlow*inl*wv*7.+uGlow*wv*.10+uGlow*(1.-smoothstep(.0,.05,abs(fC)))*.05;{float lm=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));outgoingLight*=1./(1.+max(lm-.75,0.)*.75);}outgoingLight*=mix(1.,.6,smoothstep(18.4,20.4,fr));`,
};

// Vật liệu đá núi: vân tầng, rêu, chi tiết nhiễu ba mặt
const ROCK = {
  fPars: `vec4 tri(vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(tNoise,p.zy*s)*w.x+texture2D(tNoise,p.xz*s)*w.y+texture2D(tNoise,p.xy*s)*w.z;}vec4 rk1,rk2,rk3;vec3 gN;float rh;uniform float uMoss,uTexS;uniform vec3 uRockA,uRockB;`,
  fColor: `gN=inverseTransformDirection(normalize(vNormal),viewMatrix);vec3 rp=vWPos;rk1=tri(rp,gN,.022*uTexS);rk2=tri(rp*vec3(1.,.42,1.),gN,.12*uTexS);rk3=tri(rp,gN,.62*uTexS);
    float layer=rp.y*.16*uTexS+rk1.r*2.6+rk2.r*.35,bd=abs(fract(layer)-.5)*2.,crk=smoothstep(.16,.0,abs(rk2.g-.05))*.7+smoothstep(.10,.0,1.-bd)*.6;
    rh=rk2.g*.55+rk3.g*.22+rk3.r*.18-crk*.30;
    vec3 rc=mix(uRockA,uRockB,smoothstep(.32,.70,rk1.r*.55+rk2.r*.55));rc=mix(rc,rc*vec3(1.18,1.02,.84),smoothstep(.45,.7,rk1.b));rc*=.50+.62*smoothstep(-.35,.75,rk2.g)+.30*rk3.r;rc*=1.-.55*clamp(crk,0.,1.);rc*=mix(1.,.62,smoothstep(.52,.72,rk1.g*.5+.5)*(1.-abs(gN.y)));
    float ms=smoothstep(.22,.62,gN.y+(rk2.r-.5)*1.1+(rk1.r-.5)*.8)*uMoss;vec3 gc=mix(vec3(.020,.045,.016),vec3(.125,.150,.040),clamp(rk3.r*.9+rk2.b*.35-.1,0.,1.));rc=mix(rc,gc,ms);diffuseColor.rgb*=rc*(1.-uWet*.35);`,
  fNormal: 'normal=bumpN(normal,-vViewPosition,rh*.85/uTexS);',
};
export const rockMat = (a, b, moss = 1, ts = 1, extra = {}) => std({ color: 0xffffff, ...extra }, { ...ROCK, key: 'rock', uniforms: { uRockA: { value: new THREE.Color(a) }, uRockB: { value: new THREE.Color(b) }, uMoss: { value: moss }, uTexS: { value: ts } } }, THREE.MeshLambertMaterial);
// Đá đẽo / gỗ / ngói có màu đỉnh
const PROP = {
  fPars: 'vec4 pk;', fColor: 'pk=texture2D(tNoise,vWPos.xz*.21+vWPos.y*vec2(.13,.29))*.5+texture2D(tNoise,vec2(vWPos.x+vWPos.z,vWPos.y)*.6)*.5;diffuseColor.rgb*=.55+.85*pk.r;diffuseColor.rgb*=1.-.3*smoothstep(.55,.8,pk.b);',
  fRough: 'roughnessFactor=clamp(roughnessFactor+(pk.r-.5)*.3-uWet*.4,.12,1.);diffuseColor.rgb*=1.-uWet*.3;', fNormal: 'normal=bumpN(normal,-vViewPosition,pk.r*.035);',
};
const propMat = (o = {}) => std({ vertexColors: true, roughness: .82, ...o }, { ...PROP, key: 'prop' });

export function peak(R, H, seed, { seg = 72, rings = 60, top = .55, rough = 1, plate = 0, inv = 0 } = {}) {
  return grid(seg, rings, (u, v) => {
    const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
    let y, r; if (plate) { y = -(v ** 1.35) * H; r = R * (1 + .10 * v + .55 * v * v); } // bệ dưới đấu đài
    else if (inv) { const t = v; y = t < .16 ? 0 : -(((t - .16) / .84) ** 1.25) * H; r = t < .16 ? R * (t / .16) : R * (1 - ((t - .16) / .84) ** 1.7) ** .8; } // đảo nổi: đáy nhọn
    else { const t = v; y = -H * (t ** 1.2); const q = t * 9 + noise3(ca * 1.3 + seed, t * 3, sa * 1.3) * 2.4, st = Math.floor(q) + smooth(.62, 1, q - Math.floor(q)); r = R * (Math.min(1, t / .045) ** .5 * (.62 + .055 * st) + .25 * t); }
    const k = 1 / R, n = ridge3(ca * 1.9 + seed, y * k * .16, sa * 1.9 + seed * 1.7, 5), m = fbm3(ca * 3.1 + seed * 2, y * k * 1.1, sa * 3.1, 3); const am = plate ? smooth(.0, .12, v) : inv ? smooth(.1, .3, v) : smooth(0, .1, v);
    const cw = u * 9 + fbm3(ca * 1.2 + seed, y * k * .5, sa * 1.2, 2) * 2.2, cf = cw - Math.floor(cw), ch = Math.sin(Math.floor(cw) * 12.9 + seed * 3.1) * .5 + .5, col = Math.pow(Math.abs(cf - .5) * 2, 5), stp = .5 + .5 * Math.sin((y * k * 1.7 + ch * 6) * 2.2);
    r *= 1 + (n * .34 + m * .34) * rough * am * (plate ? .55 : 1) - (inv ? 0 : (.13 * col + .10 * ch * stp) * am * rough * (plate ? .5 : 1)); if (!plate) y += (fbm3(ca * r * k * 1.4 + seed, seed, sa * r * k * 1.4, 3)) * R * (inv ? .16 : .55) * (inv ? 1 - v : 1 - v * .8);
    return [ca * r, y, -sa * r];
  }, true);
}

function pagoda(lv, w, c1 = '#3d4a56', c2 = '#6b2b1f') { // lầu nhiều tầng mái cong
  const o = [], rf = []; let y = 0, k = w; o.push(xf(cbox(w * 2.5, .5, w * 2.5, .1), { p: [0, .25, 0], c: '#77716a' })); y = .5;
  for (let i = 0; i < lv; i++) {
    const h = k * .95; o.push(xf(cbox(k * 1.25, h, k * 1.25, .05), { p: [0, y + h / 2, 0], c: '#8d7455' }));
    for (const a of [-1, 1]) for (const b of [-1, 1]) { o.push(xf(new THREE.CylinderGeometry(k * .06, k * .07, h, 8), { p: [a * k * .78, y + h / 2, b * k * .78], c: c2 })); o.push(xf(cbox(k * .34, h * .62, .06, .01), { p: [a * k * .3, y + h * .45, b * k * .635], c: '#3a1f16' }), xf(cbox(.06, h * .62, k * .34, .01), { p: [b * k * .635, y + h * .45, a * k * .3], c: '#3a1f16' })); }
    o.push(xf(cbox(k * 1.75, k * .1, k * 1.75, .02), { p: [0, y + h, 0], c: c2 })); rf.push(xf(roof(4, k * 1.62, k * .62, k * .3, 8, i === lv - 1 ? .02 : .42), { p: [0, y + h + k * .03, 0], c: c1 })); y += h + k * (i === lv - 1 ? .62 : .36); k *= .8;
  }
  o.push(xf(lathe([[0, 0], [.16 * w, .02], [.1 * w, .12 * w], [.15 * w, .24 * w], [.05 * w, .36 * w], [.07 * w, .5 * w], [0, .8 * w]], 10), { p: [0, y - .1, 0], c: '#c8a24a' })); return [...o, ...rf];
}

function gate() { // cổng đài
  const o = [], P = '#6d6862', W = '#5b241a', G = '#b8924a';
  for (const s of [-1, 1]) {
    o.push(xf(cbox(1.7, .7, 1.7, .12), { p: [s * 4, .35, 0], c: P }), xf(cbox(1.3, .35, 1.3, .08), { p: [s * 4, .85, 0], c: P }), xf(new THREE.CylinderGeometry(.42, .47, 7, 20), { p: [s * 4, 4.4, 0], c: W }), xf(lathe([[.48, 0], [.55, .06], [.55, .2], [.48, .26]], 20), { p: [s * 4, 1.4, 0], c: G }), xf(lathe([[.44, 0], [.5, .05], [.5, .16], [.44, .22]], 20), { p: [s * 4, 6.7, 0], c: G }));
    o.push(xf(cbox(1, .5, 1, .08), { p: [s * 6.9, .25, 0], c: P }), xf(new THREE.CylinderGeometry(.29, .33, 5, 16), { p: [s * 6.9, 2.9, 0], c: W })); o.push(xf(cbox(3.2, .42, .4, .05), { p: [s * 5.6, 4.9, 0], c: W }), xf(cbox(3, .16, .3, .03), { p: [s * 5.6, 4.35, 0], c: G }));
    o.push(xf(roofBar(4.1, 1.5, .8), { p: [s * 6.1, 5.35, 0], c: '#33454c' }));
  }
  o.push(xf(cbox(9.6, .62, .56, .06), { p: [0, 6.1, 0], c: W }), xf(cbox(9.2, .22, .42, .04), { p: [0, 5.45, 0], c: G }), xf(cbox(3.3, 1.35, .3, .05), { p: [0, 7.15, 0], c: '#1c2a33' }), xf(cbox(3.55, 1.6, .2, .05), { p: [0, 7.15, -.05], c: G }), xf(cbox(9.8, .4, .7, .05), { p: [0, 8.1, 0], c: W }));
  for (let i = -4; i <= 4; i++) o.push(xf(cbox(.3, .42, 1.15, .05), { p: [i * 1.08, 8.45, 0], c: i & 1 ? '#2f5a57' : '#7b3020' })); o.push(xf(roofBar(12, 2.5, 1.35), { p: [0, 8.65, 0], c: '#33454c' })); return o;
}
function roofBar(L, D, H) { // mái dài hai dốc, đầu đao cong
  const f = grid(40, 14, (u, v) => { const x = (u - .5) * 2, s = v * 2 - 1, e = Math.abs(x), t = Math.abs(s); return [x * L * .5 * (1 + .1 * t * t), H * (1 - t) ** 1.5 + .55 * e ** 5 * (.35 + .65 * t), -s * D * (1 + .1 * e ** 4)]; });
  const rg = tube([[-L * .52, H + .62, 0], [-L * .36, H + .12, 0], [0, H + .04, 0], [L * .36, H + .12, 0], [L * .52, H + .62, 0]], [.05, .13, .13, .13, .05], 8, 30); const b = f.clone(); b.scale(1, 1, 1); const ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } b.translate(0, -.09, 0); b.computeVertexNormals(); return merge([f, b, rg]);
}

function leafTex(kind) { // vẽ chùm lá bằng canvas
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(kind.length * 31);
  if (kind === 'pine') { g.lineCap = 'round'; for (let k = 0; k < 9; k++) { const cx = 128 + (r() - .5) * 120, cy = 150 + (r() - .5) * 90; for (let i = 0; i < 70; i++) { const a = -Math.PI * (.02 + .96 * r()), l = 34 + r() * 40; g.strokeStyle = `hsl(${88 + r() * 50},${26 + r() * 22}%,${14 + r() * 24}%)`; g.lineWidth = 1.8 + r() * 1.4; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * l * .6, cy + Math.sin(a) * l * .7, cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke(); } } }
  else if (kind === 'maple') { for (let i = 0; i < 120; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * .85, s = 9 + r() * 10; g.save(); g.translate(x, y); g.rotate(r() * TAU); const hh = r(); g.fillStyle = `hsl(${hh < .7 ? 2 + r() * 16 : 22 + r() * 18},${52 + r() * 24}%,${hh < .7 ? 20 + r() * 24 : 34 + r() * 20}%)`; g.beginPath(); for (let k = 0; k < 10; k++) { const an = k / 10 * TAU, rr = k & 1 ? s * .42 : s; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.fill(); g.restore(); } }
  else { // cây nhỏ trên núi xa
    g.fillStyle = '#1b1410'; g.fillRect(122, 150, 11, 106); g.lineCap = 'round'; const L = [[128, 66, 46], [92, 104, 48], [166, 112, 52], [118, 138, 56], [70, 150, 40], [186, 160, 40], [140, 176, 50]]; for (const [cx, cy, w] of L) for (let i = 0; i < 210; i++) { const a = r() * TAU, d = Math.sqrt(r()), x = cx + Math.cos(a) * d * w, y = cy + Math.sin(a) * d * w * .52, up = 1 - (y - cy + w * .5) / w; g.strokeStyle = `hsl(${72 + r() * 46},${24 + r() * 22}%,${7 + up * 15 + r() * 9}%)`; g.lineWidth = 2 + r() * 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 13, y - 3 - r() * 9); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function foliage(map, list, size, shadow = true) { // list: [x,y,z,nx,ny,nz,scale]
  const g = new THREE.PlaneGeometry(1, 1), m = std({ map, alphaTest: .42, side: THREE.DoubleSide }, {
    key: 'leaf', vPars: 'attribute vec3 iN;attribute float iR;', vNormal: 'objectNormal=normalize(iN);', vMain: `vec3 ip=instanceMatrix[3].xyz;float sw=sin(uTime*1.7+ip.x*.6+ip.z*.4)+.5*sin(uTime*4.1+ip.y*2.);transformed+=vec3(.03,.02,.02)*sw*length(uWind);`,
    fEnd: 'float bt=pow(max(dot(normalize(vWPos-cameraPosition),uSunDir),0.),3.);outgoingLight+=diffuseColor.rgb*uSunCol*(.10+.30*bt);',
  }, THREE.MeshLambertMaterial); m.defaultAttributeValues = undefined;
  const im = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), r = rng(5), N = new Float32Array(list.length * 3), Rr = new Float32Array(list.length);
  list.forEach((p, i) => { e.set((r() - .5) * 1.1 - .35, r() * TAU, (r() - .5) * .8); q.setFromEuler(e); const s = size * p[6] * (.75 + r() * .5); im.setMatrixAt(i, M.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(s, s, s))); N.set([p[3], p[4], p[5]], i * 3); Rr[i] = r(); });
  g.setAttribute('iN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('iR', new THREE.InstancedBufferAttribute(Rr, 1)); im.castShadow = shadow; im.receiveShadow = false; if (shadow) im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42 }); im.frustumCulled = false; return im;
}

export class Arena {
  constructor(eng, scene, vfx) {
    this.eng = eng; this.scene = scene; this.vfx = vfx; this.uGlow = { value: new THREE.Color(0, 0, 0) }; this.uPulse = { value: new THREE.Vector4(0, 0, 0, 0) }; this.wet = 0; this.wetTo = 0; this.lanterns = []; this.islands = []; this.fade = [];
  }
  async build(tick) {
    const { scene, eng } = this, r = rng(21); const tex = bakeFloor(eng); await tick?.();
    // --- Sàn ---
    const floorMat = std({ color: 0xffffff, roughness: .8 }, { ...FLOOR, uniforms: { tFD: { value: tex }, uGlow: this.uGlow, uPulse: this.uPulse }, key: 'floor' }); eng.floorD = tex;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(20.4, 96), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); this.floor = floor;
    // --- Bệ đá, lan can, cột ---
    const S = [], ST = '#7d776f', S2 = '#69645e';
    S.push(xf(lathe([[20.35, 0], [20.75, 0], [20.75, -.34], [21.5, -.34], [21.5, -.7], [22.3, -.7], [22.3, -1.15], [23.4, -1.15], [23.4, -2.2]].map(p => p).reverse(), 96), { c: S2 }));
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, br = r(); if (Math.abs(Math.sin(a) * 21) < 4.6 && Math.cos(a) < 0) continue; const h = br < .2 ? .35 + r() * .3 : 1.02, x = Math.sin(a) * 21.1, z = Math.cos(a) * 21.1; S.push(xf(cbox(.26, h, .26, .04), { p: [x, h / 2 - .34, z], r: [0, a, br < .2 ? (r() - .5) * .3 : 0], c: ST })); if (h > 1) S.push(xf(lathe([[0, .3], [.08, .27], [.13, .18], [.1, .08], [.13, .03], [.13, 0]].reverse(), 10), { p: [x, .67, z], c: ST })); if (r() > .28) { const b = (i + .5) / 48 * TAU, rr = 21.1 * Math.cos(Math.PI / 48); S.push(xf(cbox(2.55, .13, .13, .03), { p: [Math.sin(b) * rr, .48, Math.cos(b) * rr], r: [0, b, (r() < .15 ? .16 : 0)], c: ST }), xf(cbox(2.5, .3, .08, .02), { p: [Math.sin(b) * rr, .1, Math.cos(b) * rr], r: [0, b, 0], c: S2 })); } }
    const PH = [6.6, 7.2, 2.4, 6.9, 3.6, 7.2, 6.8, 4.6]; this.pillars = [];
    for (let i = 0; i < 8; i++) { // tám trụ lớn quanh đài
      const a = (i + .5) / 8 * TAU, x = Math.sin(a) * 24.6, z = Math.cos(a) * 24.6, h = PH[i], full = h > 6; S.push(xf(cbox(2.6, 1.4, 2.6, .16), { p: [x, -1.5, z], r: [0, a, 0], c: S2 }), xf(lathe([[1.05, 0], [1.05, .3], [.86, .42], [.92, .56], [.78, .7]], 24), { p: [x, -.8, z], c: ST }));
      const g = grid(28, 24, (u, v) => { const an = u * TAU, tw = Math.sin(an * 2 + v * h * 1.5) * .5 + .5, broke = full ? 0 : v > .96 ? noise3(Math.cos(an) * 2 + i, 3, Math.sin(an) * 2) * .9 : 0; const rr = .68 * (1 - .06 * v) + .055 * smooth(.62, .95, tw) - .02 * smooth(.3, .1, tw); return [Math.cos(an) * rr, v * h + broke, -Math.sin(an) * rr]; }, true); S.push(xf(g, { p: [x, -.1, z], c: ST }));
      if (full) { S.push(xf(lathe([[.7, 0], [.95, .16], [.95, .34], [.75, .42]], 24), { p: [x, h - .1, z], c: ST }), xf(cbox(1.7, .28, 1.7, .06), { p: [x, h + .44, z], r: [0, a, 0], c: S2 })); this.lanterns.push([x, h + 1.05, z]); S.push(xf(lathe([[.5, 0], [.5, .1], [.38, .16]], 6), { p: [x, h + .58, z], c: S2 }), xf(roof(6, .85, .42, .16, 4, .05), { p: [x, h + 1.5, z], c: '#3a4348' })); for (let k = 0; k < 6; k++) { const b = k / 6 * TAU + .52; S.push(xf(cbox(.07, .72, .07, .01), { p: [x + Math.sin(b) * .4, h + 1.05, z + Math.cos(b) * .4], c: S2 })); } }
      else { const g2 = xf(new THREE.CylinderGeometry(.66, .68, 2.6, 20, 1), { r: [Math.PI / 2, a + 1.1, 0], p: [x + Math.cos(a) * 2.2, -.35, z - Math.sin(a) * 2.2], c: ST }); S.push(g2); }
    }
    for (const s of [-1, 1]) { const x = s * 5.6, z = 20.2; S.push(xf(cbox(.95, .3, .95, .06), { p: [x, .15, z], c: ST }), xf(lathe([[.2, 0], [.15, .5], [.2, 1]], 8), { p: [x, .3, z], c: ST }), xf(cbox(.72, .14, .72, .03), { p: [x, 1.35, z], c: ST }), xf(roof(4, .72, .36, .14, 4, .05), { p: [x, 1.95, z], c: S2 })); for (const a of [-1, 1]) for (const b of [-1, 1]) S.push(xf(cbox(.09, .55, .09, .01), { p: [x + a * .24, 1.68, z + b * .24], c: ST })); this.lanterns.push([x, 1.66, z]); }
    const prop = propMat(); const stone = new THREE.Mesh(merge(S), prop); stone.castShadow = stone.receiveShadow = true; scene.add(stone);
    const gt = new THREE.Mesh(merge(gate()), propMat({ roughness: .62 })); gt.position.set(0, -.7, -25.6); gt.scale.setScalar(1.12); gt.castShadow = gt.receiveShadow = true; scene.add(gt);
    // lư hương đồng
    const bz = '#8a6a35', D = [xf(lathe([[0, .55], [.55, .6], [.86, .9], [.95, 1.3], [.88, 1.62], [1.02, 1.7], [1.02, 1.8], [.84, 1.78], [.78, 1.4], [0, 1.2]], 28), { c: bz })]; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; D.push(xf(tube([[0, .8, .5], [0, .5, .74], [0, .2, .7], [0, 0, .8]], [.16, .13, .1, .13], 8, 12), { r: [0, a, 0], c: bz })); } for (const s of [-1, 1]) D.push(xf(new THREE.TorusGeometry(.24, .06, 8, 18), { p: [s * .95, 1.98, 0], r: [0, Math.PI / 2, 0], c: bz }));
    const ding = new THREE.Mesh(merge(D), std({ vertexColors: true, metalness: .85, roughness: .45 }, { ...PROP, key: 'prop' })); ding.position.set(9.5, -.72, -21.8); ding.scale.setScalar(1.15); ding.castShadow = true; scene.add(ding); this.dingPos = new THREE.Vector3(9.5, 1.4, -21.8);
    await tick?.();
    // --- Núi đá ---
    const rk = rockMat('#56555a', '#a0968a', 1), base = new THREE.Mesh(peak(23.2, 78, 3.3, { seg: 150, rings: 70, plate: 1 }), rk); base.position.y = -1.6; base.receiveShadow = true; scene.add(base);
    const far = rockMat('#4a4c55', '#a89c8e', 1.2, .34), trees = [], G = [];
    const PK = [[-104,-118,15,92,2],[112,-150,17,104,4],[-62,-232,13,112,7],[176,-92,20,96,9],[-168,-214,24,150,12],[70,-268,15,138,15],[-214,-66,24,112,18],[-126,96,19,84,20],[138,104,21,92,22],[232,18,24,128,25],[26,212,26,132,28],[-236,120,30,140,31],[-292,-262,40,218,33],[262,-226,34,214,36],[150,-400,36,250,39],[-40,-440,30,206,42],[-128,-178,9,98,45],[136,-196,8,120,47],[204,-150,10,130,49],[-84,-164,7,74,51]];
    this.peaks = PK;
    for (const [x, z, R, H, s] of PK) { const top = H * .62 - 14; const near = Math.hypot(x, z) < 215, g = peak(R, H + 40, s, { seg: near ? 108 : 68, rings: near ? 80 : 44 }); G.push(xf(g, { p: [x, top, z] })); const P = g.attributes.position, N = g.attributes.normal; let c = 0; for (let k = 0; k < 2200 && c < 54 + R * 1.3; k++) { const i = Math.floor(r() * P.count); if (N.getY(i) > .30 && P.getY(i) > 2) { trees.push([P.getX(i), P.getY(i) + 2.4, P.getZ(i), N.getX(i) * .5, .8, N.getZ(i) * .5, .75 + r() * .7]); c++; } } }
    scene.add(new THREE.Mesh(merge(G), far)); const ft = foliage(leafTex('tree'), trees.flatMap(t => [t, [...t]]), 7, false); ft.material.alphaTest = .3; { const M = new THREE.Matrix4(), q = new THREE.Quaternion(); trees.flatMap(t => [t, t]).forEach((t, i) => { q.setFromEuler(new THREE.Euler(0, (i & 1) * Math.PI / 2 + i, 0)); const s = 5.6 * t[6]; ft.setMatrixAt(i, M.compose(new THREE.Vector3(t[0], t[1], t[2]), q, new THREE.Vector3(s * .8, s, s))); }); } scene.add(ft);
    await tick?.();
    // lầu trên các đỉnh gần
    const PG = []; for (const [i, lv, w] of [[0, 3, 2.9], [3, 2, 3], [1, 4, 3.1], [7, 2, 3]]) { const [x, z, , H] = PK[i]; pagoda(lv, w).forEach(g => PG.push(xf(g, { r: [0, .5 * i, 0], p: [x, H * .62 - 14.4, z] }))); }
    const pg = new THREE.Mesh(merge(PG), propMat({ roughness: .7 })); scene.add(pg);
    // --- Đảo nổi ---
    for (const [x, y, z, R, s] of [[-50, 26, -98, 8, 51], [66, 44, -170, 13, 57], [-170, 66, -260, 22, 63]]) { const g = new THREE.Group(), m = new THREE.Mesh(peak(R, R * 1.9, s, { seg: 64, rings: 44, inv: 1 }), far); g.add(m); const t = []; for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * .8; t.push([Math.cos(a) * d, 2.4, Math.sin(a) * d, 0, 1, 0, .6 + r() * .5]); } const f = foliage(leafTex('tree'), t, 4.4, false); g.add(f); const p = new THREE.Mesh(merge(pagoda(2, R * .15)), pg.material); p.position.y = .3; g.add(p); g.position.set(x, y, z); scene.add(g); this.islands.push({ g, y, R, s }); }
    // --- Tùng cổ và phong đỏ ---
    const bark = std({ color: '#4a3526' }, { ...ROCK, key: 'rock', uniforms: { uRockA: { value: new THREE.Color('#4b372a') }, uRockB: { value: new THREE.Color('#8a6a50') }, uMoss: { value: .6 }, uTexS: { value: 3 } } }, THREE.MeshLambertMaterial), W = [], pads = [], red = [];
    const T = (o, pts, rad, seg = 10) => { const M = new THREE.Matrix4().makeRotationY(o[3]).setPosition(o[0], o[1], o[2]), g = tube(pts, rad, seg, 26); g.applyMatrix4(M); W.push(g); return p => new THREE.Vector3(...p).applyMatrix4(M); };
    const pad = (arr, c, rx, ry, n) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()), h = r(); arr.push([c.x + Math.cos(a) * d * rx, c.y + (h - .3) * ry * (1.1 - d * .8), c.z + Math.sin(a) * d * rx, Math.cos(a) * d * .8, .45 + h, Math.sin(a) * d * .8, 1]); } };
    { const o = [-18.6, -1.2, -15.6, .72]; let f = T(o, [[0, -1, 0], [.2, 1.4, .3], [-.5, 3, .9], [.4, 4.6, 1.9], [1.7, 5.8, 2.7], [2.6, 7.2, 2.9]], [.75, .52, .43, .36, .24, .08]); const br = [[[-.4, 3, .9], [-1.9, 3.7, .7], [-3.2, 3.9, 1.2]], [[.3, 4.4, 1.8], [-.6, 5.5, 2.8], [-1.6, 5.9, 4]], [[.5, 4.7, 2], [2.2, 4.8, 3.7], [3.6, 4.6, 5.4], [5, 4.9, 6.4]], [[1.8, 5.9, 2.7], [3.4, 6.4, 2.1], [4.8, 6.3, 2.6]], [[2.2, 6.6, 2.8], [1.7, 7.5, 3.8], [1.1, 7.8, 4.8]]]; br.forEach(b => T(o, b, [.21, .14, .05], 7)); for (const c of [[-3.2, 4.1, 1.2], [-1.9, 3.9, .7], [-1.7, 6.1, 4], [-.4, 5.7, 2.9], [3.5, 4.9, 5.2], [5, 5.1, 6.4], [2.2, 5, 3.7], [4.8, 6.5, 2.6], [3.3, 6.7, 2.1], [2.7, 7.5, 2.9], [1.1, 8, 4.8]]) pad(pads, f(c), 1.45 + r() * .5, .75, 70); }
    { const o = [18.4, -1.1, -13.8, 2.4]; let f = T(o, [[0, -1, 0], [-.1, 1.1, .2], [.4, 2.4, .5], [.2, 3.8, 1.2], [.7, 5.2, 1.5]], [.55, .4, .33, .24, .06]); const br = [[[.3, 2.4, .5], [1.6, 3.5, .2], [2.6, 4.5, .4]], [[.2, 3, .8], [-1.1, 4, 1.5], [-2, 4.9, 2.1]], [[.2, 3.8, 1.2], [.9, 4.4, 2.6], [1.1, 5, 3.7]], [[.4, 4.4, 1.3], [-.4, 5.5, .6], [-.8, 6.1, .1]]]; br.forEach(b => T(o, b, [.17, .11, .03], 7)); for (const c of [[2.6, 4.8, .4], [1.6, 4.1, .2], [-2, 5.2, 2.1], [-1, 4.6, 1.5], [1.1, 5.3, 3.7], [.8, 5, 2.6], [-.8, 6.4, .1], [.7, 6, 1.5], [.2, 5.4, 1.2]]) pad(red, f(c), 1.4 + r() * .4, 1.5, 78); this.mapleAt = f([.4, 5, 1.4]); }
    const wood = new THREE.Mesh(merge(W), bark); wood.castShadow = wood.receiveShadow = true; scene.add(wood, foliage(leafTex('pine'), pads, 1.35), foliage(leafTex('maple'), red, 1.15));
    { // cỏ và lá dại ven mép đài
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = rng(77); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = 64 + (q() - .5) * 74, h = 40 + q() * 76, b = (q() - .5) * 46; g.strokeStyle = `hsl(${50 + q() * 52},${32 + q() * 26}%,${22 + q() * 30}%)`; g.lineWidth = 1.6 + q() * 2; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * .3, 128 - h * .6, x + b, 128 - h); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const L = []; for (let i = 0; i < 620; i++) { const a = q() * TAU, d = q() < .75 ? 20.5 + q() * .95 : 18.9 + q() * 1.5; if (Math.abs(Math.sin(a) * d) < 4.4 && Math.cos(a) < 0) continue; if (noise3(Math.sin(a) * 4, 2, Math.cos(a) * 4) < -.06) continue; const y = d > 20.4 ? -.05 : 0, s = d > 20.4 ? .30 + q() * .42 : .16 + q() * .18; L.push([Math.sin(a) * d, y + s * .42, Math.cos(a) * d, 0, 1, 0, s, q()]); }
      const f = foliage(t, L, 1, false), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); L.forEach((p, i) => { Q.setFromEuler(new THREE.Euler(0, p[7] * TAU, 0)); f.setMatrixAt(i, M.compose(new THREE.Vector3(p[0], p[1], p[2]), Q, new THREE.Vector3(p[6] * 1.15, p[6], p[6]))); }); f.material.alphaTest = .3; f.receiveShadow = true; scene.add(f); }
    { // lụa đỏ và đèn lồng treo giữa các trụ cao
      const L = [], R = []; const hang = (a, b, n) => { for (let i = 1; i < n; i++) { const u = i / n, x = lerp(a[0], b[0], u), z = lerp(a[2], b[2], u), y = lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * 1.5; L.push([x, y - .42, z]); } R.push(tube(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * 1.5, lerp(a[2], b[2], u)]; }), [.018, .018], 5, 30)); };
      const pt = i => { const a = (i + .5) / 8 * TAU; return [Math.sin(a) * 24.6, PH[i] - .4, Math.cos(a) * 24.6]; }; hang(pt(0), pt(1), 6); hang(pt(5), pt(6), 6); hang([-4.6, 6.5, -25.6], pt(5).map((v, i) => v + (i === 1 ? 0 : 0)), 5); scene.add(new THREE.Mesh(merge(R).translate(0, 0, 0), std({ color: '#2a1a12' }, {}, THREE.MeshLambertMaterial)));
      const lt = merge(L.flatMap(p => [xf(lathe([[.05, .30], [.16, .24], [.225, .1], [.225, -.08], [.16, -.22], [.05, -.28]].reverse(), 12), { p, c: '#d8361c' }), xf(new THREE.CylinderGeometry(.06, .06, .05, 8), { p: [p[0], p[1] + .32, p[2]], c: '#c9963a' }), xf(new THREE.CylinderGeometry(.06, .06, .05, 8), { p: [p[0], p[1] - .30, p[2]], c: '#c9963a' }), xf(new THREE.CylinderGeometry(.012, .03, .34, 6), { p: [p[0], p[1] - .5, p[2]], c: '#b32a18' })])); this.lanternM = std({ vertexColors: true }, { key: 'lan', fEnd: 'outgoingLight+=diffuseColor.rgb*vec3(1.7,1.1,.7)*step(.5,diffuseColor.r)*step(diffuseColor.g,.2);' }, THREE.MeshLambertMaterial); scene.add(new THREE.Mesh(lt, this.lanternM)); }
    // cờ vải, lửa đèn, thác nước
    this.lamp = std({ color: '#2a1206', emissive: '#ff9a3c', emissiveIntensity: 5.5, roughness: 1 }); const lg = this.lanterns.map(p => xf(new THREE.SphereGeometry(.21, 12, 8), { p, s: [1, 1.2, 1] })); scene.add(new THREE.Mesh(merge(lg), this.lamp));
    const bn = std({ color: '#7e2418', roughness: .9, side: THREE.DoubleSide }, { key: 'banner', vMain: 'float fy=1.-uv.y;transformed.z+=sin(uTime*2.6+uv.y*5.+uv.x*2.+position.x)*.22*fy*(.4+length(uWind)*.6);transformed.x+=sin(uTime*1.3+uv.y*2.)*.12*fy;', fPars: '', fColor: 'vec2 bu=vMapUv;' , fEnd: '' });
    bn.onBeforeCompile = null; this.banner = null;
    floor.renderOrder = 4; for (const o of scene.children) if (o !== floor && !o.renderOrder && (o.isMesh || o.isGroup)) { const mt = o.material; o.renderOrder = o.isInstancedMesh ? 5 : mt === far || o.isGroup ? 8 : mt === rk ? 6 : 2; if (o.isGroup) o.traverse(q => { q.renderOrder = 8; }); }
    { // đàn hạc: thân trắng, chót cánh đen, vỗ cánh trong shader
      const P = [], C = [], F = []; const T = (a, b, c, col, f) => { for (const [p, q] of [[a, f[0]], [b, f[1]], [c, f[2]]]) { P.push(...p); C.push(...col); F.push(q); } }; const W = [.86, .85, .82], K = [.05, .05, .06], RD = [.75, .12, .06];
      T([0, 0, .55], [.07, 0, -.05], [-.07, 0, -.05], W, [0, 0, 0]); T([.07, 0, -.05], [0, .02, -.75], [-.07, 0, -.05], W, [0, 0, 0]); T([0, .02, .5], [.02, .05, 1.12], [-.02, .05, 1.12], W, [0, 0, 0]); T([.025, .05, 1.1], [0, .05, 1.42], [-.025, .05, 1.1], K, [0, 0, 0]); T([.02, .085, 1.14], [0, .10, 1.02], [-.02, .085, 1.14], RD, [0, 0, 0]); T([.03, 0, -.6], [0, -.02, -1.35], [-.03, 0, -.6], K, [0, 0, 0]);
      for (const s of [-1, 1]) { const a = [s * .05, .01, .24], b = [s * .05, .01, -.14], c = [s * .80, .04, .30], d = [s * .82, .02, -.06], e = [s * 1.95, .02, -.16], h = [s * 1.45, 0, -.22]; T(a, s > 0 ? c : b, s > 0 ? b : c, W, s > 0 ? [0, .5, 0] : [0, 0, .5]); T(b, s > 0 ? c : d, s > 0 ? d : c, W, [0, .5, .5]); T(c, s > 0 ? e : d, s > 0 ? d : e, W, s > 0 ? [.5, 1, .5] : [.5, .5, 1]); T(d, s > 0 ? e : h, s > 0 ? h : e, K, [.5, 1, 1]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1)); g.computeVertexNormals(); const n = 11, ph = new Float32Array(n).map(() => r() * 6.28); g.setAttribute('aP', new THREE.InstancedBufferAttribute(ph, 1)); this.birds = new THREE.InstancedMesh(g, std({ vertexColors: true, side: THREE.DoubleSide }, { key: 'crane', vPars: 'attribute float aF,aP;', vMain: 'float fl=sin(uTime*4.2+aP)*smoothstep(-.6,.5,sin(uTime*.55+aP*.6));transformed.y+=aF*aF*fl*.95+aF*.10;transformed.x*=1.-aF*.10*abs(fl);', fEnd: 'outgoingLight+=diffuseColor.rgb*uFill*.9;' }, THREE.MeshLambertMaterial), n); this.birds.frustumCulled = false; this.birds.renderOrder = 7; this.bv = Array.from({ length: n }, (_, i) => ({ g: i < 7 ? 0 : 1, i: i < 7 ? i : i - 7, j: r() })); scene.add(this.birds); }
    this.makeWater(); this.makeBarrier(); this.points = this.lanterns.slice(0, 3);
  }
  makeWater() { // thác đổ từ đảo nổi
    const m = this.waterMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, tNoise: U.tNoise, tDepth: U.tDepth, uRes: U.uVRes, uCol: { value: new THREE.Color(1, .9, .8) } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vUv;uniform float uTime;uniform sampler2D tNoise,tDepth;uniform vec2 uRes;uniform vec3 uCol;void main(){if(texture2D(tDepth,gl_FragCoord.xy/uRes).r<gl_FragCoord.z)discard;float n=texture2D(tNoise,vec2(vUv.x*.5,vUv.y*.45+uTime*.09)).r*.6+texture2D(tNoise,vec2(vUv.x*1.6,vUv.y*1.1+uTime*.21)).g*.4;float e=smoothstep(0.,.3,vUv.x)*smoothstep(1.,.7,vUv.x);float a=e*smoothstep(.25,.75,n)*smoothstep(0.,.45,vUv.y)*.85;gl_FragColor=vec4(uCol*(.55+.6*n)*a,a);}' });
    for (const i of this.islands) { const w = i.R * .22, h = i.R * 4.2, g = grid(6, 20, (u, v) => { const t = 1 - v; return [(u - .5) * w * (1 + .9 * (1 - t)), -(1 - t) * h, i.R * .84 + Math.sqrt(1 - t) * i.R * .2]; }); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k)); const x = new THREE.Mesh(g, m); x.position.copy(i.g.position); this.vfx.add(x); i.w = x; }
  }
  makeBarrier() { // kết giới mép đài, hiện lên khi chạm
    this.barU = { uTime: U.uTime, tNoise: U.tNoise, uHit: { value: new THREE.Vector4(0, 0, 0, 0) }, tDepth: U.tDepth, uRes: U.uVRes, uCol: { value: new THREE.Color(.5, .75, 1) }, uAll: { value: 0 } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: this.barU, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vP;uniform float uTime,uAll;uniform sampler2D tNoise,tDepth;uniform vec4 uHit;uniform vec2 uRes;uniform vec3 uCol;void main(){if(texture2D(tDepth,gl_FragCoord.xy/uRes).r<gl_FragCoord.z)discard;float d=distance(vP,uHit.xyz);float k=uHit.w*exp(-d*d*.09)+uAll*.35;if(k<.004)discard;vec2 h=vec2(atan(vP.x,vP.z)*19.,vP.y)*1.3;vec2 g=vec2(1.,1.732);vec2 a=mod(h,g)-g*.5,b=mod(h-g*.5,g)-g*.5;vec2 q=abs(dot(a,a)<dot(b,b)?a:b);float e=smoothstep(.40,.5,max(q.x,dot(q,vec2(.5,.866))));float rg=exp(-pow(d-(1.-uHit.w)*7.,2.)*1.4);float v=(e*.9+.07+rg*.6)*k*smoothstep(7.5,1.,vP.y);gl_FragColor=vec4(uCol*v*1.7,0.);}` });
    this.barrier = new THREE.Mesh(new THREE.CylinderGeometry(R_ARENA + .9, R_ARENA + .9, 8, 96, 1, true).translate(0, 4, 0), m); this.vfx.add(this.barrier);
  }
  touch(p) { const h = this.barU.uHit.value; if (h.w < .5) { const k = (R_ARENA + .9) / Math.hypot(p.x, p.z); h.set(p.x * k, p.y + 1.1, p.z * k, 1); } }
  pulse(x, z, k = 1) { this.uPulse.value.set(x, z, 0, k); }
  glow(r, g, b) { this.glowTo = [r, g, b]; }
  update(dt, env) {
    this.wet = damp(this.wet, this.wetTo, .9, dt); U.uWet.value = this.wet; const c = this.uGlow.value, g = this.glowTo || [0, 0, 0]; c.setRGB(damp(c.r, g[0], 3, dt), damp(c.g, g[1], 3, dt), damp(c.b, g[2], 3, dt));
    const p = this.uPulse.value; if (p.w > 0) { p.z += dt * 21; p.w = Math.max(0, p.w - dt * .85); } this.barU.uHit.value.w = Math.max(0, this.barU.uHit.value.w - dt * 1.7);
    const t = U.uTime.value; if (this.birds) { const M = this._bm || (this._bm = new THREE.Matrix4()), Q = this._bq || (this._bq = new THREE.Quaternion()), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1.35, 1.35, 1.35); this.bv.forEach((b, k) => { const R = b.g ? 96 : 70, w = b.g ? -.045 : .062, a0 = t * w + b.g * 2.4, row = Math.ceil(b.i / 2) * (b.i % 2 ? 1 : -1), back = Math.ceil(b.i / 2), a = a0 - Math.sign(w) * back * 3 / R, q = R + row * 2.6; P.set(Math.sin(a) * q, (b.g ? 40 : 25) + Math.sin(t * .4 + k) * .7 + Math.sin(a * 2) * 3, Math.cos(a) * q - 14); Q.setFromEuler(E.set(-.03, a + (w > 0 ? Math.PI / 2 : -Math.PI / 2), w > 0 ? -.22 : .22, 'YXZ')); this.birds.setMatrixAt(k, M.compose(P, Q, S)); }); this.birds.instanceMatrix.needsUpdate = true; } for (const i of this.islands) { i.g.position.y = i.y + Math.sin(t * .22 + i.s) * 1.1; i.w.position.y = i.g.position.y; } if (this.lamp) this.lamp.emissiveIntensity = 5 + Math.sin(t * 9) * .4 + Math.sin(t * 23) * .3; if (env) this.waterMat.uniforms.uCol.value.setRGB(...env.cur.lit).multiplyScalar(.8);
  }
}
