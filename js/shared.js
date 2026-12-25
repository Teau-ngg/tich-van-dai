// Uniform dùng chung cho mọi vật liệu + hàm tạo vật liệu PBR có vá thêm
import * as THREE from 'three';
import { NOISE, FOG, BUMP } from './glsl.js';

export const U = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, .2, 1).normalize() }, uSunCol: { value: new THREE.Color(1, .7, .4) },
  uFogCol: { value: new THREE.Color(.8, .6, .5) }, uFogSun: { value: new THREE.Color(1, .7, .4) }, uFogP: { value: new THREE.Vector4(.0016, .05, -10, .96) },
  uWind: { value: new THREE.Vector3(1, 0, .3) }, uWet: { value: 0 }, uFill: { value: new THREE.Color(.5, .45, .5) }, uRim: { value: new THREE.Color(1, .8, .6) },
  tNoise: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uVRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(.1, 6000) }, uFlashL: { value: 0 },
};

// Đèn phép đang tắt thì bỏ qua hẳn, khỏi tốn công tính
{ const k = 'lights_fragment_begin', c = THREE.ShaderChunk[k], g = 'getPointLightInfo( pointLight, geometryPosition, directLight );', i = c.indexOf(g), e = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', j = i < 0 ? -1 : c.indexOf(e, i); if (j > 0) THREE.ShaderChunk[k] = c.slice(0, i) + 'if(pointLight.color.r+pointLight.color.g+pointLight.color.b>.0005){' + g + c.slice(i + g.length, j) + e + '}' + c.slice(j + e.length); }

const all = new Set();
export const materials = all;

// p: { uniforms, vPars, vMain (sau begin_vertex), fPars, fColor, fRough, fNormal, fEnd }
export function std(params = {}, p = {}, Base = THREE.MeshStandardMaterial) {
  const m = new Base(params);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, p.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;uniform float uTime;uniform vec3 uWind;uniform sampler2D tNoise;\n${p.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${p.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vMain || ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos=cameraPosition+mvPosition.xyz*mat3(viewMatrix);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;uniform float uTime,uWet,uFlashL;uniform sampler2D tNoise;uniform vec3 uFill,uRim,uSunCol;\n${NOISE}${FOG}${BUMP}\n${p.fPars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${p.fColor || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${p.fRough || ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${p.fMetal || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${p.fNormal || ''}`)
      .replace('#include <opaque_fragment>', `${p.fEnd || ''}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', p.noFog ? '' : 'vec4 fg=fogAt(vWPos);gl_FragColor.rgb=mix(gl_FragColor.rgb,fg.rgb,fg.a);');
  };
  m.customProgramCacheKey = () => (p.key || '') + JSON.stringify([p.vPars, p.vMain, p.vNormal, p.fPars, p.fColor, p.fRough, p.fMetal, p.fNormal, p.fEnd, !!p.noFog]);
  all.add(m); return m;
}
