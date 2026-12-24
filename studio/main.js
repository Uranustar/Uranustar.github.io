import * as T from "./lib/three-small-0.188.min.js?v=3";
import * as S from "./shapes.js?v=12";

const $ = (i) => document.getElementById(i), canvas = $("sky"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v) => ((v = clamp(v)), v * v * v * (v * (6 * v - 15) + 10)), mix = (a, b, t) => a + (b - a) * t;
const acts = [...document.querySelectorAll(".act")];

// how the camera stands in every act: distance, height, turn of the stones, sway, colours of the night, lamplight inside
const VIEW = {
  house: { d: 26, y: 1.6, r: -0.55, sway: 0.12, sky: "#0e4a57", far: "#020d13", low: "#07303a", lamp: 16, day: 0 },
  boom: { d: 10, y: 0.2, r: -0.15, sway: 0.1, sky: "#1f4249", far: "#030f14", low: "#08212a", lamp: 1, day: 0 },
  rings: { d: 18.5, y: 0.6, r: 0.4, sway: 0.5, sky: "#1a3b42", far: "#030f14", low: "#071c23", lamp: 7, day: 0 },
  name: { d: 18, y: 0, r: 0, sway: 0.07, sky: "#14606b", far: "#031c25", low: "#1b827c", lamp: 12, day: 0.22 },
  portal: { d: 17.5, y: 0, r: 0.16, sway: 0.07, sky: "#f1ebdc", far: "#3ba89f", low: "#c3cdb9", lamp: 9, day: 0.82 },
  site: { d: 19, y: 0.3, r: 0.1, sway: 0.14, sky: "#f3eee0", far: "#74c1b0", low: "#c6cfbc", lamp: 12, day: 0.92 },
  dash: { d: 19.5, y: 2.4, r: 0.5, sway: 0.12, sky: "#f4efe3", far: "#a5cdbb", low: "#c9cfbc", lamp: 12, day: 1 },
  net: { d: 18.5, y: 0, r: 0, sway: 0.5, sky: "#f3eddf", far: "#93c6b6", low: "#c4ccb8", lamp: 16, day: 1 },
  stairs: { d: 19.5, y: 1.8, r: 0.45, sway: 0.1, sky: "#f3ecde", far: "#b4d0be", low: "#c8ccb8", lamp: 14, day: 1 },
  key: { d: 17, y: 0, r: -0.12, sway: 0.09, sky: "#f4efe3", far: "#aacdbd", low: "#cacfbd", lamp: 12, day: 1 },
  home: { d: 27, y: 1.8, r: 0.5, sway: 0.12, sky: "#fbf7ee", far: "#e4e6d6", low: "#ccd3c0", lamp: 60, day: 1 },
};
const BROAD = new Set(["rings", "site", "dash", "portal", "stairs"]); // these need a step back on a phone
// light wood and soft pastels. Every act has its own sky
const LOOK = {
  fars: ["#b7d8d6", "#ecd3d6", "#c6d8e8", "#f1dccb", "#bfddcf", "#dcd8e8"], lows: ["#f1dfca", "#e3e9d6", "#f0dcd8"],
  // 0 oak, 1 sage, 2 lamplight, 3 cream, 4 rose, 5 walnut for the sign. The last number is how much of its own light a stone has
  kinds: ["vec4(mix(vec3(.57,.375,.21),vec3(.79,.575,.365),r),0.)", "vec4(mix(vec3(.17,.345,.285),vec3(.29,.49,.41),r),0.)", "vec4(mix(vec3(.96,.66,.27),vec3(1.,.78,.42),r),1.)", "vec4(mix(vec3(.80,.66,.52),vec3(.93,.82,.67),r),0.)", "vec4(mix(vec3(.72,.27,.235),vec3(.84,.38,.33),r),.4)"],
};
Object.values(VIEW).forEach((v, i) => { v.sky = "#fcf8f0"; v.far = LOOK.fars[i % 6]; v.low = LOOK.lows[i % 3]; v.day = 1; });
for (const v of Object.values(VIEW)) { v.sky = new T.Color(v.sky); v.far = new T.Color(v.far); v.low = new T.Color(v.low); }

/** A cube with soft edges out of 24 points only: every face is drawn a little smaller, and the gaps are closed with slopes that share the same points. */
function softBox(r) {
  const P = [], M = [], I = [], at = {}, h = 0.5, m = h - r;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) {
    const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s * h; p[(a + 1) % 3] = u * m; p[(a + 2) % 3] = v * m; n[a] = s;
    const c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = u; c[(a + 2) % 3] = v; at[a + "|" + c] = P.length / 3; P.push(...p); M.push(...n);
  }
  const tri = (i, j, k) => { // always facing out
    const g = (q) => new T.Vector3(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]), A = g(i), n = g(j).sub(A).cross(g(k).sub(A));
    n.dot(A.add(g(j)).add(g(k))) > 0 ? I.push(i, j, k) : I.push(i, k, j);
  };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, id = (a, c) => at[a + "|" + c];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const c = (u, v) => { const q = [0, 0, 0]; q[a] = s; q[(a + 1) % 3] = u; q[(a + 2) % 3] = v; return q; };
    quad(id(a, c(-1, -1)), id(a, c(1, -1)), id(a, c(1, 1)), id(a, c(-1, 1)));
    const b = (a + 1) % 3; for (const u of [-1, 1]) quad(id(a, c(u, -1)), id(a, c(u, 1)), id(b, c(u, 1)), id(b, c(u, -1)));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, [x, y, z]), id(1, [x, y, z]), id(2, [x, y, z]));
  const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(M, 3)); return g;
}

function start() {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const small = Math.min(innerWidth, innerHeight) < 600;
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 120), stones = new T.Group();
  scene.add(stones);
  const fill = new T.HemisphereLight("#fff3e2", "#7a4a2c", 0.5); scene.add(fill);

  // the night behind: a soft glow that changes colour with the act
  const back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, l: { value: new T.Color() }, st: { value: 1 }, t: { value: 0 }, m: { value: new T.Vector2() }, q: { value: 1 } },
    vertexShader: "varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: "varying vec2 v;uniform vec3 a,b,l;uniform vec2 m;uniform float q,st,t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec2 p=(v-m)*vec2(q,1.);float g=exp(-dot(p,p)*.62);vec3 c=mix(b,l,smoothstep(.75,-1.05,v.y));c=mix(c,a,g*.92);vec2 w=vec2(v.x*q,v.y)*26.,k=floor(w);float r=h(k);vec2 o=fract(w)-.2-.6*vec2(h(k+3.1),h(k+7.7));float star=step(.93,r)*smoothstep(.07,.0,length(o))*(.55+.45*sin(t*1.3+r*90.));c+=vec3(1.,.9,.72)*star*st*smoothstep(-.7,.5,v.y);c+=(h(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  back.frustumCulled = false; back.renderOrder = -1; scene.add(back);

  // ---- the stones ----
  const H = S.house(), N = H.length, rnd = (() => { let s = 7; return () => ((s = (s * 48271) % 2147483647) / 2147483647); })();
  const order = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const side = innerWidth > 900; // the dust stays with the stones, never over the words
  const DUST = Array.from({ length: N }, () => { const show = rnd() < 0.09; return [side ? 2.5 - rnd() * 13 : (rnd() - 0.5) * 16, side ? (rnd() - 0.5) * 13 : rnd() * 8 - 1.5, -3 - rnd() * 6, show ? 0.03 + rnd() * 0.06 : 0, rnd() < 0.35 ? 2 : 0]; });
  /** fits a shape to exactly N stones: those left over float around it as dust */
  const pack = (list, keep) => {
    const f = new Float32Array(N * 5); // place and size of all, and then the kind of all
    for (let i = 0; i < N; i++) {
      const p = list[i], o = (keep ? i : order[i]) * 4;
      if (p) { f.set([p[0], p[1], p[2], p[3]], o); f[N * 4 + o / 4] = p[4] ?? 0; }
      else { f.set(DUST[i].slice(0, 4), o); f[N * 4 + o / 4] = DUST[i][4]; }
    }
    return f;
  };
  const up = (list, y) => (side ? list : list.map((p) => [p[0], p[1] + y, p[2], p[3], p[4]])); // on a phone the words need the lower half
  const few = (list) => (list.length <= N ? list : list.filter((_, i) => Math.floor((i * N) / list.length) !== Math.floor(((i - 1) * N) / list.length)));
  const shape = { house: pack(H, true), boom: pack(S.boom(H, innerWidth > 900), true), rings: pack(few(S.rings())), name: pack(S.word("השם שלכם", N, 8.6, 0)), site: pack(few(S.site())), dash: pack(few(up(S.dash(), 1.7))), net: pack(few(S.net())), portal: pack(few(S.portal())), stairs: pack(few(S.stairs())), key: pack(few(up(S.key(), innerHeight < 740 ? -0.5 : 0.6))), home: pack(H, true) };

  const base = softBox(0.075), geo = new T.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute("position", base.attributes.position); geo.setAttribute("normal", base.attributes.normal); geo.instanceCount = N;
  const A = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage), B = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage);
  const K = new T.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(T.DynamicDrawUsage);
  /** the stones go from one shape to another */
  const load = (a, b) => { A.array.set(a.subarray(0, N * 4)); B.array.set(b.subarray(0, N * 4)); for (let i = 0; i < N; i++) { K.array[i * 2] = a[N * 4 + i]; K.array[i * 2 + 1] = b[N * 4 + i]; } A.needsUpdate = B.needsUpdate = K.needsUpdate = true; };
  const R = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) R[i] = rnd();
  geo.setAttribute("aA", A); geo.setAttribute("aB", B); geo.setAttribute("aR", new T.InstancedBufferAttribute(R, 4)); geo.setAttribute("aK", K);
  const u = { uE: { value: 0 }, uT: { value: 0 }, uM: { value: new T.Vector3(99, 0, 0) }, uP: { value: 0 }, uW: { value: new T.Vector3() }, uWt: { value: 9 }, uL: { value: 1 }, uS: { value: new T.Vector3() }, uSp: { value: 0 }, uLit: { value: 0 }, uHm: { value: 1 }, uCalm: { value: still ? 0.15 : 1 }, uPath: { value: still ? 1 : 0 }, uWk: { value: 1 } };
  const KIND = `vec4 kind(float k,float r){return k<.5?${LOOK.kinds[0]}:k<1.5?${LOOK.kinds[1]}:k<2.5?${LOOK.kinds[2]}:k<3.5?${LOOK.kinds[3]}:k<4.5?${LOOK.kinds[4]}:vec4(mix(vec3(.045,.022,.012),vec3(.085,.042,.022),r),0.);}`;
  const mat = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      attribute vec4 aA,aB,aR; attribute vec2 aK; uniform float uWk,uPath,uE,uT,uP,uWt,uSp,uCalm,uLit,uHm; uniform vec3 uM,uW,uS; varying vec4 vG; varying vec4 vF; varying float vHot,vLit;
      ${KIND}
      mat3 turn(vec3 a,float t){a=normalize(a);float s=sin(t),c=cos(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}`)
      .replace("#include <beginnormal_vertex>", `
      float e=clamp(uE*1.5-aR.x*.5,0.,1.); e=e*e*(3.-2.*e); float mid=sin(e*3.14159);
      vec3 p=mix(aA.xyz,aB.xyz,e); float s=mix(aA.w,aB.w,e);
      float isPath=step(3.4,aA.z)*step(aA.y,-3.9)*step(.2,aA.w)*uHm, laid=mix(1.,smoothstep(0.,.16,uPath*1.2-(aA.z-3.5)/4.),isPath); s*=laid; p.y+=(1.-laid)*1.3;
      vec3 dir=normalize(aR.yzw-.5+p*.08);
      p+=dir*mid*(1.2+2.8*aR.y)*uCalm; p.y+=mid*(aR.z-.35)*1.8*uCalm;
      p+=vec3(sin(uT*.7+aR.y*40.),cos(uT*.6+aR.z*40.),sin(uT*.5+aR.w*40.))*(s<.1&&p.z<-2.6?.35:.01)*uCalm;
      vec3 away=p-uM; float near=exp(-dot(away,away)*.34)*uP;
      p+=normalize(away+vec3(0.,0.,.6))*near*1.15;
      float win=abs(aA.x)<1.3&&aA.z>2.&&aA.y<-.9?0.:fract(sin(dot(floor(aA.xyz*vec3(.42,.3,.5)+.5),vec3(12.9,78.2,37.7)))*437.5)*.9+.02; vLit=mix(1.,step(win,uLit),uHm);
      float wd=distance(p,uW),wave=exp(-pow(wd-uWt*9.,2.)*.9)*exp(-uWt*1.5)*step(uWt,4.); p+=normalize(p-uW+.001)*wave*1.3*uWk;
      mat3 rot=turn(aR.yzw-.5,(mid*(2.+4.*aR.x)+near*1.6+wave*2.*uWk)*uCalm);
      vF=mix(kind(aK.x,aR.w),kind(aK.y,aR.w),e); vHot=near*.4+wave*.6+uSp*exp(-dot(p-uS,p-uS)*1.3)*.5;
      vec3 objectNormal=rot*normal;`)
      .replace("#include <begin_vertex>", "vec3 transformed=rot*position*s+p; vG=vec4(position,aR.w);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vG; varying vec4 vF; varying float vHot,vLit; uniform float uL;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=vF.rgb*mix(1.,mix(.16,1.,vLit),vF.a);\nfloat gr=sin((vG.y+vG.z)*26.+sin(vG.x*3.+vG.w*40.)*2.2+vG.w*60.)*.5+.5; diffuseColor.rgb*=mix(1.,.82+.22*gr,(1.-vF.a)*smoothstep(1.2,1.4,vF.r/vF.g));")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vF.rgb*vec3(1.05,.98,.9)*(vF.a*uL*.52*vLit)+vec3(1.,.58,.2)*(vHot*.45);");
  };
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; stones.add(mesh);

  // ---- light: a cold moon outside, a lamp inside ----
  const moon = new T.DirectionalLight("#fff0da", 1.25); moon.position.set(-7, 9, 9); scene.add(moon);
  const rim = new T.DirectionalLight("#ff9d55", 0.9); rim.position.set(9, 3, -7); scene.add(rim);
  // by day the house rests on its shadow
  const sh = document.createElement("canvas"); sh.width = sh.height = 128; { const g = sh.getContext("2d"), q = g.createRadialGradient(64, 64, 6, 64, 64, 64); q.addColorStop(0, "rgba(20,40,32,.6)"); q.addColorStop(0.45, "rgba(24,46,38,.32)"); q.addColorStop(1, "rgba(30,54,44,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const shade = new T.Mesh(new T.PlaneGeometry(19, 17), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sh), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.set(0.5, -4.04, 0.6); stones.add(shade);
  const cool = new T.Color("#a9dfe6"), warm = new T.Color("#fff0da");
  const lamp = new T.PointLight("#ffd884", 40, 0, 1.7); stones.add(lamp);
  const dot = document.createElement("canvas"); dot.width = dot.height = 128; { const g = dot.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, "rgba(255,240,210,1)"); q.addColorStop(0.12, "rgba(255,222,150,.9)"); q.addColorStop(0.4, "rgba(255,196,96,.22)"); q.addColorStop(1, "rgba(255,186,84,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const glow = new T.CanvasTexture(dot), spr = (k) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(k); stones.add(s); return s; };
  const pool = new T.Mesh(new T.PlaneGeometry(13, 11), new T.MeshBasicMaterial({ map: glow, color: "#c98a3c", transparent: true, depthWrite: false, blending: T.AdditiveBlending })); pool.rotation.x = -Math.PI / 2; pool.position.set(0, -4, 5.4); stones.add(pool);
  const spark = spr(1.3), core = spr(9); spark.material.blending = T.NormalBlending; spark.material.color.set("#f2a65a");

  // a quiet halo in front of every window and the door
  const veil = document.createElement("canvas"); veil.width = veil.height = 128; { const g = veil.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, "rgba(255,190,110,.3)"); q.addColorStop(0.45, "rgba(255,180,96,.2)"); q.addColorStop(1, "rgba(255,170,80,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const soft = new T.CanvasTexture(veil);
  const halos = [[-2.31, -1.47, 3.5, 3.6], [2.31, -1.47, 3.5, 3.6], [0, 1.68, 3.3, 2.7], [0, -2.6, 3.4, 4.4], [4.2, -1.47, 1.26, 3], [4.2, -1.47, -1.26, 3]].map(([x, y, z, k]) => { const h = spr(k); h.material.map = soft; h.position.set(x, y, z); h.material.color.set("#ff9a3c"); return h; });

  // ---- a paper plane: it leaves the upper window, goes around the house and lays the path. At the end it brings the message back ----
  // it is built like everything else here, out of wood too: very small stones of pale birch, so it is seen in front of the oak
  const paper = (() => {
    const b = softBox(0.1), bp = b.attributes.position.array, bn = b.attributes.normal.array, bi = b.index.array, P = [], M = [], C = [], I = [], c = 0.074, x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), v = new T.Vector3();
    const wing = (nose, inner, outer, oak) => { // one triangle, paved row after row from the nose back
      z.copy(nose).sub(inner).normalize(); y.copy(outer).sub(inner).cross(z).normalize(); x.copy(y).cross(z).normalize(); if (x.dot(v.copy(outer).sub(inner)) < 0) { x.negate(); y.negate(); }
      const len = nose.distanceTo(inner), wide = v.copy(outer).sub(inner).dot(x);
      for (let q = c / 2; q < len; q += c) for (let r = c / 2; r < Math.max(c * 0.9, wide * (q / len)); r += c) {
        const o = P.length / 3, t = rnd(), tone = oak ? [0.86 + t * 0.14, 0.74 + t * 0.16, 0.55 + t * 0.18] : [0.2 + t * 0.12, 0.38 + t * 0.12, 0.31 + t * 0.11];
        for (let n = 0; n < bp.length; n += 3) { v.copy(nose).addScaledVector(z, -q + bp[n + 2] * c * 0.94).addScaledVector(x, r + bp[n] * c * 0.94).addScaledVector(y, bp[n + 1] * c * 0.94); P.push(v.x, v.y, v.z); v.set(0, 0, 0).addScaledVector(x, bn[n]).addScaledVector(y, bn[n + 1]).addScaledVector(z, bn[n + 2]); M.push(v.x, v.y, v.z); C.push(...tone); }
        for (const n of bi) I.push(o + n);
      }
    };
    const V = (a, b2, d) => new T.Vector3(a, b2, d), nose = V(0, 0, 1);
    wing(nose, V(-0.06, 0, -0.75), V(-0.68, 0.12, -0.75), 1); wing(nose, V(0.06, 0, -0.75), V(0.68, 0.12, -0.75), 1); wing(nose, V(0, -0.05, -0.72), V(0, -0.36, -0.7), 0);
    const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(M, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); return g;
  })();
  const plane3 = new T.Mesh(paper, new T.MeshStandardMaterial({ vertexColors: true, emissive: "#6b5a44", emissiveIntensity: 0.4, side: T.DoubleSide, roughness: 0.72 })); plane3.visible = false; stones.add(plane3);
  const chip = softBox(0.1), puff = Array.from({ length: 16 }, (_, i) => { const m = new T.Mesh(chip, new T.MeshStandardMaterial({ color: i % 4 ? "#c9a071" : "#7fa08f", roughness: 0.72 })); m.visible = false; stones.add(m); return m; });
  const OUT = [[0, 1.68, 0.6], [0, 1.75, 4.6], [-4.4, 3.4, 5.4], [-6.8, 4.4, -0.6], [-1, 6.2, -5.6], [6, 4.4, -2.6], [6.4, 0.6, 3.6], [1.6, -2.4, 4.6], [0, -2.9, 6.6], [1.6, -1.6, 9.6], [7, 1.4, 12.4], [15, 6.5, 13]], BACK = [[16, -3, 11], [9, -1.5, 12], [1, 0.4, 10.5], [-1.6, 1.4, 7.4], [0, 1.68, 4], [0, 1.68, 0.4]];
  const along = (P, t, v) => { const x = clamp(t) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), f = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], g = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f); return v.set(g(0), g(1), g(2)); };
  const pa = new T.Vector3(), pb = new T.Vector3(), pc = new T.Vector3();
  const fly = (P, t, small) => { // where it is, where it looks, and how it leans into the turn
    const on = t > 0 && t < 1; plane3.visible = on; if (on) {
      along(P, t, pa); along(P, t + 0.012, pb); along(P, t + 0.05, pc); plane3.position.copy(pa); plane3.up.set(0, 1, 0); plane3.lookAt(stones.localToWorld(pb.clone()));
      const side = (pb.x - pa.x) * (pc.z - pb.z) - (pb.z - pa.z) * (pc.x - pb.x); plane3.rotateZ(clamp(side * 9, -0.9, 0.9)); plane3.scale.setScalar(small * smooth(t * 16) * (P === BACK ? smooth((1 - t) * 9) : 1));
    }
    puff.forEach((m, i) => { const q = t - (i + 2) * 0.0105, show = q > 0.02 && q < 0.985 && t < 1.17; m.visible = show; if (show) { along(P, q, m.position); m.rotation.set(t * 30 + i, t * 22 + i * 2, 0); m.scale.setScalar(0.13 * (1 - i / 17)); } });
  };

  // the finished work hangs in the stone window
  const shot = new T.TextureLoader().load("work.jpg", (t) => gl.initTexture(t)); shot.colorSpace = T.SRGBColorSpace; shot.anisotropy = 8;
  const pic = new T.Mesh(new T.PlaneGeometry(7.6, 4.22), new T.MeshBasicMaterial({ map: shot, transparent: true, opacity: 0, toneMapped: false })); stones.add(pic);

  // ---- picture quality follows what the device can do ----
  let ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.5);
  let wide = true;
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; wide = w > 900; gl.setPixelRatio(Math.min(ratio, Math.sqrt(1.55e6 / (w * h)))); // never more points than an ordinary laptop can draw smoothly
    gl.setSize(w, h, false);
    cam.aspect = w / h;
    // the stones stand beside the words on a wide screen, and above them on a phone
    if (wide) cam.setViewOffset(w, h, w * 0.215, 0, w, h); else cam.setViewOffset(w, h, 0, h * (innerHeight < 740 ? 0.255 : 0.2), w, h);
    cam.updateProjectionMatrix(); back.material.uniforms.q.value = w / h; back.material.uniforms.m.value.set(wide ? -0.43 : 0, wide ? 0 : 0.4);
  }
  let sized = innerWidth; addEventListener("resize", () => { if (small && innerWidth === sized) return; sized = innerWidth; size(); }); size();

  // ---- the name that is written becomes stones ----
  let tw = null, last = "";
  const change = (key, to, loose) => { if (tw) shape[tw.key].set(tw.to); tw = { key, from: shape[key].slice(), to, loose, t: 0 }; };
  // a message that moved on in the small desk is a slab that moves to the next pile
  addEventListener("desk", () => change("dash", pack(few(up(S.dash([...document.querySelectorAll("#desk button")].map((b) => +b.dataset.n)), 1.7))), 0.5));
  const spare = H.map((p, i) => (p[5] ? i : -1)).filter((i) => i >= 0);
  /** the small stones that waited inside the house climb out and become a sign over its door */
  const signed = (text, kind) => { const f = pack(H, true); S.sign(text, spare.length, kind).forEach((p, n) => { const i = spare[n]; f.set(p.slice(0, 4), i * 4); f[N * 4 + i] = p[4]; }); return f; };
  const gift = document.documentElement.dataset.for;
  const rename = () => { const own = $("name").value.trim(), v = own || "השם שלכם"; if (v === last) return; last = v; change("name", pack(S.word(v, N, 8.6, 0)), 1.6); if (!thanks) shape.home = own ? signed(own, 5) : pack(H, true); from = -1; };
  $("name").addEventListener("input", rename);
  document.fonts?.load?.('700 40px "IBM Plex Sans Hebrew"', "אבג").then(() => { last = ""; rename(); if (gift) shape.house = signed(gift, 5); from = -1; }).catch(() => {});

  // ---- the message was sent: the last house comes apart and the stones say so ----
  let thanks = 0, mailed = -1;
  const say = () => { Object.assign(VIEW.home, { d: 19, y: 0, r: 0, sway: 0.07, lamp: 12 }); change("home", pack(up(S.word("ההודעה נשלחה", N, 8.6, 0), innerHeight < 740 ? -0.6 : 1)), 1.6); };
  addEventListener("sent", () => { thanks = 1; mailed = 0; measure(); });

  // ---- the hand of the visitor ----
  const ptr = new T.Vector2(9, 9), want = new T.Vector3(99, 0, 0), ray = new T.Raycaster(), plane = new T.Plane(), q = new T.Vector3(), nrm = new T.Vector3(); let power = 0, over = 0, reach = 3.4;
  const aim = (e) => { ptr.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); over = 1; };
  addEventListener("pointermove", aim, { passive: true }); addEventListener("pointerdown", (e) => { aim(e); hit(); if (q.lengthSq()) { u.uW.value.copy(want); u.uWk.value = 1; u.uWt.value = 0; } }, { passive: true });
  document.addEventListener("pointerleave", () => (over = 0)); addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") over = 0; });
  function hit() { cam.getWorldDirection(nrm); plane.setFromNormalAndCoplanarPoint(nrm, stones.position); ray.setFromCamera(ptr, cam); if (ray.ray.intersectPlane(plane, q)) want.copy(stones.worldToLocal(q.clone())).addScaledVector(nrm.clone().transformDirection(stones.matrixWorld.clone().invert()), -reach); }

  // ---- scroll: where we are between two acts ----
  let mids = [], long = 1, floor = 1e9, was = [];
  const measure = () => { const h = innerHeight; mids = acts.map((s) => s.offsetTop + (s.offsetHeight - h) / 2); long = Math.max(1, document.documentElement.scrollHeight - h); floor = $(thanks ? "faq" : "write").offsetTop - 44; };
  measure(); addEventListener("resize", measure); new ResizeObserver(measure).observe(document.querySelector("main"));
  const place = () => {
    const y = scrollY; let i = 0; while (i < mids.length - 1 && mids[i + 1] <= y) i++;
    const t = mids[i] > y || i === mids.length - 1 ? 0 : (y - mids[i]) / (mids[i + 1] - mids[i]);
    // the words stand still, and fade as they begin to leave
    acts.forEach((s, k) => { const o = Math.round(smooth(2.35 - Math.abs(k - (i + t)) * 5.6) * 100) / 100; if (o === was[k]) return; was[k] = o; s.firstElementChild.style.opacity = o; s.classList.toggle("off", o < 0.3); });
    return i + t;
  };
  let trip = still ? 2 : 0, breath = 0, away = 0, from = -1, now = place(), soon = now, seen = 0, t0 = performance.now(), slow = 0, frames = 0;
  const look = { d: still ? 26 : 74, y: 2, r: still ? -0.55 : -1.1, lamp: 0, day: VIEW.house.day, sky: VIEW.house.sky.clone(), far: VIEW.house.far.clone(), low: VIEW.house.low.clone() }, cur = new T.Vector3(99, 0, 0);
  const flow = [...document.querySelectorAll("#flow li")], bar = document.querySelector("#rail i");

  function frame(t, draw = true) {
    const dt = Math.min(0.1, (t - t0) / 1000); t0 = t; const time = (u.uT.value += dt);
    soon = mix(soon, place(), still ? 1 : 1 - Math.exp(-dt * 10)); now = mix(now, soon, still ? 1 : 1 - Math.exp(-dt * 8)); // the stones have weight: they start softly and stop softly
    const i = Math.min(acts.length - 1, Math.floor(now + 1e-4)), f = now - i, a = acts[i].dataset.s, b = (acts[i + 1] ?? acts[i]).dataset.s, e = clamp((f - 0.16) / 0.68);
    if (tw) {
      tw.t = still ? 1 : Math.min(1, tw.t + dt / 1.1); const k = smooth(tw.t), n = shape[tw.key], P = tw.from, Q = tw.to;
      for (let j = N * 4; j < N * 5; j++) n[j] = Q[j];
      for (let j = 0; j < N * 4; j += 4) { const w = P[j] === Q[j] && P[j + 1] === Q[j + 1] ? 0 : Math.sin(k * 3.14159) * tw.loose; for (let q = 0; q < 3; q++) n[j + q] = mix(P[j + q], Q[j + q], k) + (q < 2 ? R[j + q] - 0.5 : R[j + 2] * 1.6) * w; n[j + 3] = mix(P[j + 3], Q[j + 3], k); }
      if (a === tw.key || b === tw.key) from = -1; if (tw.t === 1) tw = null;
    }
    if (from !== i) { from = i; load(shape[a], shape[b]); }
    seen = Math.min(1, seen + dt / 4.2); u.uE.value = e;
    // at first only the door is lit, far away in the night. Coming closer, the windows light up one after another
    u.uLit.value = still ? 1 : Math.max(smooth((seen - 0.25) / 0.75), clamp(now * 3));
    const va = VIEW[a], vb = VIEW[b], k = smooth(e), g = (p) => mix(va[p], vb[p], k), s = 1 - Math.exp(-dt * 6);
    const inner = (a === "house" ? 0 : a === "boom" ? 1 : a === "rings" ? 1 - k : 0) + (b === "boom" ? k : 0);
    look.d = mix(look.d, g("d"), now < 0.15 && seen < 1 ? s * 0.22 : s); look.y = mix(look.y, g("y"), s); look.r = mix(look.r, g("r") + Math.sin(time * 0.35) * g("sway") * u.uCalm.value + (over ? ptr.x * 0.16 : 0), s * 0.6); look.lamp = mix(look.lamp, g("lamp"), s); look.day = mix(look.day, g("day"), s);
    const day = look.day, home = (a === "house" || a === "home" ? 1 - k : 0) + (b === "home" || b === "house" ? k : 0);
    const inside0 = a === "house" ? k : a === "boom" ? 1 - k : 0;
    u.uHm.value = a === "house" ? 1 - k : 0; moon.color.copy(cool).lerp(warm, Math.max(day, inside0)); moon.intensity = 1.35 + 1.15 * day; pool.material.opacity = Math.min(1, home) ** 2 * (1 - day) * 0.34 * u.uLit.value; pool.visible = pool.material.opacity > 0.01; rim.intensity = 0.9 + 0.3 * day; fill.intensity = 0.42 + 1.25 * day; shade.material.opacity = Math.min(1, home) ** 3 * day * (1 - (away = mix(away, thanks && mailed < 0 ? 1 : 0, s))); shade.visible = home > 0.02;
    document.documentElement.classList.toggle("dark", day < 0.5 || scrollY > floor);
    look.sky.lerp(q2.copy(va.sky).lerp(vb.sky, k), s); look.far.lerp(q2.copy(va.far).lerp(vb.far, k), s); look.low.lerp(q2.copy(va.low).lerp(vb.low, k), s); { const w = back.material.uniforms; w.l.value.copy(look.low); w.st.value = clamp(1 - look.day * 3.2) * (1 - inner); w.t.value = time; } back.material.uniforms.a.value.copy(look.sky); back.material.uniforms.b.value.copy(look.far);
    // through the open front, close to the stones and out on the other side
    const inside = (a === "house" ? k : a === "boom" ? 1 - k : 0), far = look.d * (wide ? 1 : (innerHeight < 740 ? 1.1 : 1) * clamp(0.86 / cam.aspect, 1, 1.75) * (1 + 0.17 * mix(BROAD.has(a) ? 1 : 0, BROAD.has(b) ? 1 : 0, k)));
    cam.position.set((over ? ptr.x : 0) * 0.5, look.y + (over ? ptr.y : 0) * 0.35, far - inside * 2.2); cam.lookAt(0, 0, 0);
    stones.rotation.y = look.r + inside * 0.3; stones.rotation.z = Math.sin(time * 0.2) * 0.12 * ((a === "rings" ? 1 - k : 0) + (b === "rings" ? k : 0)); stones.updateMatrixWorld();
    reach = mix(a === "house" || a === "home" ? 3.4 : 0.5, b === "house" || b === "home" ? 3.4 : 0.5, k); // the wall of the house is closer than the letters
    // hand
    if (over) hit(); power = mix(power, over && !still ? 1 : 0, 1 - Math.exp(-dt * 4)); if (cur.x > 50) cur.copy(want); cur.lerp(want, 1 - Math.exp(-dt * 9)); u.uM.value.copy(cur); u.uP.value = power * (1 - 0.7 * inside); u.uWt.value += dt;
    // lamp, spark
    const ring = (a === "rings" ? 1 - k : 0) + (b === "rings" && a !== "rings" ? k : 0), nets = (a === "net" ? 1 - k : 0) + (b === "net" && a !== "net" ? k : 0);
    lamp.intensity = look.lamp * (0.94 + 0.06 * Math.sin(time * 2.1)); lamp.position.set(0, -Math.min(1, home), 0); u.uL.value = 0.35 + 0.65 * Math.max(a === "house" ? 1 - k : 0, b === "home" ? k : 0, a === "home" ? 1 : 0, ring * 0.6) + 0.3 * (1 - day) + 0.5 * inside;
    core.material.opacity = 0.3 * (0.04 + 0.26 * ring + 0.13 * inside + 0.12 * (a === "home" || b === "home" ? k : 0)); core.scale.setScalar(6 + ring * 2 + inside * 7);
    const ang = time * 0.9, q3 = u.uS.value; if (nets > ring) { const w = (time * 0.45) % 1, n = Math.floor(time * 0.45) % 6, P = [[-3.9, 2.1, 0.6], [3.7, 2.4, -0.7], [-3.3, -2.5, -0.8], [3.8, -2, 1], [0.4, 3.7, -1], [-0.5, -3.8, 0.8]][n]; q3.set(P[0] * w, P[1] * w, P[2] * w); } else { const z = Math.sin(ang) * 4.8; q3.set(Math.cos(ang) * 4.8, -z * 0.479, z * 0.877); const x = q3.x; q3.x = x * 0.98 - q3.y * 0.2; q3.y = x * 0.2 + q3.y * 0.98; }
    const hl = (a === "house" ? (1 - k) ** 2 : 0) * (1 - day) * u.uLit.value ** 2 * 0.55; for (const h of halos) { h.material.opacity = hl; h.visible = hl > 0.01; }
    const sp = Math.max(ring, nets); u.uSp.value = sp; spark.position.copy(q3); spark.material.opacity = sp;
    // the plane: once at the beginning, and once more with the message
    if (trip < 2) { if (now > 0.2) trip = 2; else if (seen > 0.5) trip += dt / 7.5; if (trip > 0 && !breath) { breath = 1; u.uW.value.set(0, 1.68, 3); u.uWk.value = 0.3; u.uWt.value = 0; } u.uPath.value = trip >= 2 ? 1 : clamp((trip - 0.63) / 0.13); if (mailed < 0) fly(OUT, trip, small ? 1.5 : 1.35); }
    if (mailed >= 0) { mailed += still ? 9 : dt / 3; fly(BACK, mailed, small ? 1.5 : 1.35); if (mailed >= 1) { mailed = -1; plane3.visible = false; puff.forEach((m) => (m.visible = false)); u.uW.value.set(0, 1.68, 3); u.uWk.value = 0.3; u.uWt.value = 0; say(); } }
    const step = ring > 0.35 ? Math.floor(((ang / 6.283) * 4) % 4) : -1; flow.forEach((l, j) => l.classList.toggle("on", j === step));
    const show = (a === "portal" ? 1 - smooth(e * 2.2) : 0) + (b === "portal" && a !== "portal" ? smooth((e - 0.6) * 2.5) : 0); pic.material.opacity = show; pic.visible = show > 0.01;
    bar.style.transform = `scaleY(${clamp(scrollY / long)})`;
    if (draw) gl.render(scene, cam);
    if (globalThis.byHand) return; // tests move the clock themselves
    // a tired device gets an easier picture
    if (++frames > 90 && ratio > 0.7) { slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.6); if (slow > 40) { slow = 0; ratio = Math.max(0.7, gl.getPixelRatio() * 0.85); size(); } }
    if (!document.hidden) requestAnimationFrame(frame);
  }
  const q2 = new T.Color();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { t0 = performance.now(); requestAnimationFrame(frame); } });
  gl.compile(scene, cam); gl.initTexture(glow); // everything is made ready before the first scroll
  document.documentElement.dataset.stones = N; document.documentElement.classList.add("three");
  if (globalThis.byHand) globalThis.byHand.step = (n) => { for (let i = 0; i < n; i++) frame(t0 + 50, i === n - 1); }; else requestAnimationFrame(frame);
}
try { start(); } catch (e) { console.warn("no 3D here, the words stay", e); canvas.style.display = "none"; document.querySelector("#yours .small").hidden = true; }
