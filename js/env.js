// Thiên tượng: bầu trời, mặt trời/trăng, tinh hà, núi xa, đèn chính. Mọi trạng thái chuyển mượt sang nhau.
import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { U } from './shared.js';
import { D2R, clamp, lerp, damp, rand, TAU } from './util.js';

const C = (r, g, b, k = 1) => [r * k, g * k, b * k];
const dir = (az, el) => { az *= D2R; el *= D2R; return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; };
// az = 180 nghĩa là mặt trời ở phía -Z (sau sân khấu)
export const SKIES = {
  dusk: { sun: dir(158, 9), key: dir(142, 24), sunCol: C(1, .56, .26, 4.2), disc: 1, moon: 0, zen: C(.020, .105, .27), mid: C(.285, .255, .42), hor: C(1.10, .54, .25), fog: C(.44, .30, .34), fogSun: C(1.05, .52, .22), mtn: C(.070, .10, .20), lit: C(1.42, .78, .48), shade: C(.20, .17, .33), amb: C(.42, .4, .55), gnd: C(.3, .22, .2), fill: C(.4, .34, .36), rim: C(1.2, .72, .4), star: .12, cirrus: 1, storm: 0, fogD: .00115, exp: 1.10, tint: C(1.02, 1, .98), lift: C(.012, .012, .03) },
  moon: { sun: dir(196, 25), key: dir(205, 42), sunCol: C(.52, .68, 1, 2.3), disc: 0, moon: 1, zen: C(.005, .011, .036), mid: C(.018, .038, .10), hor: C(.10, .17, .31), fog: C(.055, .092, .175), fogSun: C(.16, .24, .4), mtn: C(.02, .032, .07), lit: C(.42, .55, .82), shade: C(.05, .075, .15), amb: C(.14, .2, .38), gnd: C(.06, .075, .12), fill: C(.24, .28, .38), rim: C(.55, .75, 1.2), star: 1, cirrus: .55, storm: 0, fogD: .001, exp: 1.22, tint: C(.96, 1, 1.05), lift: C(.006, .012, .035) },
  dawn: { sun: dir(118, 14), key: dir(118, 30), sunCol: C(1, .8, .56, 4), disc: 1, moon: 0, zen: C(.055, .225, .46), mid: C(.30, .49, .62), hor: C(1.02, .82, .60), fog: C(.52, .60, .64), fogSun: C(1.15, .86, .56), mtn: C(.14, .24, .28), lit: C(1.25, 1.02, .8), shade: C(.34, .42, .5), amb: C(.5, .6, .68), gnd: C(.3, .3, .26), fill: C(.36, .36, .36), rim: C(1.1, .9, .65), star: 0, cirrus: .95, storm: 0, fogD: .0010, exp: .98, tint: C(1, 1.01, .98), lift: C(.01, .018, .025) },
  storm: { sun: dir(170, 30), key: dir(170, 50), sunCol: C(.55, .7, .78, 1.6), disc: 0, moon: 0, zen: C(.02, .032, .04), mid: C(.055, .08, .09), hor: C(.2, .26, .27), fog: C(.12, .165, .18), fogSun: C(.2, .26, .28), mtn: C(.03, .045, .055), lit: C(.36, .46, .5), shade: C(.06, .085, .1), amb: C(.26, .34, .4), gnd: C(.08, .1, .11), fill: C(.26, .3, .32), rim: C(.6, .85, 1), star: 0, cirrus: 0, storm: 1, fogD: .0026, exp: 1.12, tint: C(.95, 1.02, 1.02), lift: C(.004, .016, .022) },
  astral: { sun: dir(180, 48), key: dir(180, 55), sunCol: C(.55, .72, 1.1, 1.7), disc: 0, moon: 0, zen: C(.012, .014, .06), mid: C(.035, .04, .15), hor: C(.13, .17, .42), fog: C(.07, .09, .22), fogSun: C(.16, .2, .42), mtn: C(.02, .025, .07), lit: C(.34, .46, .9), shade: C(.05, .055, .16), amb: C(.24, .3, .6), gnd: C(.08, .1, .2), fill: C(.28, .32, .46), rim: C(.6, .85, 1.5), star: 3.2, cirrus: 0, storm: 0, fogD: .0009, exp: 1.2, tint: C(.96, 1, 1.06), lift: C(.01, .012, .045) },
  colossus: { sun: dir(180, 16), key: dir(180, 40), sunCol: C(1, .7, .3, 4.4), disc: 0, moon: 0, zen: C(.09, .035, .02), mid: C(.42, .16, .05), hor: C(1.15, .56, .16), fog: C(.52, .24, .1), fogSun: C(1.3, .66, .2), mtn: C(.12, .05, .04), lit: C(1.35, .78, .32), shade: C(.3, .12, .08), amb: C(.55, .36, .26), gnd: C(.3, .16, .08), fill: C(.44, .32, .22), rim: C(1.5, .9, .35), star: 0, cirrus: .5, storm: .35, fogD: .0014, exp: 1, tint: C(1.04, 1, .92), lift: C(.022, .01, .004) },
};
const KEYS = Object.keys(SKIES.dusk);
const copy = o => Object.fromEntries(KEYS.map(k => [k, Array.isArray(o[k]) ? [...o[k]] : o[k]]));

// Dáng dãy núi (4 lớp) và mây tích (6 hàng) chỉ phụ thuộc hướng nhìn ngang: tính một lần, lưu thành dải 4096 điểm
function bakeSkyline(eng) {
  const rt = new THREE.WebGLRenderTarget(4096, 3, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  eng.draw(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv;${NOISE}
    float ridge(float a,float f,float s){float v=0.,k=.5;for(int i=0;i<5;i++){float n=vn(vec2(a*f+s,s*3.7));v+=k*(1.-abs(n*2.-1.));f*=2.13;k*=.48;}return v;}
    float puff(float a,float s,float q){float x=a*s,i=floor(x),m=0.;for(int k=-1;k<=1;k++){float c=i+float(k),h=h11(c*1.7+q),r=.52+.46*h11(c*3.1+q+7.),dx=x-(c+.5+(h-.5)*.55);m=max(m,sqrt(max(r*r-dx*dx,0.))*(.45+.55*h));}return m/s;}
    float bk(float a){return .030+.150*pow(vn(vec2(a*1.35+4.,2.)),2.2)+.05*vn(vec2(a*3.1,7.));}
    float mt(float a,float k){return (.098-.021*k)*(.35+1.1*ridge(a+k*.7,3.2+k*1.7,11.+k*5.3))-.018-.006*k;}
    float pf(float a,float k){float u=1.-k/6.,b=bk(a);return b*(.25+.95*u)+(puff(a+k*.71,3.4,k*9.)*.20+puff(a+k*1.3,8.5,k*5.+3.)*.34+puff(a-k*.9,21.,k*3.+11.)*.42)*(.45+.55*b*7.)-.022;}
    vec4 row(float a,float r){return r<1.?vec4(mt(a,0.),mt(a,1.),mt(a,2.),mt(a,3.)):r<2.?vec4(pf(a,0.),pf(a,1.),pf(a,2.),pf(a,3.)):vec4(pf(a,4.),pf(a,5.),0.,0.);}
    void main(){float P=3.14159265,a=(vUv.x*2.-1.)*P,r=floor(vUv.y*3.);gl_FragColor=mix(row(a,r),row(a-2.*P,r),smoothstep(P-.55,P,a));}` }), rt); return rt.texture;
}

export class Env {
  constructor(engine, scene) {
    this.eng = engine; this.scene = scene; this.name = 'dusk'; this.cur = copy(SKIES.dusk); this.from = null; this.t = 1; this.dur = 1; this.flash = 0; this.flashQ = [];
    this.u = {
      uTime: U.uTime, uSunDir: U.uSunDir, tNoise: U.tNoise, uFlashL: U.uFlashL, uSun: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMtn: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uLit: { value: new THREE.Color() },
      uDisc: { value: 1 }, uMoon: { value: 0 }, uStar: { value: 0 }, uCir: { value: 1 }, uStorm: { value: 0 }, uEnv: { value: 0 }, uBolt: { value: new THREE.Vector4(0, .3, -1, 0) }, tSk: { value: bakeSkyline(engine) },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: /* glsl */`varying vec3 vD;uniform sampler2D tNoise,tSk;uniform float uTime,uDisc,uMoon,uStar,uCir,uStorm,uEnv,uFlashL;uniform vec3 uSunDir,uSun,uZen,uMid,uHor,uMtn,uHaze,uLit;uniform vec4 uBolt;${NOISE}
        float cden(vec2 p){vec2 w=vec2(texture2D(tNoise,p*.05+uTime*.0004).r,texture2D(tNoise,p*.05+.37).r)-.5;p+=w*1.7;return texture2D(tNoise,p*vec2(.050,.088)+uTime*.0009).r*.54+texture2D(tNoise,p*vec2(.13,.21)+.2).r*.27+texture2D(tNoise,p*vec2(.36,.50)+.6).r*.13+texture2D(tNoise,p*1.05).r*.06;}
        void main(){vec3 d=normalize(vD);float y=d.y,up=max(y,0.),mu=dot(d,uSunDir),ms=max(mu,0.);float az=atan(d.x,-d.z);
          vec3 c=mix(uHor,uMid,1.-exp(-up*5.5));c=mix(c,uZen,1.-exp(-up*2.6));
          float day=max(uDisc,.0);c+=uSun*(pow(ms,3.)*.028+pow(ms,18.)*.075+pow(ms,90.)*.16)*(uDisc+uMoon*.35+.12);
          // sao và dải ngân hà
          if(uStar>.01&&y>-.05){vec3 st=vec3(0);for(int k=0;k<3;k++){float s=k==0?90.:k==1?170.:300.;vec3 p=d*s,i=floor(p),f=fract(p)-.5,h=h33(i+float(k)*17.);float r=length(f-(h-.5)*.55);float on=step(.955+float(k)*.006,h.x);float tw=.65+.35*sin(uTime*(1.+h.y*3.)+h.z*40.);st+=on*smoothstep(.16+.1*h.y,.0,r)*tw*(.35+h.z*1.8)*mix(vec3(.7,.82,1.),vec3(1.,.86,.7),h.y*h.y);}
            float b=dot(d,normalize(vec3(.76,.55,.25)));float mw=exp(-b*b*14.);vec2 q=vec2(az*.6,b*1.4);float n=texture2D(tNoise,q*.35).r,n2=texture2D(tNoise,q*1.3+.2).r;float neb=mw*smoothstep(.32,.8,n*.6+n2*.45);
            c+=st*uStar*smoothstep(-.02,.22,y);c+=neb*uStar*(vec3(.10,.15,.30)+vec3(.22,.07,.17)*smoothstep(.45,.62,n2)+vec3(.12,.2,.25)*smoothstep(.55,.4,n))*.5*smoothstep(0.,.3,y);}
          // mặt trời / trăng
          float ang=acos(clamp(mu,-1.,1.));
          float cloudM=1.;
          if(uCir>.01&&y>.0){vec2 p=d.xz/(up+.16),sp=uSunDir.xz/(max(uSunDir.y,.02)+.16);float n=cden(p),dn=smoothstep(.485,.66,n);if(dn>.002){vec2 ld=normalize(sp-p+1e-3);float n2=cden(p+ld*.42);float sh=exp(-max(n2-.46,0.)*9.);float a=dn*uCir*smoothstep(.02,.16,y)*smoothstep(1.,.42,y);
              vec3 dk=mix(uMid,uZen,.25)*.95+uHaze*.10,lt=uLit*(.62+.95*pow(ms*.5+.5,2.5));vec3 cl=mix(dk,lt,sh*.92);cl+=uSun*(pow(ms,9.)*.26+pow(ms,40.)*.5)*(1.-dn)*dn*4.*.5;c=mix(c,cl,a*.93);cloudM=1.-a*.85;}}
          if(uDisc>.01){float s=smoothstep(.034,.0315,ang);c=mix(c,vec3(1.,.72,.4)*13.*uDisc,s*cloudM);c+=vec3(1.,.55,.25)*exp(-ang*18.)*.8*uDisc*cloudM;}
          if(uMoon>.01){float s=smoothstep(.058,.0565,ang);vec3 rt=normalize(cross(uSunDir,vec3(0,1,0))),u2=cross(rt,uSunDir);vec2 m=vec2(dot(d,rt),dot(d,u2))/.058;float cr=texture2D(tNoise,m*.13+.2).r*.75+texture2D(tNoise,m*.4+.6).b*.3;float z=sqrt(max(0.,1.-dot(m,m)));c=mix(c,vec3(.86,.93,1.05)*(1.1+2.6*smoothstep(.36,.72,cr))*(.55+.45*z)*uMoon,s*cloudM);c+=vec3(.45,.6,.95)*(exp(-ang*15.)*.36+exp(-ang*4.)*.07)*uMoon*cloudM;}
          // mây tích ở chân trời
          float su=az/6.2831853+.5;if(y>-.04&&y<.34&&uStorm<.9){vec4 p0=texture2D(tSk,vec2(su,.5)),p1=texture2D(tSk,vec2(su,.8333));vec3 sm=mix(uMid,uHaze,.45);
            for(int k=0;k<6;k++){float fk=float(k),u=1.-fk/6.;float top=k<4?p0[k]:p1[k-4];if(y>top+.032)continue;float er=texture2D(tNoise,vec2(az*1.9+fk*.37,y*6.5)).r*.6+texture2D(tNoise,vec2(az*5.3,y*17.+fk)).r*.4;top+=(er-.5)*.050;
              float al=smoothstep(top+.0042,top-.0060,y);if(al<.003)continue;float dep=clamp((top-y)/(.055+.085*u),0.,1.),bl=texture2D(tNoise,vec2(az*1.7+fk*.3,y*5.2)).r;float li=(1.-dep)*sqrt(1.-dep)*(.62+1.15*(bl-.34)+.5*(er-.5));li*=mix(.34,1.15,smoothstep(-.55,.95,mu));
              vec3 cl=mix(sm*mix(.70,.98,dep),uLit*(1.04+.7*pow(ms,3.)),clamp(li,0.,1.));cl+=uSun*pow(ms,7.)*.20*(1.-dep)*(1.-dep);cl=mix(cl,uHaze*1.04,.20+.34*(1.-u)+.10*dep);c=mix(c,cl,al*(1.-uStorm)*smoothstep(-.035,.012,y));}}
          // bão: xoáy mây đen
          if(uStorm>.01){vec2 p=d.xz/(up+.13);float r=length(p);p=rot(1.8/(r+.55)+uTime*.035)*p;float n=texture2D(tNoise,p*.09).r*.6+texture2D(tNoise,p*.23+uTime*.004).r*.3+texture2D(tNoise,p*.6).r*.1;float a=smoothstep(.3,.62,n+.14);vec3 cl=mix(uZen*.55,uHor*.75,smoothstep(.42,.72,n)*.75);float bz=max(dot(d,normalize(uBolt.xyz)),0.);cl+=vec3(.5,.68,1.)*uFlashL*(pow(bz,7.)*2.6+.16)*smoothstep(.35,.7,n);c=mix(c,cl,a*uStorm*smoothstep(-.01,.12,y));}
          c+=vec3(.4,.55,.9)*uFlashL*.05;
          // dãy núi thuỷ mặc nhiều lớp
          float haze=pow(ms,4.);vec3 hz=mix(uHaze,uHaze+uSun*.10,haze);
          if(y<.16){vec4 mh=texture2D(tSk,vec2(su,.16667));for(int k=0;k<4;k++){float fk=float(k);float a=az+fk*.7;float h=mh[k];if(y>h+.002)continue;float n=smoothstep(.0,-.0028-.0006*fk,y-h);float base=smoothstep(h,h-.085,y);vec3 mc=mix(hz,uMtn,(.30+.17*fk));mc=mix(mc,hz*1.03,base*.92);float side=vn(vec2(a*60.,y*130.));mc*=.95+.1*side;c=mix(c,mc,n);}}
          if(y<0.)c=mix(c,hz,smoothstep(0.,-.05,y));
          if(uEnv>.5)c=min(c,vec3(7.));
          gl_FragColor=vec4(c,1.);}`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 1000; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; const sc = this.sun.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = 120; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 3.5; this.sun.shadow.mapSize.set(2048, 2048);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(this.sun, this.sun.target, this.hemi);
    this.focus = new THREE.Vector3(); this.extent = 13; this.ext = 0; this.pm = new THREE.PMREMGenerator(engine.r); this.maps = {}; this.apply();
  }
  async bake(tick) { // bản đồ môi trường cho từng thiên tượng
    const s = new THREE.Scene(), keep = this.cur; s.add(this.dome); this.u.uEnv.value = 1;
    for (const k in SKIES) { this.cur = copy(SKIES[k]); this.apply(); this.maps[k] = this.pm.fromScene(s, 0, 1, 6000, { size: 128 }).texture; await tick?.(); }
    this.u.uEnv.value = 0; this.cur = keep; this.scene.add(this.dome); this.apply(); this.scene.environment = this.maps[this.name];
  }
  set(name, dur = 2) { if (name === this.name && this.t >= 1) return; this.from = copy(this.cur); this.name = name; this.t = dur > 0 ? 0 : 1; this.dur = dur || 1; if (dur <= 0) { this.cur = copy(SKIES[name]); this.scene.environment = this.maps[name] || null; this.apply(); } }
  bolt(power = 1, d) { // chớp
    this.flash = Math.max(this.flash, power); this.flashQ.push([rand(.06, .12), power * rand(.5, .9)], [rand(.18, .32), power * rand(.3, .6)]);
    const v = this.u.uBolt.value; if (d) v.set(d.x, Math.max(d.y, .2), d.z, 0); else v.set(rand(-1, 1), rand(.25, .8), rand(-1, 1), 0);
  }
  apply() {
    const c = this.cur, u = this.u, col = (t, a) => t.value.setRGB(...a);
    U.uSunDir.value.set(...c.sun).normalize(); col(U.uSunCol, c.sunCol); col(U.uFogCol, c.fog); col(U.uFogSun, c.fogSun); U.uFogP.value.set(c.fogD, .045, -12, .97); col(U.uFill, c.fill); col(U.uRim, c.rim);
    col(u.uSun, c.sunCol); col(u.uZen, c.zen); col(u.uMid, c.mid); col(u.uHor, c.hor); col(u.uMtn, c.mtn); col(u.uHaze, c.fog); col(u.uLit, c.lit); u.uDisc.value = c.disc; u.uMoon.value = c.moon; u.uStar.value = c.star; u.uCir.value = c.cirrus; u.uStorm.value = c.storm;
    const e = this.eng; col(e.cloudU.uLit, c.lit); col(e.cloudU.uShade, c.shade); e.cloudU.uSwirl.value = c.storm * 1.1; e.fx.exposure = c.exp; e.fx.tint.setRGB(...c.tint); e.fx.lift.setRGB(...c.lift);
    const k = Math.max(...c.sunCol); this.sun.color.setRGB(c.sunCol[0] / k, c.sunCol[1] / k, c.sunCol[2] / k); this.sun.intensity = k * .92;
    this.hemi.color.setRGB(...c.amb); this.hemi.groundColor.setRGB(...c.gnd); this.hemi.intensity = 1.35;
  }
  update(dt) {
    U.uTime.value += dt;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur); const k = this.t * this.t * (3 - 2 * this.t), to = SKIES[this.name];
      for (const n of KEYS) { const a = this.from[n], b = to[n]; if (Array.isArray(b)) for (let i = 0; i < b.length; i++) this.cur[n][i] = lerp(a[i], b[i], k); else this.cur[n] = lerp(a, b, k); }
      if (this.t > .5 && this.scene.environment !== this.maps[this.name]) this.scene.environment = this.maps[this.name] || null; this.apply();
    }
    for (const q of this.flashQ) { q[0] -= dt; if (q[0] <= 0) { this.flash = Math.max(this.flash, q[1]); q.dead = 1; } } this.flashQ = this.flashQ.filter(q => !q.dead);
    this.flash = damp(this.flash, 0, 11, dt); U.uFlashL.value = this.flash;
    const kd = new THREE.Vector3(...this.cur.key).normalize(), f = this.focus; if (this.extent !== this.ext) { const e = this.ext = this.extent, c = this.sun.shadow.camera; c.left = c.bottom = -e; c.right = c.top = e; c.updateProjectionMatrix(); const k = Math.max(e / 15, .16); this.sun.shadow.normalBias = .030 * k; this.sun.shadow.bias = -.0006 * Math.max(k, .35); } const tx = this.ext * 2 / this.sun.shadow.mapSize.x * 8; // khoá theo lưới bóng để khỏi rung
    this.sun.target.position.set(Math.round(f.x / tx) * tx, this.ext < 6 ? .9 : 0, Math.round(f.z / tx) * tx); this.sun.position.copy(this.sun.target.position).addScaledVector(kd, 55); this.sun.target.updateMatrixWorld();
  }
}
