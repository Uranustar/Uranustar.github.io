import * as T from "./lib/three-kit-0.188.min.js";
import * as S from "./shapes.js";

const $ = (i) => document.getElementById(i), canvas = $("sky"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v) => ((v = clamp(v)), v * v * v * (v * (6 * v - 15) + 10)), mix = (a, b, t) => a + (b - a) * t;
const acts = [...document.querySelectorAll(".act")];

// how the camera stands in every act: distance, height, turn of the stones, sway, colours of the night, lamplight inside
const VIEW = {
  house: { d: 26, y: 1.6, r: -0.55, sway: 0.12, sky: "#14535f", far: "#04161e", low: "#0d3f49", lamp: 16, day: 0 },
  boom: { d: 10, y: 0.2, r: -0.15, sway: 0.1, sky: "#5c2c12", far: "#08171c", low: "#1c0e08", lamp: 15, day: 0 },
  rings: { d: 18.5, y: 0.6, r: 0.4, sway: 0.5, sky: "#4d2a15", far: "#07161b", low: "#150c07", lamp: 14, day: 0 },
  name: { d: 18, y: 0, r: 0, sway: 0.07, sky: "#1d6a74", far: "#07242f", low: "#2a938d", lamp: 12, day: 0.22 },
  page: { d: 17.5, y: 0, r: 0.42, sway: 0.12, sky: "#ffe0bb", far: "#6cc7bb", low: "#f7a868", lamp: 12, day: 0.8 },
  site: { d: 19, y: 0.3, r: 0.1, sway: 0.14, sky: "#ffe6c8", far: "#aadccb", low: "#f5a365", lamp: 12, day: 0.92 },
  dash: { d: 19.5, y: 2.4, r: 0.5, sway: 0.12, sky: "#ffe9cf", far: "#e2e2c4", low: "#f3a164", lamp: 12, day: 1 },
  net: { d: 18.5, y: 0, r: 0, sway: 0.5, sky: "#ffdfba", far: "#fbd0a0", low: "#ee9450", lamp: 16, day: 1 },
  portal: { d: 17.5, y: 0, r: 0.16, sway: 0.07, sky: "#ffe6c8", far: "#f9cf9f", low: "#f0a05e", lamp: 9, day: 1 },
  stairs: { d: 19.5, y: 1.8, r: 0.45, sway: 0.1, sky: "#ffe2be", far: "#f8c894", low: "#ee9753", lamp: 14, day: 1 },
  num: { d: 17, y: 0, r: -0.12, sway: 0.09, sky: "#ffeacf", far: "#fbd4a6", low: "#f3a96c", lamp: 12, day: 1 },
  home: { d: 27, y: 1.8, r: 0.5, sway: 0.12, sky: "#fffaf0", far: "#ffe4bf", low: "#ffc98f", lamp: 60, day: 1 },
};
const BROAD = new Set(["rings", "site", "dash", "portal", "stairs"]); // these need a step back on a phone
for (const v of Object.values(VIEW)) { v.sky = new T.Color(v.sky); v.far = new T.Color(v.far); v.low = new T.Color(v.low); }

function start() {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const small = Math.min(innerWidth, innerHeight) < 600;
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 120), stones = new T.Group();
  scene.add(stones);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.05).texture; scene.environmentIntensity = 0.2;

  // the night behind: a soft glow that changes colour with the act
  const back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, l: { value: new T.Color() }, st: { value: 1 }, t: { value: 0 }, m: { value: new T.Vector2() }, q: { value: 1 } },
    vertexShader: "varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: "varying vec2 v;uniform vec3 a,b,l;uniform vec2 m;uniform float q,st,t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec2 p=(v-m)*vec2(q,1.);float g=exp(-dot(p,p)*.62);vec3 c=mix(b,l,smoothstep(.75,-1.05,v.y));c=mix(c,a,g*.92);vec2 w=vec2(v.x*q,v.y)*26.,k=floor(w);float r=h(k);vec2 o=fract(w)-.2-.6*vec2(h(k+3.1),h(k+7.7));float star=step(.93,r)*smoothstep(.07,.0,length(o))*(.55+.45*sin(t*1.3+r*90.));c+=vec3(1.,.9,.72)*star*st*smoothstep(-.7,.5,v.y);c+=(h(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  back.frustumCulled = false; back.renderOrder = -1; scene.add(back);

  // ---- the stones ----
  const H = S.house(), N = H.length, rnd = (() => { let s = 7; return () => ((s = (s * 48271) % 2147483647) / 2147483647); })();
  const order = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  /** fits a shape to exactly N stones: those left over float around it as dust */
  const pack = (list, keep) => {
    const f = new Float32Array(N * 5); // place and size of all, and then the kind of all
    for (let i = 0; i < N; i++) {
      const p = list[i], o = (keep ? i : order[i]) * 4;
      if (p) { f.set([p[0], p[1], p[2], p[3]], o); f[N * 4 + o / 4] = p[4] ?? 0; }
      else { const show = rnd() < 0.16; f.set([(rnd() - 0.5) * 26, (rnd() - 0.5) * 14, -3 - rnd() * 12, show ? 0.03 + rnd() * 0.06 : 0], o); f[N * 4 + o / 4] = rnd() < 0.35 ? 2 : 0; }
    }
    return f;
  };
  const few = (list) => (list.length <= N ? list : list.filter((_, i) => Math.floor((i * N) / list.length) !== Math.floor(((i - 1) * N) / list.length)));
  const shape = { house: pack(H, true), boom: pack(S.boom(H, innerWidth > 900), true), rings: pack(few(S.rings())), name: pack(S.word("השם שלכם", N)), page: pack(few(S.page())), site: pack(few(S.site())), dash: pack(few(S.dash())), net: pack(few(S.net())), portal: pack(few(S.portal())), stairs: pack(few(S.stairs())), num: pack(S.word("98+", N, 6.8, 0)), home: pack(H, true) };

  const base = new T.RoundedBoxGeometry(1, 1, 1, 1, 0.09), geo = new T.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute("position", base.attributes.position); geo.setAttribute("normal", base.attributes.normal); geo.instanceCount = N;
  const A = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage), B = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage);
  const K = new T.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(T.DynamicDrawUsage);
  /** the stones go from one shape to another */
  const load = (a, b) => { A.array.set(a.subarray(0, N * 4)); B.array.set(b.subarray(0, N * 4)); for (let i = 0; i < N; i++) { K.array[i * 2] = a[N * 4 + i]; K.array[i * 2 + 1] = b[N * 4 + i]; } A.needsUpdate = B.needsUpdate = K.needsUpdate = true; };
  const R = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) R[i] = rnd();
  geo.setAttribute("aA", A); geo.setAttribute("aB", B); geo.setAttribute("aR", new T.InstancedBufferAttribute(R, 4)); geo.setAttribute("aK", K);
  const u = { uE: { value: 0 }, uT: { value: 0 }, uM: { value: new T.Vector3(99, 0, 0) }, uP: { value: 0 }, uW: { value: new T.Vector3() }, uWt: { value: 9 }, uL: { value: 1 }, uS: { value: new T.Vector3() }, uSp: { value: 0 }, uLit: { value: 0 }, uHm: { value: 1 }, uCalm: { value: still ? 0.15 : 1 } };
  const mat = new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.02 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      attribute vec4 aA,aB,aR; attribute vec2 aK; uniform float uE,uT,uP,uWt,uSp,uCalm,uLit,uHm; uniform vec3 uM,uW,uS; varying vec4 vF; varying float vHot,vLit;
      vec4 kind(float k,float r){return k<.5?vec4(mix(vec3(.008,.062,.044),vec3(.022,.125,.088),r),0.):k<1.5?vec4(mix(vec3(.58,.115,.02),vec3(.80,.20,.035),r),0.):k<2.5?vec4(.95,.55,.2,1.):vec4(mix(vec3(.66,.47,.29),vec3(.88,.70,.48),r),0.);}
      mat3 turn(vec3 a,float t){a=normalize(a);float s=sin(t),c=cos(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}`)
      .replace("#include <beginnormal_vertex>", `
      float e=clamp(uE*1.5-aR.x*.5,0.,1.); e=e*e*(3.-2.*e); float mid=sin(e*3.14159);
      vec3 p=mix(aA.xyz,aB.xyz,e); float s=mix(aA.w,aB.w,e);
      vec3 dir=normalize(aR.yzw-.5+p*.08);
      p+=dir*mid*(1.2+2.8*aR.y)*uCalm; p.y+=mid*(aR.z-.35)*1.8*uCalm;
      p+=vec3(sin(uT*.7+aR.y*40.),cos(uT*.6+aR.z*40.),sin(uT*.5+aR.w*40.))*(s<.1?.35:.01)*uCalm;
      vec3 away=p-uM; float near=exp(-dot(away,away)*.34)*uP;
      p+=normalize(away+vec3(0.,0.,.6))*near*1.15;
      float win=abs(aA.x)<1.3&&aA.z>2.&&aA.y<-.9?0.:fract(sin(dot(floor(aA.xyz*vec3(.42,.3,.5)+.5),vec3(12.9,78.2,37.7)))*437.5)*.9+.02; vLit=mix(1.,step(win,uLit),uHm);
      float wd=distance(p,uW),wave=exp(-pow(wd-uWt*9.,2.)*.9)*exp(-uWt*1.5)*step(uWt,4.); p+=normalize(p-uW+.001)*wave*1.3;
      mat3 rot=turn(aR.yzw-.5,(mid*(2.+4.*aR.x)+near*1.6+wave*2.)*uCalm);
      vF=mix(kind(aK.x,aR.w),kind(aK.y,aR.w),e); vHot=near*.4+wave*.6+uSp*exp(-dot(p-uS,p-uS)*1.3)*.5;
      vec3 objectNormal=rot*normal;`)
      .replace("#include <begin_vertex>", "vec3 transformed=rot*position*s+p;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vF; varying float vHot,vLit; uniform float uL;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=vF.rgb*mix(1.,mix(.16,1.,vLit),vF.a);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vec3(1.,.58,.2)*(vF.a*uL*.4*vLit+vHot*.45);");
  };
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; stones.add(mesh);

  // ---- light: a cold moon outside, a lamp inside ----
  const moon = new T.DirectionalLight("#fff0da", 1.25); moon.position.set(-7, 9, 9); scene.add(moon);
  const rim = new T.DirectionalLight("#ff9d55", 0.9); rim.position.set(9, 3, -7); scene.add(rim);
  // by day the house rests on its shadow
  const sh = document.createElement("canvas"); sh.width = sh.height = 128; { const g = sh.getContext("2d"), q = g.createRadialGradient(64, 64, 6, 64, 64, 64); q.addColorStop(0, "rgba(70,24,8,.75)"); q.addColorStop(0.45, "rgba(90,34,12,.42)"); q.addColorStop(1, "rgba(110,45,18,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const shade = new T.Mesh(new T.PlaneGeometry(19, 17), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sh), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.set(0.5, -4.04, 0.6); stones.add(shade);
  const cool = new T.Color("#a9dfe6"), warm = new T.Color("#fff0da");
  const lamp = new T.PointLight("#ffd884", 40, 0, 1.7); stones.add(lamp);
  const dot = document.createElement("canvas"); dot.width = dot.height = 128; { const g = dot.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, "rgba(255,240,210,1)"); q.addColorStop(0.12, "rgba(255,222,150,.9)"); q.addColorStop(0.4, "rgba(255,196,96,.22)"); q.addColorStop(1, "rgba(255,186,84,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const glow = new T.CanvasTexture(dot), spr = (k) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(k); stones.add(s); return s; };
  const pool = new T.Mesh(new T.PlaneGeometry(13, 11), new T.MeshBasicMaterial({ map: glow, color: "#c98a3c", transparent: true, depthWrite: false, blending: T.AdditiveBlending })); pool.rotation.x = -Math.PI / 2; pool.position.set(0, -4, 5.4); stones.add(pool);
  const spark = spr(1.9), core = spr(9), sparkLight = new T.PointLight("#ffdc94", 0, 0, 2); stones.add(sparkLight);

  // the finished work hangs in the stone window
  const shot = new T.TextureLoader().load("work.jpg"); shot.colorSpace = T.SRGBColorSpace; shot.anisotropy = 8;
  const pic = new T.Mesh(new T.PlaneGeometry(7.6, 4.22), new T.MeshBasicMaterial({ map: shot, transparent: true, opacity: 0, toneMapped: false })); stones.add(pic);

  // ---- picture quality follows what the device can do ----
  let ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.75), composer = null, bloom = null;
  if (!small) {
    composer = new T.EffectComposer(gl, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));
    composer.addPass(new T.RenderPass(scene, cam)); bloom = new T.UnrealBloomPass(new T.Vector2(1, 1), 0.26, 0.6, 0.9); composer.addPass(bloom); composer.addPass(new T.OutputPass());
  }
  let wide = true;
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; wide = w > 900; gl.setPixelRatio(ratio); gl.setSize(w, h, false); if (composer) { composer.setPixelRatio(ratio); composer.setSize(w, h); }
    cam.aspect = w / h;
    // the stones stand beside the words on a wide screen, and above them on a phone
    if (wide) cam.setViewOffset(w, h, w * 0.215, 0, w, h); else cam.setViewOffset(w, h, 0, h * 0.2, w, h);
    cam.updateProjectionMatrix(); back.material.uniforms.q.value = w / h; back.material.uniforms.m.value.set(wide ? -0.43 : 0, wide ? 0 : 0.4);
  }
  addEventListener("resize", size); size();

  // ---- the name that is written becomes stones ----
  let tw = null, last = "";
  const rename = () => { const v = $("name").value.trim() || "השם שלכם"; if (v === last) return; last = v; const to = pack(S.word(v, N)); tw = { from: shape.name.slice(), to, t: 0 }; };
  $("name").addEventListener("input", rename);
  document.fonts?.load?.('800 40px "Heebo"', "אבג").then(() => { last = ""; rename(); shape.num = pack(S.word("98+", N, 6.8, 0)); from = -1; }).catch(() => {});

  // ---- the hand of the visitor ----
  const ptr = new T.Vector2(9, 9), want = new T.Vector3(99, 0, 0), ray = new T.Raycaster(), plane = new T.Plane(), q = new T.Vector3(), nrm = new T.Vector3(); let power = 0, over = 0, reach = 3.4;
  const aim = (e) => { ptr.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); over = 1; };
  addEventListener("pointermove", aim, { passive: true }); addEventListener("pointerdown", (e) => { aim(e); hit(); if (q.lengthSq()) { u.uW.value.copy(want); u.uWt.value = 0; } }, { passive: true });
  document.addEventListener("pointerleave", () => (over = 0)); addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") over = 0; });
  function hit() { cam.getWorldDirection(nrm); plane.setFromNormalAndCoplanarPoint(nrm, stones.position); ray.setFromCamera(ptr, cam); if (ray.ray.intersectPlane(plane, q)) want.copy(stones.worldToLocal(q.clone())).addScaledVector(nrm.clone().transformDirection(stones.matrixWorld.clone().invert()), -reach); }

  // ---- scroll: where we are between two acts ----
  const place = () => {
    const mid = innerHeight / 2, m = acts.map((s) => { const b = s.getBoundingClientRect(); return b.top + b.height / 2 - mid; });
    let i = 0; while (i < m.length - 1 && m[i + 1] <= 0) i++;
    const t = m[i] > 0 || i === m.length - 1 ? 0 : -m[i] / (m[i + 1] - m[i]);
    acts.forEach((s, k) => { const d = Math.abs(k - (i + t)), o = clamp(1.75 - d * 3.6); const st = s.firstElementChild.style; st.setProperty("--o", o.toFixed(3)); st.setProperty("--y", `${((k - (i + t)) * (still ? 0 : 60)).toFixed(1)}px`); s.classList.toggle("off", o < 0.3); });
    return i + t;
  };
  let from = -1, now = place(), seen = 0, t0 = performance.now(), slow = 0, frames = 0;
  const look = { d: still ? 26 : 74, y: 2, r: still ? -0.55 : -1.1, lamp: 0, day: 0, sky: new T.Color("#14535f"), far: new T.Color("#04161e"), low: new T.Color("#0d3f49") }, cur = new T.Vector3(99, 0, 0);
  const flow = [...document.querySelectorAll("#flow li")], bar = document.querySelector("#rail i");

  function frame(t, draw = true) {
    const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; const time = (u.uT.value += dt);
    now = mix(now, place(), still ? 1 : 1 - Math.exp(-dt * 5)); // the stones have weight: they follow the scroll a moment later
    const i = Math.min(acts.length - 1, Math.floor(now + 1e-4)), f = now - i, a = acts[i].dataset.s, b = (acts[i + 1] ?? acts[i]).dataset.s, e = clamp((f - 0.16) / 0.68);
    if (tw) { tw.t = still ? 1 : Math.min(1, tw.t + dt / 1.1); const k = smooth(tw.t), n = shape.name; for (let j = N * 4; j < N * 5; j++) n[j] = tw.to[j]; for (let j = 0; j < N * 4; j += 4) { const w = Math.sin(k * 3.14159) * 1.6; n[j] = mix(tw.from[j], tw.to[j], k) + (R[j] - 0.5) * w; n[j + 1] = mix(tw.from[j + 1], tw.to[j + 1], k) + (R[j + 1] - 0.5) * w; n[j + 2] = mix(tw.from[j + 2], tw.to[j + 2], k) + R[j + 2] * w * 1.6; n[j + 3] = mix(tw.from[j + 3], tw.to[j + 3], k); } if (a === "name" || b === "name") from = -1; if (tw.t === 1) tw = null; }
    if (from !== i) { from = i; load(shape[a], shape[b]); }
    seen = Math.min(1, seen + dt / 4.2); u.uE.value = e;
    // at first only the door is lit, far away in the night. Coming closer, the windows light up one after another
    u.uLit.value = still ? 1 : Math.max(smooth((seen - 0.25) / 0.75), clamp(now * 3));
    const va = VIEW[a], vb = VIEW[b], k = smooth(e), g = (p) => mix(va[p], vb[p], k), s = 1 - Math.exp(-dt * 6);
    const inner = (a === "house" ? 0 : a === "boom" ? 1 : a === "rings" ? 1 - k : 0) + (b === "boom" ? k : 0);
    look.d = mix(look.d, g("d"), now < 0.15 && seen < 1 ? s * 0.22 : s); look.y = mix(look.y, g("y"), s); look.r = mix(look.r, g("r") + Math.sin(time * 0.35) * g("sway") * u.uCalm.value + (over ? ptr.x * 0.16 : 0), s * 0.6); look.lamp = mix(look.lamp, g("lamp"), s); look.day = mix(look.day, g("day"), s);
    const day = look.day, home = (a === "house" || a === "home" ? 1 - k : 0) + (b === "home" || b === "house" ? k : 0);
    u.uHm.value = a === "house" ? 1 - k : 0; moon.color.copy(cool).lerp(warm, day); moon.intensity = 1.35 + 1.15 * day; pool.material.opacity = Math.min(1, home) ** 2 * (1 - day) * 0.34 * u.uLit.value; pool.visible = pool.material.opacity > 0.01; rim.intensity = 0.9 + 0.3 * day; scene.environmentIntensity = 0.16 + 0.3 * day; if (bloom) bloom.strength = 0.2 * (1 - day); shade.material.opacity = Math.min(1, home) ** 3 * day; shade.visible = home > 0.02;
    document.documentElement.classList.toggle("dark", day < 0.5);
    look.sky.lerp(q2.copy(va.sky).lerp(vb.sky, k), s); look.far.lerp(q2.copy(va.far).lerp(vb.far, k), s); look.low.lerp(q2.copy(va.low).lerp(vb.low, k), s); { const w = back.material.uniforms; w.l.value.copy(look.low); w.st.value = clamp(1 - look.day * 3.2) * (1 - inner); w.t.value = time; } back.material.uniforms.a.value.copy(look.sky); back.material.uniforms.b.value.copy(look.far);
    // through the open front, close to the stones and out on the other side
    const inside = (a === "house" ? k : a === "boom" ? 1 - k : 0), far = look.d * (wide ? 1 : clamp(0.86 / cam.aspect, 1, 1.75) * (1 + 0.17 * mix(BROAD.has(a) ? 1 : 0, BROAD.has(b) ? 1 : 0, k)));
    cam.position.set((over ? ptr.x : 0) * 0.5, look.y + (over ? ptr.y : 0) * 0.35, far - inside * 2.2); cam.lookAt(0, 0, 0);
    stones.rotation.y = look.r + (a === "house" ? k * 0.3 : 0); stones.rotation.z = a === "rings" || b === "rings" ? Math.sin(time * 0.2) * 0.12 : 0; stones.updateMatrixWorld();
    reach = mix(a === "house" || a === "home" ? 3.4 : 0.5, b === "house" || b === "home" ? 3.4 : 0.5, k); // the wall of the house is closer than the letters
    // hand
    if (over) hit(); power = mix(power, over && !still ? 1 : 0, 1 - Math.exp(-dt * 4)); if (cur.x > 50) cur.copy(want); cur.lerp(want, 1 - Math.exp(-dt * 9)); u.uM.value.copy(cur); u.uP.value = power * (1 - 0.7 * inside); u.uWt.value += dt;
    // lamp, spark
    const ring = (a === "rings" ? 1 - k : 0) + (b === "rings" && a !== "rings" ? k : 0), nets = (a === "net" ? 1 - k : 0) + (b === "net" && a !== "net" ? k : 0);
    lamp.intensity = look.lamp * (0.94 + 0.06 * Math.sin(time * 2.1)); lamp.position.set(0, a === "house" || b === "house" || b === "home" ? -1 : 0, 0); u.uL.value = 0.35 + 0.65 * Math.max(a === "house" ? 1 - k : 0, b === "home" ? k : 0, a === "home" ? 1 : 0, ring * 0.6) + 0.55 * (1 - day);
    core.material.opacity = 0.04 + 0.2 * ring + 0.12 * inside + 0.12 * (a === "home" || b === "home" ? k : 0); core.scale.setScalar(6 + ring * 2);
    const ang = time * 0.9, q3 = u.uS.value; if (nets > ring) { const w = (time * 0.45) % 1, n = Math.floor(time * 0.45) % 6, P = [[-3.9, 2.1, 0.6], [3.7, 2.4, -0.7], [-3.3, -2.5, -0.8], [3.8, -2, 1], [0.4, 3.7, -1], [-0.5, -3.8, 0.8]][n]; q3.set(P[0] * w, P[1] * w, P[2] * w); } else { const z = Math.sin(ang) * 4.8; q3.set(Math.cos(ang) * 4.8, -z * 0.479, z * 0.877); const x = q3.x; q3.x = x * 0.98 - q3.y * 0.2; q3.y = x * 0.2 + q3.y * 0.98; }
    const sp = Math.max(ring, nets); u.uSp.value = sp; spark.position.copy(q3); spark.material.opacity = sp; sparkLight.position.copy(q3); sparkLight.intensity = sp * 12;
    const step = ring > 0.35 ? Math.floor(((ang / 6.283) * 4) % 4) : -1; flow.forEach((l, j) => l.classList.toggle("on", j === step));
    const show = (a === "portal" ? 1 - smooth(e * 2.2) : 0) + (b === "portal" && a !== "portal" ? smooth((e - 0.6) * 2.5) : 0); pic.material.opacity = show; pic.visible = show > 0.01;
    bar.style.transform = `scaleY(${clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`;
    if (draw) composer ? composer.render(dt) : gl.render(scene, cam);
    if (globalThis.byHand) return; // tests move the clock themselves
    // a tired device gets an easier picture
    if (++frames > 30 && frames < 400 && dt > 0.034) { if (++slow === 25) { if (composer) { composer = null; } ratio = Math.min(ratio, 1.25); size(); } if (slow === 60) { ratio = 0.85; size(); } }
    if (!document.hidden) requestAnimationFrame(frame);
  }
  const q2 = new T.Color();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { t0 = performance.now(); requestAnimationFrame(frame); } });
  document.documentElement.dataset.stones = N; document.documentElement.classList.add("three");
  if (globalThis.byHand) globalThis.byHand.step = (n) => { for (let i = 0; i < n; i++) frame(t0 + 50, i === n - 1); }; else requestAnimationFrame(frame);
}
try { start(); } catch (e) { console.warn("no 3D here, the words stay", e); canvas.style.display = "none"; document.querySelector("#yours .small").hidden = true; }
