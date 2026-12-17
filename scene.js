// The 3D world: cosy room, placeholder avatar, hologram scan, interest props.
// The avatar is built from primitives for now — it will be swapped for a
// rigged GLB of Tyler later (see buildAvatar()).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ───────── helpers ─────────
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeIn = (t) => t * t * t;
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const rbox = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });

function put(geo, material, parent, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  if (Array.isArray(rot)) m.rotation.set(...rot);
  if (Array.isArray(scale)) m.scale.set(...scale); else m.scale.setScalar(scale);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Avatar outfit: "casual" (jersey-style tee, shorts, sneakers) or "formal" (white shirt, black tie)
const OUTFIT = "hoodie"; // "hoodie" | "casual" | "formal"

const COLORS = {
  cream: new THREE.Color("#f3e6d3"),
  night: new THREE.Color("#1b1724"),
  peach: new THREE.Color("#f6dcc4"),
};

// ───────── hologram shader ─────────
const holoUniforms = {
  uTime: { value: 0 },
  uScanY: { value: -10 },
  uColor: { value: new THREE.Color(1.0, 0.62, 0.22) },
};
const solidPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 10); // keeps y >= scanY
const holoPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -10); // keeps y <= scanY

const holoMat = new THREE.ShaderMaterial({
  uniforms: holoUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  clipping: true,
  clippingPlanes: [holoPlane],
  vertexShader: /* glsl */ `
    #include <clipping_planes_pars_vertex>
    varying vec3 vN; varying vec3 vView; varying vec3 vWorld;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vView = -mvPosition.xyz;
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
    }`,
  fragmentShader: /* glsl */ `
    #include <clipping_planes_pars_fragment>
    uniform float uTime; uniform float uScanY; uniform vec3 uColor;
    varying vec3 vN; varying vec3 vView; varying vec3 vWorld;
    void main() {
      #include <clipping_planes_fragment>
      float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.0);
      float lines = smoothstep(0.75, 1.0, fract(vWorld.y * 26.0 - uTime * 0.8));
      float edge = smoothstep(0.14, 0.0, uScanY - vWorld.y);
      float flicker = 0.92 + 0.08 * sin(uTime * 23.0 + vWorld.y * 4.0);
      float a = (0.10 + fres * 0.8 + lines * 0.22 + edge * 0.9) * flicker;
      vec3 col = uColor * (0.55 + fres * 1.3) + edge * vec3(1.0, 0.85, 0.6);
      gl_FragColor = vec4(col * a, a);
    }`,
});

function glowMat(fragBody, extraUniforms = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: holoUniforms.uTime, uColor: holoUniforms.uColor, uOpacity: { value: 1 }, ...extraUniforms },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main(){ ${fragBody} }`,
  });
}

// ───────── avatar ─────────
// Joint hierarchy (all face +z):
// root › pelvis › torso › head / shoulder › elbow ;  pelvis › hip › knee
const JOINTS = ["pelvis", "torso", "head", "shL", "shR", "elL", "elR", "hipL", "hipR", "knL", "knR"];
const POSES = {
  stand: { shL: [0.05, 0, 0.12], shR: [0.05, 0, -0.12], elL: [-0.15, 0, 0], elR: [-0.15, 0, 0] },
  sit: {
    hipL: [-1.55, 0, 0.06], hipR: [-1.55, 0, -0.06], knL: [1.45, 0, 0], knR: [1.45, 0, 0],
    torso: [0.1, 0, 0], head: [0.05, 0, 0],
    shL: [-0.6, 0, 0.12], shR: [-0.6, 0, -0.12], elL: [-0.8, 0.3, 0], elR: [-0.8, -0.3, 0],
  },
  scan: { shL: [0, 0, 0.42], shR: [0, 0, -0.42], elL: [-0.1, 0, 0.08], elR: [-0.1, 0, -0.08], hipL: [0, 0, 0.06], hipR: [0, 0, -0.06] },
  present: {
    shL: [-0.4, 0, 0.9], elL: [-0.55, 0, 0.25], shR: [0.08, 0, -0.14], elR: [-0.25, 0, 0],
    head: [0, 0.3, 0.06], torso: [0, 0.12, 0],
  },
  wave: {
    shR: [-0.15, 0, -2.6], elR: [0, 0, -0.35], shL: [0.15, 0, 0.18], elL: [-0.2, 0, 0],
    head: [0, -0.15, -0.08], torso: [0, -0.08, 0],
  },
};
const getPose = (name, j) => (POSES[name][j] || [0, 0, 0]);

function buildAvatar() {
  const root = new THREE.Group();
  const J = {};
  const mats = [];
  const amat = (c, o) => { const m = std(c, { clippingPlanes: [solidPlane], clipShadows: true, ...o }); mats.push(m); return m; };
  const skin = amat("#ebc5a0"), skin2 = amat("#dfb08a"), hair = amat("#1c1716", { roughness: 0.55 });
  const casual = OUTFIT === "casual";
  const hoodie = OUTFIT === "hoodie";
  const hoodMat = amat("#1b1b20", { roughness: 0.95 }), pocketMat = amat("#25252b", { roughness: 0.95 });
  const sweat = amat("#8d9097", { roughness: 1 }), sweatD = amat("#767981", { roughness: 1 }), cord = amat("#e9e6df");
  const shirt = hoodie ? hoodMat : amat("#f6f3ee");
  const pants = hoodie ? sweat : amat(casual ? "#2b2c33" : "#23242c");
  const shoe = amat(hoodie ? "#f4f1ea" : casual ? "#f7f2ea" : "#1f1f25");
  const sole = amat(hoodie ? "#d6d3cc" : casual ? "#e8743b" : "#101014");
  const sleeve = amat("#1c1c22"), trim = amat("#e8743b"), sock = amat("#f7f2ea");
  const dark = amat("#1d1512", { roughness: 0.25 }), white = amat("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.8 });
  const blush = amat("#f2a58e");

  const pelvis = (J.pelvis = new THREE.Group());
  pelvis.position.y = 0.79;
  root.add(pelvis);
  put(new THREE.SphereGeometry(0.3, 24, 16), pants, pelvis, [0, 0.03, 0], 0, [1.05, 0.62, 0.82]);

  const torso = (J.torso = new THREE.Group());
  pelvis.add(torso);
  put(new THREE.CapsuleGeometry(0.3, 0.34, 8, 24), shirt, torso, [0, 0.38, 0], 0, [1.08, 1, 0.82]);
  if (!hoodie) put(new THREE.TorusGeometry(0.17, 0.06, 10, 28), casual ? sleeve : shirt, torso, [0, 0.79, 0], [Math.PI / 2, 0, 0]);
  if (hoodie) {
    // bunched hood behind the neck, rim at the front, drawstrings, kangaroo pocket
    put(new THREE.SphereGeometry(0.22, 24, 16), hoodMat, torso, [0, 0.76, -0.17], 0, [1.25, 0.85, 0.75]);
    put(new THREE.TorusGeometry(0.19, 0.075, 12, 32), hoodMat, torso, [0, 0.8, -0.03], [Math.PI / 2 - 0.25, 0, 0]);
    put(new THREE.TorusGeometry(0.15, 0.03, 8, 28), pocketMat, torso, [0, 0.81, 0.04], [Math.PI / 2 - 0.2, 0, 0]);
    [-1, 1].forEach((s) => {
      put(new THREE.CylinderGeometry(0.009, 0.009, 0.17, 8), cord, torso, [0.06 * s, 0.63, 0.232], [0.1, 0, 0.04 * s], 1, false);
      put(new THREE.SphereGeometry(0.016, 8, 6), cord, torso, [0.065 * s, 0.54, 0.238], 0, 1, false);
    });
    put(rbox(0.4, 0.14, 0.04, 0.03), pocketMat, torso, [0, 0.14, 0.236], [-0.15, 0, 0]);
    put(rbox(0.012, 0.13, 0.045, 0.005), hoodMat, torso, [-0.2, 0.15, 0.226], [-0.15, 0, -0.25], 1, false);
    put(rbox(0.012, 0.13, 0.045, 0.005), hoodMat, torso, [0.2, 0.15, 0.226], [-0.15, 0, 0.25], 1, false);
  } else if (casual) {
    // jersey-style orange trim (no logos)
    put(new THREE.TorusGeometry(0.19, 0.016, 8, 28), trim, torso, [0, 0.8, 0], [Math.PI / 2, 0, 0]);
    put(rbox(0.5, 0.025, 0.02, 0.01), trim, torso, [0, 0.45, 0.253]);
    put(rbox(0.36, 0.018, 0.02, 0.01), trim, torso, [0, 0.4, 0.253]);
  } else {
    // black tie
    put(rbox(0.1, 0.07, 0.05, 0.02), dark, torso, [0, 0.745, 0.2]);
    put(rbox(0.1, 0.2, 0.025, 0.01), dark, torso, [0, 0.64, 0.228], [0.3, 0, 0]);
    put(rbox(0.12, 0.26, 0.025, 0.01), dark, torso, [0, 0.4, 0.258]);
  }
  put(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 16), skin, torso, [0, 0.84, 0]);

  // head
  const head = (J.head = new THREE.Group());
  head.position.y = 0.86;
  torso.add(head);
  put(new THREE.SphereGeometry(0.5, 40, 32), skin, head, [0, 0.42, 0], 0, [1.04, 0.93, 0.92]);
  // ── hair, modelled on Tyler's photos: tapered sides with ears showing, textured top,
  //    and a fringe that sweeps across the forehead, ending just above the eyebrows ──
  const stub = amat("#1f1a19", { roughness: 0.8 });
  const HS = [1.04, 0.93, 0.92]; // same squash as the head so the hair hugs the skull
  const PI = Math.PI;
  // scalp cap (tilted back a touch so the hairline sits high at the front)
  put(new THREE.SphereGeometry(0.518, 48, 24, 0, PI * 2, 0, PI * 0.4), hair, head, [0, 0.42, 0], [-0.16, 0, 0], HS);
  // short tapered sides (above the ears) and nape
  put(new THREE.SphereGeometry(0.508, 48, 18, 2.32, 4.78, PI * 0.3, PI * 0.18), stub, head, [0, 0.42, 0], 0, HS);
  put(new THREE.SphereGeometry(0.508, 48, 20, PI * 1.2, PI * 0.6, PI * 0.34, PI * 0.44), stub, head, [0, 0.42, 0], 0, HS);
  [-1, 1].forEach((s) => put(rbox(0.06, 0.22, 0.05, 0.02), stub, head, [0.49 * s, 0.44, 0.17], [0, 1.24 * s, 0]));
  // fringe: overlapping locks that curve around the forehead
  const lock = (x, y, z, sx, sy, sz, rx, ry, rz) => {
    const m = put(new THREE.SphereGeometry(1, 14, 10), hair, head, [x, y, z], 0, [sx, sy, sz]);
    m.rotation.order = "YXZ";
    m.rotation.set(rx, ry, rz);
    return m;
  };
  const N_LOCKS = 15;
  for (let i = 0; i < N_LOCKS; i++) {
    const u = i / (N_LOCKS - 1), a = (u - 0.5) * 2.4, edge = Math.abs(u - 0.5) * 2;
    // thick, slightly choppy bangs: bottom edge ~eyebrow height in the middle, longer over the temples
    const bottom = 0.6 - 0.1 * Math.pow(edge, 1.6) - 0.022 * ((i % 3) - 1);
    const top = 0.8 - 0.03 * edge;
    const len = (top - bottom) / 2;
    const y = top - len;
    // point on the skull ellipsoid at this height, pushed out so the lock sits on the surface
    const dy = (y - 0.42) / 0.465, f = Math.sqrt(Math.max(0.05, 1 - dy * dy));
    const out = 0.055;
    const x = (0.52 * f + out) * Math.sin(a), z = (0.46 * f + out) * Math.cos(a);
    lock(x, y, z, 0.085 + 0.012 * (i % 3), len, 0.06, 0.2, a, 0.35 * Math.sin(a) + 0.06 * ((i % 2) - 0.5));
  }
  // textured volume on top, combed forward and slightly to one side
  put(new THREE.SphereGeometry(0.3, 28, 16), hair, head, [-0.02, 0.88, 0.08], [0.22, 0, 0.05], [1.0, 0.3, 0.8]);
  [[-0.24, 0.92, 0.08, 0.5], [-0.11, 0.95, 0.12, 0.22], [0.03, 0.96, 0.14, -0.04], [0.17, 0.94, 0.1, -0.3], [0.28, 0.9, 0.04, -0.52]].forEach(([x, y, z, ry], k) => {
    const m = put(new THREE.SphereGeometry(1, 12, 8), hair, head, [x, y, z], 0, [0.07, 0.05, 0.2 + 0.02 * (k % 2)]);
    m.rotation.order = "YXZ";
    m.rotation.set(0.3, ry, 0);
  });
  put(new THREE.ConeGeometry(0.05, 0.18, 8), hair, head, [-0.1, 1.05, 0.14], [-0.5, 0, 0.5]); // the little flick on top

  // clear square glasses
  const rr = (p, x, y, w, h, r) => {
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  };
  const frameShape = new THREE.Shape(); rr(frameShape, -0.15, -0.135, 0.3, 0.27, 0.07);
  const hole = new THREE.Path(); rr(hole, -0.125, -0.11, 0.25, 0.22, 0.05); frameShape.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.02, bevelEnabled: false, curveSegments: 6 });
  const frameMat = amat("#e4eaee", { metalness: 0.5, roughness: 0.25 });
  const lensMat = amat("#cfe8f4", { transparent: true, opacity: 0.16, roughness: 0.05 });
  [-1, 1].forEach((s) => {
    put(frameGeo, frameMat, head, [0.175 * s, 0.4, 0.455], 0, 1, false);
    put(new THREE.PlaneGeometry(0.25, 0.22), lensMat, head, [0.175 * s, 0.4, 0.468], 0, 1, false);
    put(rbox(0.02, 0.02, 0.5, 0.008), frameMat, head, [0.4 * s, 0.42, 0.24], [0, -0.325 * s, 0], 1, false);
  });
  put(rbox(0.07, 0.022, 0.022, 0.008), frameMat, head, [0, 0.43, 0.468], 0, 1, false);
  [-1, 1].forEach((s) => put(new THREE.SphereGeometry(0.09, 16, 12), skin, head, [0.48 * s, 0.4, 0], 0, [0.6, 1, 0.8]));
  J.eyes = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(0.17 * s, 0.4, 0.425);
    head.add(e);
    put(new THREE.SphereGeometry(0.07, 20, 16), dark, e, [0, 0, 0], 0, [0.85, 1.15, 0.5], false);
    put(new THREE.SphereGeometry(0.022, 10, 8), white, e, [0.022, 0.03, 0.03], 0, 1, false);
    return e;
  });
  [-1, 1].forEach((s) => put(rbox(0.15, 0.035, 0.04, 0.015), hair, head, [0.17 * s, 0.56, 0.425], [0, 0, -0.12 * s], 1, false));
  put(new THREE.SphereGeometry(0.035, 12, 10), skin2, head, [0, 0.33, 0.465], 0, 1, false);
  put(new THREE.TorusGeometry(0.055, 0.014, 8, 20, Math.PI), dark, head, [0, 0.25, 0.435], [-0.2, 0, Math.PI], 1, false);
  [-1, 1].forEach((s) => put(new THREE.SphereGeometry(0.06, 14, 10), blush, head, [0.28 * s, 0.3, 0.38], 0, [1, 0.6, 0.4], false));

  // arms
  [["L", 1], ["R", -1]].forEach(([n, s]) => {
    const sh = (J["sh" + n] = new THREE.Group());
    sh.position.set(0.36 * s, 0.66, 0);
    torso.add(sh);
    if (casual && !hoodie) {
      put(new THREE.CapsuleGeometry(0.095, 0.18, 6, 16), skin, sh, [0, -0.15, 0]);
      put(new THREE.CapsuleGeometry(0.115, 0.07, 6, 16), sleeve, sh, [0, -0.07, 0]);
      put(new THREE.TorusGeometry(0.113, 0.012, 6, 20), trim, sh, [0, -0.135, 0], [Math.PI / 2, 0, 0]);
    } else put(new THREE.CapsuleGeometry(0.1, 0.18, 6, 16), shirt, sh, [0, -0.15, 0]);
    const el = (J["el" + n] = new THREE.Group());
    el.position.y = -0.32;
    sh.add(el);
    put(new THREE.CapsuleGeometry(0.085, 0.16, 6, 16), casual && !hoodie ? skin : shirt, el, [0, -0.13, 0]);
    if (hoodie) put(new THREE.TorusGeometry(0.088, 0.03, 8, 20), pocketMat, el, [0, -0.275, 0], [Math.PI / 2, 0, 0]); // ribbed cuff
    if (n === "L") {
      // black smartwatch
      put(new THREE.TorusGeometry(0.093, 0.022, 8, 20), dark, el, [0, -0.24, 0], [Math.PI / 2, 0, 0]);
      put(rbox(0.09, 0.05, 0.03, 0.012), dark, el, [0, -0.24, 0.098]);
    }
    put(new THREE.SphereGeometry(0.1, 16, 12), skin, el, [0, -0.32, 0], 0, [1, 1.05, 0.85]);
  });
  // legs
  [["L", 1], ["R", -1]].forEach(([n, s]) => {
    const hip = (J["hip" + n] = new THREE.Group());
    hip.position.set(0.15 * s, -0.02, 0);
    pelvis.add(hip);
    put(new THREE.CapsuleGeometry(0.125, 0.16, 6, 16), pants, hip, [0, -0.17, 0]);
    const kn = (J["kn" + n] = new THREE.Group());
    kn.position.y = -0.36;
    hip.add(kn);
    if (hoodie) {
      // relaxed sweatpants: full length, gathered cuff at the ankle
      put(new THREE.CapsuleGeometry(0.112, 0.14, 6, 16), sweat, kn, [0, -0.15, 0]);
      put(new THREE.TorusGeometry(0.1, 0.035, 8, 20), sweatD, kn, [0, -0.29, 0], [Math.PI / 2, 0, 0]);
    } else if (casual) {
      put(new THREE.CapsuleGeometry(0.1, 0.14, 6, 16), skin, kn, [0, -0.15, 0]);
      put(new THREE.CylinderGeometry(0.105, 0.105, 0.1, 16), sock, kn, [0, -0.27, 0]);
    } else put(new THREE.CapsuleGeometry(0.115, 0.14, 6, 16), pants, kn, [0, -0.15, 0]);
    put(rbox(0.24, 0.15, 0.36, 0.07), shoe, kn, [0, -0.33, 0.05]);
    put(rbox(0.25, 0.04, 0.37, 0.02), sole, kn, [0, -0.4, 0.05]);
  });

  // hologram twin for every mesh (child, so it inherits transforms)
  const meshes = [];
  root.traverse((o) => o.isMesh && meshes.push(o));
  meshes.forEach((m) => {
    const h = new THREE.Mesh(m.geometry, holoMat);
    h.renderOrder = 2;
    h.castShadow = false;
    m.add(h);
  });

  return { root, J, mats };
}

// ───────── screens (canvas textures) ─────────
function makeChartScreen() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 320;
  const g = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let price = 1.085;
  const candles = [];
  const push = () => {
    const o = price, ch = (Math.random() - 0.46) * 0.0025;
    const cl = o + ch;
    candles.push({ o, c: cl, h: Math.max(o, cl) + Math.random() * 0.001, l: Math.min(o, cl) - Math.random() * 0.001 });
    price = cl;
    if (candles.length > 34) candles.shift();
  };
  for (let i = 0; i < 34; i++) push();
  const draw = () => {
    g.fillStyle = "#11161f"; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = "rgba(255,255,255,0.06)"; g.lineWidth = 1;
    for (let y = 60; y < 300; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    const hi = Math.max(...candles.map((k) => k.h)), lo = Math.min(...candles.map((k) => k.l));
    const Y = (v) => 290 - ((v - lo) / (hi - lo)) * 210;
    candles.forEach((k, i) => {
      const x = 16 + i * 14, up = k.c >= k.o;
      g.strokeStyle = g.fillStyle = up ? "#4cd08a" : "#f06d6a";
      g.beginPath(); g.moveTo(x + 4, Y(k.h)); g.lineTo(x + 4, Y(k.l)); g.stroke();
      g.fillRect(x, Math.min(Y(k.o), Y(k.c)), 9, Math.max(2, Math.abs(Y(k.o) - Y(k.c))));
    });
    g.strokeStyle = "#ffb547"; g.lineWidth = 2; g.beginPath();
    candles.forEach((k, i) => {
      const s = candles.slice(Math.max(0, i - 5), i + 1);
      const ma = s.reduce((a, b) => a + b.c, 0) / s.length;
      i ? g.lineTo(20 + i * 14, Y(ma)) : g.moveTo(20, Y(ma));
    });
    g.stroke();
    g.fillStyle = "#e8eef7"; g.font = "bold 22px monospace"; g.fillText("EUR/USD · 1H", 16, 34);
    g.fillStyle = candles.at(-1).c >= candles.at(-2).c ? "#4cd08a" : "#f06d6a";
    g.fillText(price.toFixed(4), 380, 34);
    tex.needsUpdate = true;
  };
  draw();
  return { tex, tick: () => { push(); draw(); } };
}

function makeDashScreen() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 320;
  const g = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let bars = Array.from({ length: 8 }, () => 0.3 + Math.random() * 0.6);
  let frame = 0;
  const msg = "AI summary: costs down 4%, cash on track ✓";
  const draw = () => {
    frame++;
    g.fillStyle = "#f8f3ec"; g.fillRect(0, 0, 512, 320);
    g.fillStyle = "#2b2320"; g.font = "bold 22px sans-serif"; g.fillText("CFO KPI Dashboard", 18, 36);
    g.fillStyle = "#2f5d62"; g.beginPath(); g.arc(486, 28, 8, 0, 7); g.fill();
    const tiles = [["Revenue", "+12%", "#2f5d62"], ["Opex", "-4%", "#e8743b"], ["Cash", "OK", "#4c9a6a"]];
    tiles.forEach(([l, v, col], i) => {
      const x = 18 + i * 162;
      g.fillStyle = "#fff"; g.fillRect(x, 56, 148, 70);
      g.fillStyle = "#8a7a70"; g.font = "15px sans-serif"; g.fillText(l, x + 12, 80);
      g.fillStyle = col; g.font = "bold 28px sans-serif"; g.fillText(v, x + 12, 114);
    });
    g.fillStyle = "#fff"; g.fillRect(18, 140, 476, 126);
    bars = bars.map((b) => Math.min(0.95, Math.max(0.2, b + (Math.random() - 0.5) * 0.08)));
    bars.forEach((b, i) => {
      g.fillStyle = i === 7 ? "#e8743b" : "#2f5d62";
      g.fillRect(40 + i * 56, 256 - b * 100, 34, b * 100);
    });
    g.fillStyle = "#2b2320"; g.font = "15px monospace";
    const n = (frame * 2) % (msg.length + 20);
    g.fillText(msg.slice(0, Math.min(n, msg.length)) + (frame % 2 ? "▍" : ""), 18, 298);
    tex.needsUpdate = true;
  };
  draw();
  return { tex, tick: draw };
}

function makePoster() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#2f5d62"; g.fillRect(0, 0, 256, 320);
  g.strokeStyle = "#ffb547"; g.lineWidth = 8; g.lineJoin = "round"; g.beginPath();
  [[20, 250], [70, 200], [110, 225], [160, 140], [195, 165], [236, 70]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.fillStyle = "#fbf5ec"; g.font = "bold 34px sans-serif"; g.textAlign = "center";
  g.fillText("RISK", 128, 290 - 0); g.font = "bold 22px sans-serif"; g.fillText("FIRST.", 128, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ───────── room ─────────
// small sitting puppy, faces +z
function buildDog(color = "#9a5f34") {
  const g = new THREE.Group();
  const fur = std(color), ear = std("#6f3f22"), cream = std("#f1d9b5"), dark = std("#2a1c16"),
    tongue = std("#f08a8f"), collar = std("#2f5d62"), tag = std("#ffb547");
  const ball = (r, m, parent, pos, scale = 1, rot = 0, shadow = true) =>
    put(new THREE.SphereGeometry(r, 24, 16), m, parent, pos, rot, scale, shadow);

  ball(0.17, fur, g, [0, 0.21, -0.02], [1, 1.12, 1], [-0.35, 0, 0]); // body, leaning back
  ball(0.11, cream, g, [0, 0.22, 0.09], [0.9, 1.15, 0.7]); // chest
  [-1, 1].forEach((s) => {
    ball(0.1, fur, g, [0.14 * s, 0.11, -0.07], [0.8, 0.95, 1.15]); // haunches
    ball(0.052, cream, g, [0.15 * s, 0.035, 0.05], [1, 0.7, 1.4]); // back paws
    put(new THREE.CylinderGeometry(0.042, 0.038, 0.2, 12), fur, g, [0.07 * s, 0.12, 0.12]); // front legs
    ball(0.052, cream, g, [0.07 * s, 0.033, 0.15], [1, 0.7, 1.3]);
  });
  put(new THREE.TorusGeometry(0.098, 0.018, 8, 24), collar, g, [0, 0.36, 0.05], [Math.PI / 2 - 0.15, 0, 0]);
  ball(0.026, tag, g, [0, 0.335, 0.16]);

  const head = new THREE.Group(); head.position.set(0, 0.49, 0.07); g.add(head);
  ball(0.165, fur, head, [0, 0, 0], [1.08, 1, 1]);
  ball(0.085, cream, head, [0, -0.045, 0.135], [1.1, 0.8, 0.95]); // muzzle
  ball(0.03, dark, head, [0, -0.018, 0.218], [1.25, 0.95, 0.9], 0, false); // nose
  ball(0.028, tongue, head, [0, -0.108, 0.17], [1, 1.2, 0.5], 0, false);
  [-1, 1].forEach((s) => {
    ball(0.028, dark, head, [0.068 * s, 0.035, 0.15], 1, 0, false); // eyes
    ball(0.009, std("#ffffff"), head, [0.076 * s, 0.046, 0.175], 1, 0, false);
    ball(0.085, ear, head, [0.168 * s, -0.005, -0.01], [0.5, 1.35, 0.85], [0, 0, 0.35 * s]); // floppy ears
  });

  const tail = new THREE.Group(); tail.position.set(0, 0.14, -0.17); g.add(tail);
  put(new THREE.CapsuleGeometry(0.036, 0.15, 6, 12), fur, tail, [0, 0.07, -0.07], [-0.8, 0, 0]);
  ball(0.04, cream, tail, [0, 0.14, -0.14]);
  g.userData = { head, tail };
  return g;
}

function buildPlant(parent, pos, s = 1) {
  const g = new THREE.Group(); g.position.set(...pos); g.scale.setScalar(s); parent.add(g);
  put(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 20), std("#d8774a"), g, [0, 0.13, 0]);
  put(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20), std("#c4683e"), g, [0, 0.26, 0]);
  const leaf = std("#7fa36b"), leaf2 = std("#93b67c");
  [[0, 0.45, 0, 0.17], [0.1, 0.38, 0.06, 0.12], [-0.09, 0.4, -0.05, 0.13], [0.03, 0.58, -0.03, 0.1]].forEach(([x, y, z, r], i) =>
    put(new THREE.SphereGeometry(r, 16, 12), i % 2 ? leaf2 : leaf, g, [x, y, z], 0, [1, 1.2, 1]));
  return g;
}

function buildRoom(screens) {
  const room = new THREE.Group();
  const wood = std("#d4a373"), wood2 = std("#b98557"), wall = std("#f2dcc2"), wall2 = std("#ebcfb2");
  const white = std("#f7f1e8"), dark = std("#2b2b33", { roughness: 0.4 });

  put(rbox(6, 0.35, 6, 0.1), wood, room, [0, -0.175, 0]);
  put(rbox(6, 3.4, 0.3, 0.08), wall, room, [0, 1.7, -2.85]);
  put(rbox(0.3, 3.4, 6, 0.08), wall2, room, [-2.85, 1.7, 0]);
  // rug
  [[1.6, "#e58b4e", 0.012], [1.15, "#f3b36a", 0.022], [0.65, "#e58b4e", 0.032]].forEach(([r, c, y]) =>
    put(new THREE.CylinderGeometry(r, r, 0.02, 64), std(c, { roughness: 1 }), room, [0.3, y, -0.5], 0, 1, false));

  // desk
  put(rbox(2.9, 0.08, 1.1, 0.03), white, room, [0.3, 1.0, -1.9]);
  [[-1.0, -1.45], [1.6, -1.45], [-1.0, -2.35], [1.6, -2.35]].forEach(([x, z]) =>
    put(rbox(0.08, 0.96, 0.08, 0.02), wood2, room, [x, 0.48, z]));
  // monitors
  [[-0.35, screens.chart.tex, 0.18], [0.95, screens.dash.tex, -0.18]].forEach(([x, tex, ry]) => {
    const m = new THREE.Group(); m.position.set(x, 1.04, -2.15); m.rotation.y = ry; room.add(m);
    put(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 24), dark, m, [0, 0.015, 0]);
    put(rbox(0.06, 0.4, 0.05, 0.02), dark, m, [0, 0.22, -0.02]);
    put(rbox(1.18, 0.72, 0.06, 0.03), dark, m, [0, 0.72, 0]);
    put(new THREE.PlaneGeometry(1.1, 0.64), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), m, [0, 0.72, 0.032], 0, 1, false);
  });
  put(rbox(0.9, 0.04, 0.28, 0.02), std("#e9e4dc"), room, [0.3, 1.06, -1.52]);
  put(rbox(0.12, 0.04, 0.18, 0.03), std("#e9e4dc"), room, [0.95, 1.06, -1.52]);
  // mug + books + plant on desk
  const mug = std("#e8743b");
  put(new THREE.CylinderGeometry(0.08, 0.075, 0.17, 20), mug, room, [1.45, 1.125, -1.6]);
  put(new THREE.TorusGeometry(0.05, 0.015, 8, 16), mug, room, [1.53, 1.13, -1.6]);
  [["#2f5d62", 0.06], ["#e8a25e", 0.05], ["#8fa98b", 0.045]].forEach(([c, h], i) =>
    put(rbox(0.42 - i * 0.04, h, 0.3, 0.01), std(c), room, [1.48, 1.04 + h / 2 + i * 0.055, -2.15], [0, 0.15 * i, 0]));
  buildPlant(room, [-0.95, 1.04, -2.2], 0.8);

  // chair (seat swivels)
  const chair = new THREE.Group(); chair.position.set(0.3, 0, -0.9); room.add(chair);
  put(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 5), dark, chair, [0, 0.07, 0]);
  put(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 12), dark, chair, [0, 0.33, 0]);
  const seat = new THREE.Group(); seat.position.y = 0.58; chair.add(seat);
  const sage = std("#8fa98b");
  put(rbox(0.7, 0.1, 0.66, 0.05), sage, seat, [0, 0, 0]);
  put(rbox(0.66, 0.75, 0.09, 0.05), sage, seat, [0, 0.45, 0.33]);

  // shelf with books + trophy
  put(rbox(1.5, 0.07, 0.38, 0.02), wood2, room, [-1.45, 2.45, -2.5]);
  ["#2f5d62", "#e8743b", "#f3b36a", "#6b5a50", "#8fa98b"].forEach((c, i) =>
    put(rbox(0.1, 0.3 + (i % 3) * 0.05, 0.26, 0.015), std(c), room, [-2.0 + i * 0.12, 2.63 + (i % 3) * 0.025, -2.5], [0, 0, i === 4 ? -0.25 : 0]));
  const gold = std("#e6b54a", { metalness: 0.7, roughness: 0.3 });
  put(rbox(0.18, 0.06, 0.18, 0.02), std("#3b2a22"), room, [-1.05, 2.52, -2.5]);
  put(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), gold, room, [-1.05, 2.6, -2.5]);
  put(new THREE.CylinderGeometry(0.12, 0.05, 0.17, 20), gold, room, [-1.05, 2.73, -2.5]);
  [-1, 1].forEach((s) => put(new THREE.TorusGeometry(0.05, 0.012, 6, 12), gold, room, [-1.05 + 0.13 * s, 2.74, -2.5]));
  buildPlant(room, [-0.6, 2.48, -2.5], 0.55);

  // cork board + notes
  put(rbox(1.3, 0.85, 0.05, 0.02), std("#c89f6a", { roughness: 1 }), room, [1.55, 2.5, -2.68]);
  [["#fff07a", 1.2, 2.65, 0.1], ["#ffb3a7", 1.55, 2.4, -0.08], ["#a9d8f0", 1.9, 2.62, 0.05], ["#c9e8a0", 1.3, 2.3, -0.12]].forEach(([c, x, y, r]) =>
    put(rbox(0.26, 0.26, 0.015, 0.01), std(c), room, [x, y, -2.645], [0, 0, r], 1, false));
  // window + poster on left wall
  put(rbox(0.08, 1.3, 1.7, 0.03), white, room, [-2.67, 2.0, 0.3]);
  put(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshBasicMaterial({ color: "#cfe6ef", toneMapped: false }), room, [-2.625, 2.0, 0.3], [0, Math.PI / 2, 0], 1, false);
  put(rbox(0.03, 1.1, 0.05, 0.01), white, room, [-2.61, 2.0, 0.3], 0, 1, false);
  put(rbox(0.03, 0.05, 1.5, 0.01), white, room, [-2.61, 2.0, 0.3], 0, 1, false);
  put(rbox(0.05, 1.0, 0.8, 0.02), std("#3b2a22"), room, [-2.68, 2.05, -1.55]);
  put(new THREE.PlaneGeometry(0.7, 0.88), new THREE.MeshBasicMaterial({ map: makePoster() }), room, [-2.65, 2.05, -1.55], [0, Math.PI / 2, 0], 1, false);

  // floor lamp (warm light)
  put(new THREE.CylinderGeometry(0.2, 0.24, 0.05, 24), dark, room, [-2.1, 0.03, -2.1]);
  put(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 10), dark, room, [-2.1, 0.98, -2.1]);
  put(new THREE.CylinderGeometry(0.17, 0.3, 0.34, 24, 1, true), std("#f6e3c4", { emissive: "#ffcf8a", emissiveIntensity: 0.6, side: THREE.DoubleSide }), room, [-2.1, 2.02, -2.1], 0, 1, false);
  const lamp = new THREE.PointLight("#ffb26b", 6, 6, 1.6);
  lamp.position.set(-2.1, 1.9, -2.1);
  room.add(lamp);

  buildPlant(room, [2.25, 0, -2.25], 1.6);
  const dog = buildDog();
  dog.position.set(1.6, 0.03, 0.75); dog.rotation.y = 0.2; dog.scale.setScalar(1.12);
  room.add(dog);

  return { room, seat, dog };
}

// ───────── interest props ─────────
function buildGear(r, teeth, color) {
  const g = new THREE.Group();
  const m = std(color, { roughness: 0.5 });
  put(new THREE.CylinderGeometry(r, r, 0.12, 32), m, g, [0, 0, 0], [Math.PI / 2, 0, 0]);
  put(new THREE.CylinderGeometry(r * 0.35, r * 0.35, 0.14, 24), std("#fbf5ec"), g, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    put(rbox(0.11, 0.13, 0.12, 0.02), m, g, [Math.cos(a) * (r + 0.04), Math.sin(a) * (r + 0.04), 0], [0, 0, a]);
  }
  return g;
}

function buildProps() {
  const ai = new THREE.Group();
  const g1 = buildGear(0.28, 10, "#2f5d62"); g1.position.set(-0.15, 0.05, 0); ai.add(g1);
  const g2 = buildGear(0.18, 7, "#e8743b"); g2.position.set(0.3, 0.32, 0.02); ai.add(g2);
  const nodes = new THREE.Group(); nodes.position.set(0.25, -0.35, 0.1); ai.add(nodes);
  const pts = [[0, 0, 0], [0.3, 0.15, 0], [0.32, -0.2, 0.05], [0.6, 0, 0], [-0.25, -0.15, 0.05]].map((p) => new THREE.Vector3(...p));
  const nm = std("#ffb547", { emissive: "#ffb547", emissiveIntensity: 0.4 });
  const nodeMeshes = pts.map((p) => put(new THREE.SphereGeometry(0.05, 14, 10), nm, nodes, p.toArray()));
  const lineGeo = new THREE.BufferGeometry().setFromPoints([0, 1, 0, 2, 1, 3, 2, 3, 0, 4].map((i) => pts[i]));
  nodes.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: "#6b5a50" })));
  ai.userData = { g1, g2, nodeMeshes };

  const trading = new THREE.Group();
  const up = std("#4cae7a"), down = std("#e0605e"), wick = std("#3b2a22");
  [[0.25, 0.2, 1], [0.32, 0.12, 0], [0.42, 0.28, 1], [0.55, 0.16, 0], [0.66, 0.32, 1], [0.86, 0.3, 1]].forEach(([y, h, isUp], i) => {
    const x = -0.55 + i * 0.22;
    put(new THREE.CylinderGeometry(0.012, 0.012, h + 0.18, 6), wick, trading, [x, y - 0.45, 0]);
    put(rbox(0.13, h, 0.13, 0.03), isUp ? up : down, trading, [x, y - 0.45, 0]);
  });
  const arrow = new THREE.Group(); arrow.position.set(0, -0.05, 0.15); trading.add(arrow);
  const am = std("#e8743b");
  put(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 10), am, arrow, [0, 0, 0], [0, 0, -1.05]);
  put(new THREE.ConeGeometry(0.07, 0.16, 16), am, arrow, [0.52, 0.29, 0], [0, 0, -1.05]);
  trading.userData = { arrow };

  const people = new THREE.Group();
  const bubble = (color, dotColor, pos, flip) => {
    const b = new THREE.Group(); b.position.set(...pos); people.add(b);
    put(rbox(0.56, 0.36, 0.12, 0.14), std(color), b);
    put(new THREE.ConeGeometry(0.07, 0.16, 12), std(color), b, [0.16 * flip, -0.2, 0], [0, 0, Math.PI + 0.5 * flip]);
    [-0.13, 0, 0.13].forEach((x) => put(new THREE.SphereGeometry(0.035, 12, 8), std(dotColor), b, [x, 0, 0.065]));
    return b;
  };
  const b1 = bubble("#fbf5ec", "#2f5d62", [-0.25, 0.25, 0], -1);
  const b2 = bubble("#e8743b", "#fbf5ec", [0.3, -0.05, 0.05], 1);
  const globe = new THREE.Group(); globe.position.set(-0.15, -0.42, 0.05); people.add(globe);
  put(new THREE.SphereGeometry(0.2, 28, 20), std("#2f5d62"), globe);
  const ringM = std("#ffb547", { emissive: "#ffb547", emissiveIntensity: 0.3 });
  put(new THREE.TorusGeometry(0.2, 0.012, 6, 40), ringM, globe, [0, 0, 0], [Math.PI / 2, 0, 0]);
  put(new THREE.TorusGeometry(0.2, 0.012, 6, 40), ringM, globe);
  put(new THREE.TorusGeometry(0.2, 0.012, 6, 40), ringM, globe, [0, 0, 0], [0, Math.PI / 2, 0]);
  people.userData = { b1, b2, globe };

  return [ai, trading, people];
}

function buildPlane() {
  const geo = new THREE.BufferGeometry();
  const v = new Float32Array([
    0, 0, 0.35, -0.28, 0.02, -0.2, 0, 0, -0.2,
    0, 0, 0.35, 0, 0, -0.2, 0.28, 0.02, -0.2,
    0, 0, 0.35, 0, 0, -0.2, 0, -0.09, -0.2,
  ]);
  geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, std("#fbf5ec", { side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}

// ───────── main factory ─────────
export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = COLORS.cream.clone();
  scene.fog = new THREE.Fog(scene.background, 16, 34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);

  const hemi = new THREE.HemisphereLight("#fff4e6", "#d9b99b", 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff0dc", 2.4);
  sun.position.set(4, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);
  const rim = new THREE.DirectionalLight("#ffb547", 0);
  rim.position.set(-3, 4, -5);
  scene.add(rim);

  // world pieces
  const screens = { chart: makeChartScreen(), dash: makeDashScreen() };
  const { room, seat, dog } = buildRoom(screens);
  scene.add(room);

  const avatar = buildAvatar();
  scene.add(avatar.root);
  let glbAvatar = null; // set by loadAvatar() once a real model is available

  // scan stage
  const stage = new THREE.Group();
  scene.add(stage);
  put(new THREE.CylinderGeometry(1.15, 1.25, 0.22, 64), std("#2a2436", { metalness: 0.5, roughness: 0.4 }), stage, [0, -0.11, 0]);
  const ringMat = new THREE.MeshBasicMaterial({ color: "#ffb547", transparent: true, blending: THREE.AdditiveBlending, toneMapped: false });
  put(new THREE.RingGeometry(1.0, 1.1, 72), ringMat, stage, [0, 0.005, 0], [-Math.PI / 2, 0, 0], 1, false);
  put(new THREE.RingGeometry(0.45, 0.47, 72), ringMat, stage, [0, 0.006, 0], [-Math.PI / 2, 0, 0], 1, false);
  const beam = put(new THREE.CylinderGeometry(0.95, 1.05, 2.9, 48, 1, true),
    glowMat(`float a = pow(1.0 - vUv.y, 1.8) * 0.28 * uOpacity * (0.8 + 0.2 * sin(vUv.x * 120.0 + uTime * 3.0)); gl_FragColor = vec4(uColor * a, a);`),
    stage, [0, 1.45, 0], 0, 1, false);
  const grid = new THREE.GridHelper(40, 60, "#ffb547", "#ffb547");
  grid.material.transparent = true;
  grid.material.opacity = 0.14;
  grid.material.depthWrite = false;
  stage.add(grid);
  // rising dust
  const N = 160;
  const dustPos = new Float32Array(N * 3);
  const dustSpeed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 1.0;
    dustPos.set([Math.cos(a) * r, Math.random() * 3, Math.sin(a) * r], i * 3);
    dustSpeed[i] = 0.15 + Math.random() * 0.35;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: "#ffcf7a", size: 0.035, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  stage.add(dust);
  // scan ring that follows the scan line
  const scanLine = new THREE.Group();
  scene.add(scanLine);
  put(new THREE.RingGeometry(0.62, 0.66, 72), ringMat, scanLine, [0, 0, 0], [-Math.PI / 2, 0, 0], 1, false);
  const scanDisc = put(new THREE.CircleGeometry(0.9, 48),
    glowMat(`float d = distance(vUv, vec2(0.5)) * 2.0; float a = smoothstep(1.0, 0.1, d) * 0.3 * uOpacity; gl_FragColor = vec4(uColor * a, a);`),
    scanLine, [0, 0, 0], [-Math.PI / 2, 0, 0], 1, false);

  // ground (for interests + contact)
  const ground = new THREE.Group();
  scene.add(ground);
  put(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.12 }), ground, [0, 0, 0], [-Math.PI / 2, 0, 0], 1, false);
  const rug = new THREE.Group();
  ground.add(rug);
  [[1.05, "#e9b98f", 0.01], [0.75, "#f3cfa6", 0.02]].forEach(([r, c, y]) =>
    put(new THREE.CylinderGeometry(r, r, 0.02, 64), std(c, { roughness: 1 }), rug, [0, y, 0], 0, 1, false));

  // interest props
  const props = buildProps();
  const propsAnchor = new THREE.Group();
  scene.add(propsAnchor);
  props.forEach((p) => propsAnchor.add(p));

  // contact extras
  const contactGroup = new THREE.Group();
  scene.add(contactGroup);
  const contactDog = buildDog(); contactDog.scale.setScalar(1.12);
  contactGroup.add(contactDog);
  const plane = buildPlane();
  contactGroup.add(plane);
  const contactPlant = buildPlant(contactGroup, [0, 0, 0], 1.3);

  // ───────── state ─────────
  const jointCur = {};
  JOINTS.forEach((j) => (jointCur[j] = [0, 0, 0]));
  let greetStart = -100;
  let lastTick = 0;
  let isMobile = false;
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();

  const LAYOUT = {
    desktop: {
      hero: { cam: [7.4, 5.6, 10.4], tgt: [-2.6, 1.0, -0.4] },
      scan: { cam: [0, 1.6, 8.9], tgt: [0, 1.45, 0] },
      int: { cam: [0, 1.6, 9.0], tgt: [0, 1.3, 0] },
      contact: { cam: [0, 1.5, 9.0], tgt: [0, 1.3, 0] },
      seat: [0.3, -0.02, -0.82],
      stillSpot: [1.45, 0.03, -0.35],
      scanPos: [0, 0, 0],
      intPos: [-1.6, 0, 0],
      propsPos: [-0.35, 1.75, 0.3],
      contactPos: [1.55, 0, 0],
    },
    mobile: {
      hero: { cam: [8.5, 7.6, 13.5], tgt: [0.2, 3.6, -0.4] },
      scan: { cam: [0, 1.6, 10.5], tgt: [0, 0.35, 0] },
      int: { cam: [0, 1.7, 10.5], tgt: [0, 1.1, 0] },
      contact: { cam: [0, 1.4, 9.5], tgt: [0, 2.2, 0] },
      seat: [0.3, -0.02, -0.82],
      stillSpot: [1.45, 0.03, -0.35],
      scanPos: [0, 0, 0],
      intPos: [0, 0, 0],
      propsPos: [0, 3.15, 0.3],
      contactPos: [0, 0, 0],
    },
  };

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    // also use the stacked layout for tall-ish windows that CSS treats as mobile (≤820px)
    isMobile = w / h < 0.85 || w < 700 || (w <= 820 && w / h < 1.2);
    camera.fov = isMobile ? 40 : 34;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  resize();

  function greet(t) { greetStart = t; }

  /**
   * s = { phase: 'main'|'contact', t1, t2, t3, t4, t5 } — all 0..1
   * returns info for the HTML layer
   */
  function update(s, t, dt) {
    const L = isMobile ? LAYOUT.mobile : LAYOUT.desktop;
    holoUniforms.uTime.value = t;

    let cam, tgt, aPos, aRot, weights = {}, night = 0, scanY = -10, bob = 0;
    let roomY = 0, roomRot = 0, stageY = -3, groundVis = 0, propVis = [0, 0, 0], contactVis = 0;
    let typing = false;

    if (s.phase === "main") {
      const { t1, t2, t3, t4 } = s;
      // hero → scan
      const e1 = easeInOut(t1);
      // squarish desktop windows: stack the room under the intro text on the first screen only
      // and on 4:3-ish screens, step back and push the room right so it clears the text
      const hero = isMobile ? L.hero
        : camera.aspect < 1.25 ? { cam: LAYOUT.mobile.hero.cam, tgt: [0.2, 4.2, -0.4] }
        : camera.aspect < 1.45 ? { cam: [8.7, 6.4, 12.3], tgt: [-3.4, 1.0, 0.2] }
        : L.hero;
      cam = lerpV(hero.cam, L.scan.cam, e1);
      tgt = lerpV(hero.tgt, L.scan.tgt, e1);
      roomY = -easeIn(t1) * 8;
      roomRot = easeIn(t1) * 0.4;
      const standUp = smooth(0, 0.35, t1);
      const move = smooth(0.12, 0.85, t1);
      // a still (un-rigged) model can't sit, so it stands beside the desk
      const still = !!glbAvatar?.isStatic;
      aPos = lerpV(still ? L.stillSpot : L.seat, L.scanPos, move);
      aPos[1] += Math.sin(move * Math.PI) * 0.35;
      aRot = lerp(still ? 0.55 : Math.PI, 0, move);
      night = smooth(0.35, 0.95, t1);
      stageY = lerp(-2.5, 0, smooth(0.45, 1, t1));
      weights = { sit: 1 - standUp, stand: standUp };
      typing = !still && t1 < 0.05;

      // greeting wave on load (hero only)
      const gt = t - greetStart;
      const g = gt < 0 ? 0 : smooth(0, 0.5, gt) * (1 - smooth(2.6, 3.2, gt)) * (1 - smooth(0, 0.08, t1));
      if (g > 0 && !still) { aRot -= 2.3 * g; typing = false; }
      seat.rotation.y = still ? 0.5 : aRot - Math.PI;
      s._greet = g;

      if (t2 > 0) {
        // scanning
        const a = (t2 - 0.5) * 0.5;
        const r = L.scan.cam[2] - t2 * 0.5;
        cam = [Math.sin(a) * r, L.scan.cam[1] + t2 * 0.15, Math.cos(a) * r];
        const sp = smooth(0, 0.12, t2);
        weights = { stand: 1 - sp, scan: sp };
        scanY = lerp(-0.08, 2.65, smooth(0.03, 0.97, t2));
        aRot = Math.sin(t * 0.6) * 0.06;
      }
      if (t3 > 0) {
        // scan → interests
        const e3 = easeInOut(t3);
        cam = lerpV(cam, L.int.cam, e3);
        tgt = lerpV(tgt, L.int.tgt, e3);
        night = 1 - smooth(0.0, 0.8, t3);
        scanY = lerp(2.65, -0.08, smooth(0.05, 0.65, t3));
        stageY = -2.5 * easeIn(t3);
        aPos = lerpV(L.scanPos, L.intPos, e3);
        aPos[1] += Math.sin(e3 * Math.PI) * 0.25;
        aRot = lerp(0, isMobile ? 0 : 0.35, e3);
        weights = { scan: 1 - e3, present: e3 };
        groundVis = smooth(0.4, 1, t3);
        propVis[0] = smooth(0.6, 1, t3);
      }
      if (t3 >= 1) {
        const c = t4 * 3;
        propVis = [0, 1, 2].map((i) => {
          const inV = i === 0 ? 1 : smooth(i - 0.12, i + 0.12, c);
          const outV = i === 2 ? 1 : 1 - smooth(i + 1 - 0.12, i + 1 + 0.12, c);
          return inV * outV;
        });
        cam = lerpV(L.int.cam, [L.int.cam[0] + (isMobile ? 0 : 0.3), L.int.cam[1] - 0.1, L.int.cam[2] - 0.4], t4);
        aRot = (isMobile ? 0 : 0.35) + Math.sin(c * Math.PI) * 0.06;
        weights = { present: 1 };
      }
    } else {
      // contact
      const e5 = 1 - Math.pow(1 - s.t5, 3);
      cam = L.contact.cam; tgt = L.contact.tgt;
      aPos = [...L.contactPos];
      aPos[1] += (1 - e5) * 3.2;
      aRot = isMobile ? 0 : -0.35;
      weights = { wave: e5, scan: 1 - e5 };
      groundVis = 1; contactVis = 1;
      roomY = -10; stageY = -3;
    }

    // background & lights
    const bg = COLORS.cream.clone();
    if (s.phase === "main" && s.t3 > 0) bg.lerpColors(COLORS.night, COLORS.peach, 1 - night);
    else bg.lerpColors(COLORS.cream, COLORS.night, night);
    scene.background.copy(bg);
    scene.fog.color.copy(bg);
    sun.intensity = lerp(2.4, 0.35, night);
    hemi.intensity = lerp(1.1, 0.3, night);
    rim.intensity = night * 3;
    scene.environmentIntensity = lerp(0.55, 0.2, night);

    // room
    room.visible = roomY > -7.9;
    room.position.y = roomY;
    room.rotation.y = roomRot;

    // stage
    stage.visible = stageY > -2.49;
    stage.position.y = stageY;
    grid.material.opacity = 0.14 * night;
    beam.material.uniforms.uOpacity.value = night;
    const dp = dust.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = dp.getY(i) + dustSpeed[i] * dt;
      if (y > 3) y = 0;
      dp.setY(i, y);
    }
    dp.needsUpdate = true;
    dust.material.opacity = 0.8 * night;

    // scan line
    holoUniforms.uScanY.value = scanY;
    solidPlane.constant = -scanY;
    holoPlane.constant = scanY;
    const scanning = s.phase === "main" && s.t2 > 0.01 && (s.t2 < 0.99 || (s.t3 > 0 && s.t3 < 0.7));
    scanLine.visible = scanning && scanY > -0.05 && scanY < 2.6;
    scanLine.position.set(aPos[0], scanY, aPos[2]);
    scanDisc.material.uniforms.uOpacity.value = 1;

    // avatar root
    const gA = glbAvatar;
    const rootObj = gA ? gA.root : avatar.root;
    rootObj.position.set(...aPos);
    rootObj.rotation.y = aRot;

    if (gA) {
      // authored model: choose the animation clip for the dominant pose
      let best = "stand", bw = -1;
      for (const [name, w] of Object.entries(weights)) if (w > bw) { best = name; bw = w; }
      if ((s._greet || 0) > 0.3 && s.phase === "main") best = best === "sit" ? "chairwave" : "wave";
      else if (best === "sit" && typing) best = "type";
      gA.setState(best);
      gA.update(dt);
      if (gA.isStatic) {
        // whole-body life: breathing, gentle sway, a happy hop instead of a wave
        const hello = s.phase === "main" ? s._greet || 0 : 0;
        const happy = weights.wave || 0;
        rootObj.position.y += Math.abs(Math.sin(t * 6)) * 0.16 * hello + Math.abs(Math.sin(t * 2.6)) * 0.07 * happy;
        rootObj.rotation.y += Math.sin(t * 0.7) * 0.07;
        rootObj.rotation.z = Math.sin(t * 6) * 0.07 * hello + Math.sin(t * 2.6) * 0.04 * happy;
        rootObj.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
      }
    } else {
    // pose blend (target), then damp toward it
    const k = 1 - Math.exp(-dt * 12);
    JOINTS.forEach((j) => {
      const target = [0, 0, 0];
      for (const [name, w] of Object.entries(weights)) {
        if (!w) continue;
        const p = getPose(name, j);
        target[0] += p[0] * w; target[1] += p[1] * w; target[2] += p[2] * w;
      }
      // greeting override (seated wave)
      const g = s._greet || 0;
      if (g > 0 && s.phase === "main") {
        const wp = { shR: [-0.3, 0, -2.5], elR: [0, 0, -0.4 + Math.sin(t * 9) * 0.45], head: [-0.15, -0.25, -0.1] }[j];
        if (wp) for (let i = 0; i < 3; i++) target[i] = lerp(target[i], wp[i], g);
      }
      const cur = jointCur[j];
      for (let i = 0; i < 3; i++) cur[i] = lerp(cur[i], target[i], k);
    });
    const J = avatar.J;
    JOINTS.forEach((j) => J[j].rotation.set(...jointCur[j]));
    J.pelvis.position.y = 0.79;

    // procedural life
    const breathe = Math.sin(t * 2.2) * 0.012;
    J.torso.scale.set(1 + breathe * 0.5, 1 + breathe, 1 + breathe * 0.5);
    const blink = (t % 4.2) < 0.12 ? 0.1 : 1;
    J.eyes.forEach((e) => (e.scale.y = blink));
    if (typing) {
      J.elL.rotation.x += Math.sin(t * 22) * 0.06;
      J.elR.rotation.x += Math.sin(t * 19 + 1) * 0.06;
      J.head.rotation.y += Math.sin(t * 0.7) * 0.28;
    } else {
      J.head.rotation.y += Math.sin(t * 0.9) * 0.05;
      J.head.rotation.z += Math.sin(t * 0.6) * 0.03;
    }
    if (weights.wave) J.elR.rotation.z += Math.sin(t * 8) * 0.5 * weights.wave;
    bob = Math.sin(t * 2.2) * 0.008;
    avatar.root.position.y += bob;
    }

    // ground + rug
    ground.visible = groundVis > 0.01;
    rug.position.set(aPos[0], 0, aPos[2]);
    rug.scale.setScalar(Math.max(0.001, easeOutBack(groundVis)));

    // props
    const pp = L.propsPos;
    propsAnchor.position.set(pp[0], pp[1] + Math.sin(t * 1.3) * 0.05, pp[2]);
    props.forEach((p, i) => {
      const v = propVis[i];
      p.visible = v > 0.01;
      p.scale.setScalar(Math.max(0.001, easeOutBack(v)) * (isMobile ? 0.8 : 1));
      p.rotation.y = (1 - v) * 1.6 + Math.sin(t * 0.8 + i) * 0.15;
    });
    const [ai, trading, people] = props;
    ai.userData.g1.rotation.z = t * 0.8;
    ai.userData.g2.rotation.z = -t * 0.8 * (10 / 7) + 0.2;
    ai.userData.nodeMeshes.forEach((m, i) => m.scale.setScalar(1 + Math.sin(t * 3 + i * 1.3) * 0.25));
    trading.userData.arrow.position.y = -0.05 + Math.sin(t * 2) * 0.04;
    people.userData.b1.position.y = 0.25 + Math.sin(t * 1.8) * 0.05;
    people.userData.b2.position.y = -0.05 + Math.sin(t * 1.8 + 1.5) * 0.05;
    people.userData.globe.rotation.y = t * 0.6;

    // contact
    contactGroup.visible = contactVis > 0;
    if (contactGroup.visible) {
      const cp = L.contactPos;
      contactDog.position.set(cp[0] + 0.95, 0.03, cp[2] + 0.35);
      contactDog.rotation.y = -0.2;
      contactPlant.position.set(cp[0] - 1.1, 0, cp[2] - 0.5);
      const a = t * 0.9;
      const p1 = new THREE.Vector3(cp[0] + Math.cos(a) * 1.4, 2.0 + Math.sin(a * 2) * 0.25, cp[2] + Math.sin(a) * 0.9);
      const p2 = new THREE.Vector3(cp[0] + Math.cos(a + 0.1) * 1.4, 2.0 + Math.sin((a + 0.1) * 2) * 0.25, cp[2] + Math.sin(a + 0.1) * 0.9);
      plane.position.copy(p1);
      plane.lookAt(p2);
    }
    [dog, contactDog].forEach((d, i) => {
      d.userData.tail.rotation.y = Math.sin(t * 9 + i) * 0.55; // happy wag
      d.userData.head.rotation.z = Math.sin(t * 0.7 + i) * 0.1;
    });

    // screens (low fps)
    if (room.visible && t - lastTick > 0.4) {
      lastTick = t;
      screens.chart.tick();
      screens.dash.tick();
    }

    // camera (damped)
    camPos.set(...cam); camTgt.set(...tgt);
    if (!update._init) { camera.position.copy(camPos); update._tgt = camTgt.clone(); update._init = true; }
    const kc = 1 - Math.exp(-dt * 8);
    camera.position.lerp(camPos, kc);
    update._tgt.lerp(camTgt, kc);
    camera.lookAt(update._tgt);

    renderer.render(scene, camera);
    return { night, typing, scanning };
  }

  // Swap the placeholder for a real rigged model (assets/avatar.glb)
  async function loadAvatar(url) {
    const { loadGLBAvatar } = await import("./avatar-glb.js");
    const g = await loadGLBAvatar(url, { solidPlane, holoPlane, holoUniforms });
    scene.remove(avatar.root);
    scene.add(g.root);
    glbAvatar = g;
    return g.report;
  }

  return { update, resize, greet, renderer, loadAvatar };
}
