// Shared shader code, and one small factory so that every surface in the game is lit and fogged the same way.
import * as T from 'three';
export const U = { uT: { value: 0 }, uBeat: { value: 0 }, uCam: { value: new T.Vector3() }, uCar: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 1e6, 0, 0)) }, uCarC: { value: Array.from({ length: 8 }, () => new T.Vector3()) }, uLen: { value: 4000 }, uEnv: { value: null }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color(1, 1, 1) }, uAmb: { value: 1 }, uCarD: { value: Array.from({ length: 8 }, () => new T.Vector3(0, 0, 1)) }, uMe: { value: new T.Vector3() }, uRef: { value: 1 }, uShT: { value: null }, uShM: { value: new T.Matrix4() }, uShK: { value: 0 }, uNt: { value: 0 }, uWet: { value: 0 }, uFl: { value: 0 }, uRo: { value: new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) } };
let sun = false; export const sunShadows = on => { sun = on; }; // surfaces made while this is on can receive the sun's shadows
export const LIB = /* glsl */`
uniform float uT,uBeat,uLen,uRef,uNt,uWet,uFl; uniform vec3 uCam,uMe;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.);}
vec3 rainbow(float h){vec3 c=hue(h);return mix(c,c*c*(3.-2.*c),.6)*vec3(1.,.92,1.08)+.03;}
float ln(float x,float w){float f=max(fwidth(x),1e-4);return smoothstep(w+f,w,abs(x))*min(1.,w/f*1.4+.25);}
float grid1(float x,float w){return ln(fract(x-.5)-.5,w);}
float stars(vec3 d,float n,float dens){ vec3 q=d*n,id=floor(q),f=fract(q)-.5; float h=h31(id); float r=length(f-(vec3(h31(id+7.),h31(id+13.),h31(id+23.))-.5)*.6); return step(1.-dens,h)*smoothstep(.16,.0,r)*(.35+.65*h31(id+3.))*(.75+.25*sin(uT*2.+h*90.)); }
`;
export const LIT = /* glsl */`uniform samplerCube uEnv; uniform vec3 uSun,uSunC; uniform float uAmb;
vec3 env(vec3 d,float l){return textureLod(uEnv,d,l).rgb;}
#ifdef SHD
precision highp sampler2DShadow; uniform sampler2DShadow uShT; uniform mat4 uShM; uniform float uShK;
float shd(vec3 N){ if(uShK<=0.)return 1.; vec4 q=uShM*vec4(vP+N*.07,1.); vec3 p=q.xyz*.5+.5; vec2 e=abs(q.xy); float ed=smoothstep(1.,.82,max(e.x,e.y)); if(ed<=0.||p.z>=1.)return 1.; p.z-=.0009; float s=0.,t=1.3/float(textureSize(uShT,0).x); s+=texture(uShT,p); s+=texture(uShT,p+vec3(t,t*.4,0.)); s+=texture(uShT,p+vec3(-t*.4,t,0.)); s+=texture(uShT,p+vec3(-t,-t*.4,0.)); s+=texture(uShT,p+vec3(t*.4,-t,0.)); return 1.-(1.-s*.2)*ed*uShK; }
#else
float shd(vec3 N){return 1.;}
#endif
vec3 lit0(vec3 b,vec3 N,float sh){return b*(uSunC*max(dot(N,uSun),0.)*sh+(env(N,6.)*.75+env(vec3(0.,1.,0.),7.)*.25)*uAmb);}
vec3 lit(vec3 b,vec3 N,float sh){return lit0(b,N,sh*shd(N));}
vec3 shine(vec3 b,vec3 N,vec3 V,float r,float f0,float sh,out float a){ float F=r*mix(f0,1.,pow(1.-clamp(-dot(N,V),0.,1.),5.)); a=1.-F; sh*=shd(N); vec3 R=reflect(V,N); return lit0(b,N,sh)*(1.-F)+(env(R,(1.-r)*6.5)+uSunC*pow(max(dot(R,uSun),0.),40.+400.*r*r)*sh*(.5+4.*r*r))*F; }
`;
// surfaces write how mirror-like they are into alpha (1 = dull); glows leave it alone
export const ADD = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
export const MIX = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
export function mat(sky, frag, o = {}) { // frag fills vec3 c (and float a, the dullness or opacity) from vP, vN, vUv, vI (instance extras), vC (instance colour), vL (local position)
  const { vert = '', uni = {}, fog = 1, flat, vpre, pre, ...p } = o; return new T.ShaderMaterial({ uniforms: { ...U, ...uni }, side: T.DoubleSide, ...p, defines: { ...(sun && !p.transparent ? { SHD: '' } : {}) }, vertexShader: /* glsl */`
    uniform float uT,uBeat; uniform vec3 uCam; varying vec3 vP,vN,vC,vL; varying vec2 vUv; varying vec4 vI; ${o.vpre || ''}
    #ifdef USE_INSTANCING
    attribute vec4 iI;
    #endif
    void main(){ vec3 p=position,n=normal; vUv=uv; vL=p; vC=vec3(1.); vI=vec4(0.); mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
      m=modelMatrix*instanceMatrix; vI=iI;
      #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
      #endif
    #endif
      ${vert.includes('//W') ? vert.split('//W')[0] : vert} vec4 w=m*vec4(p,1.); vec3 sc=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)); vN=normalize(mat3(m)*(n/max(sc,1e-6))); ${vert.includes('//W') ? vert.split('//W')[1] : ''} vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${LIB} varying vec3 vP,vN,vC,vL; varying vec2 vUv; varying vec4 vI; ${LIT} ${sky} ${o.pre || ''}
    void main(){ vec3 V=normalize(vP-uCam),N=normalize(vN); ${o.flat ? 'N=normalize(cross(dFdx(vP),dFdy(vP)));' : 'if(!gl_FrontFacing)N=-N;'} vec3 c=vec3(0.); float a=1.; { ${frag} }
      ${fog ? (o.blending === T.CustomBlending ? 'float fg=exp(-length(vP-uCam)*FOG); c*=fg; a*=fg;' : 'float fg=exp(-length(vP-uCam)*FOG); c=mix(fogc(V),c,fg); a=mix(1.,a,fg);') : ''} gl_FragColor=vec4(min(c,vec3(40.)),a); }` });
}
export function inst(g, m, L, o = {}) { // L: [{ m: Matrix4, c: Color?, i: [4]? }]
  const im = new T.InstancedMesh(g.clone(), m, Math.max(1, L.length)), I = new Float32Array(Math.max(1, L.length) * 4); L.forEach((q, i) => { im.setMatrixAt(i, q.m); im.setColorAt(i, q.c || WHITE); if (q.i) I.set(q.i, i * 4); }); if (!L.length) { im.setColorAt(0, WHITE); im.visible = false; } im.geometry.setAttribute('iI', new T.InstancedBufferAttribute(I, 4)); im.count = L.length; im.frustumCulled = !!o.cull; if (o.order) im.renderOrder = o.order; return im; }
const WHITE = new T.Color(1, 1, 1);
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function merge(L) { // [geometry, r, g, b]? -> one geometry, keeping position, normal, uv
  let nv = 0, ni = 0; L = L.map(g => { if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } return g; }); for (const g of L) { nv += g.attributes.position.count; ni += g.index.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Q = new Float32Array(nv * 2), X = new Uint32Array(ni); let v = 0, x = 0; for (const g of L) { P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) Q.set(g.attributes.uv.array, v * 2); for (let i = 0; i < g.index.count; i++) X[x++] = g.index.array[i] + v; v += g.attributes.position.count; } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setAttribute('uv', new T.BufferAttribute(Q, 2)); o.setIndex(new T.BufferAttribute(X, 1)); return o; }
// The sun's own view of the road just ahead of you: whatever it cannot see is in shadow
export class SunView {
  constructor(n) { this.n = n; this.t = new T.WebGLRenderTarget(n, n, { depthTexture: new T.DepthTexture(n, n, T.UnsignedIntType) }); const d = this.t.depthTexture; d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; this.c = new T.OrthographicCamera(-1, 1, 1, -1, 1, 700); this.c.layers.set(1); U.uShT.value = d; this.m = new T.ShaderMaterial({ side: T.DoubleSide, colorWrite: false, vertexShader: `void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
    m=modelMatrix*instanceMatrix;
    #endif
    gl_Position=projectionMatrix*viewMatrix*(m*vec4(position,1.)); }`, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' }); }
  draw(r, scene, p, f, sun, half) { const c = this.c, q = p.clone().addScaledVector(f, half * .72); c.left = c.bottom = -half; c.right = c.top = half; c.up.set(0, 1, 0); c.position.copy(q).addScaledVector(sun, 350); c.lookAt(q); c.updateMatrixWorld(); // keep to whole steps, so that edges do not crawl
    const s = half * 2 / this.n, v = q.clone().applyMatrix4(c.matrixWorldInverse), X = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 0), Y = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 1), a = q.dot(X), b = q.dot(Y); void v; c.position.addScaledVector(X, Math.round(a / s) * s - a).addScaledVector(Y, Math.round(b / s) * s - b); c.updateMatrixWorld(); c.updateProjectionMatrix(); U.uShM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); scene.overrideMaterial = this.m; r.setRenderTarget(this.t); r.clear(); r.render(scene, c); scene.overrideMaterial = null; r.setRenderTarget(null); }
  dispose() { this.t.depthTexture.dispose(); this.t.dispose(); this.m.dispose(); }
}
