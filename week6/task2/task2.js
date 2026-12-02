(() => {
'use strict';
const cv = document.querySelector('#cv'), gl = D.context(cv);
if (!gl) return;

// 5주차의 위치, 크기와 위성 궤도. 재질과 조명은 6주차 방식을 사용한다.
const planet = { position: [-1.4, 1.4, 1.2], radius: 1.4 };
const moon = { radius: 0.6, orbitRadius: 3.2, orbitSpeed: 0.7 };
const originalSun = [-16, 4.2, -9];
const settings = { rough: 1, metal: 1, normal: 2, power: 10, ambient: .05, env: .1 };
const originalDistance = Math.hypot(...originalSun.map((v, i) => v - planet.position[i]));

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uVP, uModel;
uniform vec3 uScale;
out vec3 vP, vN, vLocal;
out vec2 vUV;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vP = world.xyz;
  vN = mat3(uModel) * (aNormal / (uScale * uScale));
  vLocal = aPos;
  vUV = aUV;
  gl_Position = uVP * world;
}`;

const FS = `#version 300 es
precision highp float;
const float PI = 3.14159265;
in vec3 vP, vN, vLocal;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uColor, uNormal, uARM, uEnv;
uniform vec3 uEye, uSun, uOccluder, uOccluderScale;
uniform float uDistance, uImpacts, uRough, uMetal, uNormalStrength, uPower, uAmbient, uEnvPower;
uniform int uObject, uView, uBaseline;

vec3 srgbToLinear(vec3 c) {
  return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(vec3(.04045), c));
}
vec3 linearToSrgb(vec3 c) {
  return mix(12.92*c, 1.055*pow(c, vec3(1./2.4))-.055, step(vec3(.0031308), c));
}

float hash3(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float noise3(vec3 p) {
  vec3 cell = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  float z0 = mix(mix(hash3(cell), hash3(cell+vec3(1,0,0)), f.x),
                 mix(hash3(cell+vec3(0,1,0)), hash3(cell+vec3(1,1,0)), f.x), f.y);
  float z1 = mix(mix(hash3(cell+vec3(0,0,1)), hash3(cell+vec3(1,0,1)), f.x),
                 mix(hash3(cell+vec3(0,1,1)), hash3(cell+vec3(1,1,1)), f.x), f.y);
  return mix(z0, z1, f.z);
}

vec3 directPBR(vec3 N, vec3 V, vec3 L, vec3 base, float rough, float metal) {
  vec3 H = normalize(V + L);
  float nl = max(dot(N,L),0.0), nv = max(dot(N,V),0.0);
  float nh = max(dot(N,H),0.0), vh = max(dot(V,H),0.0);
  float a = rough*rough, a2 = a*a;
  float den = nh*nh*(a2-1.0)+1.0;
  float D = a2 / max(PI*den*den, 1e-6);
  float k = (rough+1.0)*(rough+1.0)/8.0;
  float G = (nl/(nl*(1.0-k)+k)) * (nv/(nv*(1.0-k)+k));
  vec3 F0 = mix(vec3(0.04), base, metal);
  vec3 F = F0 + (1.0-F0)*pow(1.0-vh,5.0);
  vec3 kd = (1.0-F)*(1.0-metal);
  return (kd*base/PI + D*G*F/max(4.0*nl*nv,1e-4))*nl;
}

float sunVisibility(vec3 position, vec3 lightDir, float lightDistance) {
  vec3 offset = (uOccluder-position) / uOccluderScale;
  vec3 ray = lightDir / uOccluderScale;
  float along = dot(offset, ray) / dot(ray, ray);
  if (along <= 0.0 || along >= lightDistance) return 1.0;
  float separation = length(offset - ray*along);
  float penumbra = clamp(3.0 * along / lightDistance / min(uOccluderScale.x, uOccluderScale.y), 0.02, 0.95);
  return smoothstep(1.0-penumbra, 1.0+penumbra, separation);
}

float impactMask(vec3 p) {
  float mask = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uImpacts) break;
    float fi = float(i);
    float y = -0.75 + 1.5 * fract(fi * 0.618 + 0.3);
    float angle = fi * 2.4 + 0.8;
    vec3 center = vec3(sqrt(1.0-y*y)*cos(angle), y, sqrt(1.0-y*y)*sin(angle));
    float d = length(p - center);
    mask = max(mask, 1.0 - smoothstep(0.18, 0.23, d));
  }
  return mask;
}

void main() {
  if (uObject == 2) {
    outColor = vec4(1.0, 0.52, 0.22, 1.0);
    return;
  }
  vec3 local = normalize(vLocal);
  float vegetation = 0.0, impact = 0.0;
  vec3 grassColor = vec3(0.0);
  if (uObject == 0) {
    float boundary = mix(0.82, 0.28, uDistance);
    float patches = noise3(local * 5.0);
    float detail = noise3(local * 18.0);
    float edge = boundary + (patches-0.5)*0.28 + (detail-0.5)*0.08;
    vegetation = 1.0 - smoothstep(edge-0.16, edge+0.16, abs(local.y));
    float fade = smoothstep(0.0, boundary, abs(local.y));
    vec3 deepGreen = mix(vec3(0.07,0.30,0.06), vec3(0.16,0.39,0.08), patches);
    vec3 lightGreen = mix(vec3(0.25,0.43,0.12), vec3(0.38,0.48,0.19), detail);
    grassColor = mix(deepGreen, lightGreen, fade);
    grassColor *= mix(0.8, 1.2, detail);
    impact = impactMask(local);
    if (uBaseline == 1) { vegetation = 0.0; impact = 0.0; }
    if (uView == 1) { outColor = vec4(vec3(vegetation), 1.0); return; }
    if (uView == 2) { outColor = vec4(vec3(impact), 1.0); return; }
  }

  vec3 geometricNormal = normalize(vN);
  vec3 N = geometricNormal, V = normalize(uEye-vP);
  vec3 lightVector = uSun-vP;
  float lightDistance = length(lightVector);
  vec3 L = lightVector / lightDistance;
  vec3 base = srgbToLinear(texture(uColor, vUV).rgb);
  vec3 arm = texture(uARM, vUV).rgb;
  float ao = arm.r, rough = max(arm.g*uRough, 0.75), metal = arm.b*uMetal;

  // 로컬 좌표의 노이즈는 자전할 때에도 식생에 붙어 있다.
  float rockDetail = dot(base, vec3(0.2126, 0.7152, 0.0722));
  vec3 grass = srgbToLinear(grassColor) * (0.65 + 1.5 * rockDetail);
  base = mix(base, grass, vegetation);
  rough = mix(rough, 0.95, vegetation);
  metal = mix(metal, 0.0, vegetation);
  base = mix(base, srgbToLinear(vec3(0.22, 0.16, 0.13)), impact);
  rough = mix(rough, 0.95, impact);
  metal = mix(metal, 0.0, impact);

  if (uNormalStrength > 0.0) {
    vec3 dp1=dFdx(vP), dp2=dFdy(vP);
    vec2 du1=dFdx(vUV), du2=dFdy(vUV);
    vec3 T=cross(dp2,N)*du1.x+cross(N,dp1)*du2.x;
    vec3 B=cross(dp2,N)*du1.y+cross(N,dp1)*du2.y;
    float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-8));
    vec3 mapN=texture(uNormal,vUV).xyz*2.0-1.0;
    mapN.xy *= uNormalStrength;
    N=normalize(mat3(T*inv,B*inv,N)*normalize(mapN));
  }

  float attenuation = 1.0 / (1.0 + 0.012 * lightDistance * lightDistance);
  float daylight = smoothstep(-0.02, 0.08, dot(geometricNormal, L));
  float visibility = sunVisibility(vP, L, lightDistance);
  vec3 color = directPBR(N,V,L,base,rough,metal) * uPower * attenuation
             * daylight * visibility * vec3(1.0,0.65,0.4);
  vec3 F0 = mix(vec3(0.04),base,metal);
  color += uAmbient * ao * (base*(1.0-metal)*(1.0-F0)+F0);
  vec3 reflected = reflect(-V,N);
  vec2 envUV = vec2(atan(reflected.z,reflected.x)/(2.0*PI)+0.5,
                    asin(clamp(reflected.y,-1.0,1.0))/PI+0.5);
  vec3 envColor = srgbToLinear(textureLod(uEnv,envUV,rough*7.0).rgb);
  color += uEnvPower * ao * envColor * F0;
  color = max(color,vec3(0.0));
  color = color/(1.0+color);
  outColor = vec4(linearToSrgb(color),1.0);
}`;

const prog = D.program(gl, VS, FS);
const U = D.uniforms(gl, prog, [
  'uVP','uModel','uScale','uEye','uSun','uOccluder','uOccluderScale','uDistance','uImpacts','uRough','uMetal',
  'uNormalStrength','uPower','uAmbient','uEnvPower','uObject','uView','uBaseline',
  'uColor','uNormal','uARM','uEnv'
]);
const sphere = D.upload(gl, D.revolution(D.profiles.sphere(1, 40), 80));
const jobs = [];
let failed = false;
function load(name) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128,128,255,255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  jobs.push(new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      resolve();
    };
    img.onerror = () => { failed = true; resolve(); };
    img.src = '../assets/week06/' + name + (name.endsWith('_arm') ? '.png' : '.jpg');
  }));
  return tex;
}
const textures = ['Diffuse', 'nor_gl', 'arm'].map(kind => load('rock_boulder_dry_' + kind));
const envTex = load('studio_small_09_tonemapped');
Promise.all(jobs).then(() => {
  document.querySelector('#status').textContent = failed
    ? '텍스처 로딩 실패: HTTP 서버와 파일 경로를 확인하세요.'
    : '텍스처 로딩 완료';
});

const controls = D.UI('#ui', [
  {id:'distance',label:'태양 거리 배율',min:.7,max:1.8,step:.01,value:1},
  {id:'impacts',label:'누적 충돌 횟수',min:0,max:8,step:1,value:4},
  {id:'view',type:'select',label:'계산 결과 보기',value:'0',options:[
    {value:'0',label:'PBR 재질'},
    {value:'1',label:'식생 마스크'},
    {value:'2',label:'충돌 마스크'}
  ]},
  {id:'paused',type:'check',label:'자전·공전 정지',value:false},
  {id:'baseline',type:'check',label:'기본 바위 표면과 비교',value:false}
]);

const target = [-8, 2.5, -3.5];
const cam = D.orbit(cv, {dist:30, yaw:0, pitch:.18, min:3, max:80});
document.querySelector('#reset').onclick = () => {
  cam.dist=30; cam.yaw=0; cam.pitch=.18;
};
const view = D.M4.create(), proj = D.M4.create(), vp = D.M4.create();
const model = D.M4.create();
let animationTime = 0;

function draw(position, scale, rotation, object, occluder, occluderScale) {
  D.M4.identity(model);
  D.M4.translate(model, model, position);
  D.M4.rotateY(model, model, rotation);
  D.M4.scale(model, model, scale);
  gl.uniformMatrix4fv(U.uModel, false, model);
  gl.uniform3fv(U.uScale, scale);
  gl.uniform1i(U.uObject, object);
  if (object !== 2) {
    gl.uniform3fv(U.uOccluder, occluder);
    gl.uniform3fv(U.uOccluderScale, occluderScale);
  }
  [...textures, envTex].forEach((tex, i) => {
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(U[['uColor','uNormal','uARM','uEnv'][i]], i);
  });
  gl.bindVertexArray(sphere.vao);
  gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
}

let visible = true;
new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }).observe(cv);
D.loop((now, dt) => {
  if (!visible || document.hidden) return;
  if (!controls.paused) animationTime += Math.min(dt, .1);
  const t = animationTime;
  const sun = originalSun.map((v, i) => planet.position[i] + (v - planet.position[i]) * controls.distance);
  sun[1] += Math.sin(t*.12)*.3;
  const distance = Math.hypot(...sun.map((v, i) => v - planet.position[i])) / originalDistance;
  const moonAngle = t * moon.orbitSpeed;
  const moonPosition = [
    planet.position[0] + Math.cos(moonAngle)*moon.orbitRadius,
    planet.position[1],
    planet.position[2] + Math.sin(moonAngle)*moon.orbitRadius
  ];
  D.fit(cv);
  gl.viewport(0,0,cv.width,cv.height);
  gl.clearColor(.02,.025,.045,1);
  gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const eye = cam.eye(target);
  D.M4.lookAt(view,eye,target,[0,1,0]);
  D.M4.perspective(proj,Math.PI/4,cv.width/cv.height,.1,150);
  D.M4.multiply(vp,proj,view);
  gl.useProgram(prog);
  gl.uniformMatrix4fv(U.uVP,false,vp);
  gl.uniform3fv(U.uEye,eye);
  gl.uniform3fv(U.uSun,sun);
  gl.uniform1i(U.uView,Number(controls.view));
  gl.uniform1i(U.uBaseline,controls.baseline ? 1 : 0);
  for (const [key,value] of Object.entries({
    uDistance:Math.max(0, Math.min(1, (distance-.7)/1.1)), uImpacts:controls.impacts,
    uRough:settings.rough, uMetal:settings.metal, uNormalStrength:settings.normal,
    uPower:settings.power, uAmbient:settings.ambient, uEnvPower:settings.env
  })) gl.uniform1f(U[key],value);
  const planetScale = [planet.radius,planet.radius*.86,planet.radius];
  const moonScale = [moon.radius,moon.radius*.86,moon.radius];
  draw(planet.position,planetScale,t*.15,0,moonPosition,moonScale);
  // rotateY의 양의 방향이 공전 각도와 반대이므로 부호를 바꾼다.
  draw(moonPosition,moonScale,-moonAngle,1,planet.position,planetScale);
  draw(sun,[3,3,3],0,2);
  gl.bindVertexArray(null);
});
})();