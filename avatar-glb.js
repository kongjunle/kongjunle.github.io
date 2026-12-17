// Loads a rigged .glb avatar (e.g. from Meshy/Tripo + Mixamo) and plugs it into the scene:
//  • scales it to the same height as the placeholder and puts its feet on y = 0
//  • applies the hologram scan (solid above the scan line, amber hologram below it)
//  • picks animation clips by name and cross-fades between them as you scroll
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const TARGET_HEIGHT = 2.5; // same height as the built-in placeholder
const FACING = 0; // radians. If your model faces away from the camera, set to Math.PI.

// Nudge the model per state if a clip sits too high/low/forward (x, y, z in scene units).
const STATE_OFFSETS = {
  sit: [0, 0, 0],
  type: [0, 0, 0],
};

// Which clip names (case-insensitive) count as which state, with fallbacks in order.
const PATTERNS = {
  idle: /idle|breath|stand/i,
  type: /typ/i,
  sit: /sit|seat/i,
  wave: /wav|hello|greet/i,
  chairwave: /hi_chair/i, // waving without getting up
  present: /talk|present|point|gesture|explain|speak/i,
};
const FALLBACKS = {
  type: ["type", "sit", "idle"],
  sit: ["sit", "idle"],
  wave: ["wave", "present", "idle"],
  chairwave: ["chairwave", "wave", "idle"],
  present: ["present", "idle"],
  scan: ["idle"],
  stand: ["idle"],
};

function makeHoloMaterial(holoPlane, holoUniforms) {
  const m = new THREE.MeshNormalMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    clippingPlanes: [holoPlane],
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = holoUniforms.uTime;
    sh.uniforms.uScanY = holoUniforms.uScanY;
    sh.uniforms.uColor = holoUniforms.uColor;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vWY; varying vec3 vVP;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y; vVP = -mvPosition.xyz;");
    const OUT = /gl_FragColor = vec4\( packNormalToRGB\( normal \), diffuseColor\.a \);/;
    if (!OUT.test(sh.fragmentShader)) console.warn("[avatar] hologram shader patch will not apply — three.js version changed?");
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "uniform float uTime; uniform float uScanY; uniform vec3 uColor; varying float vWY; varying vec3 vVP;\nvoid main() {")
      .replace(
        OUT,
        `float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vVP))), 2.0);
         float lines = smoothstep(0.75, 1.0, fract(vWY * 26.0 - uTime * 0.8));
         float edge = smoothstep(0.14, 0.0, uScanY - vWY);
         float flicker = 0.92 + 0.08 * sin(uTime * 23.0 + vWY * 4.0);
         float a = (0.10 + fres * 0.8 + lines * 0.22 + edge * 0.9) * flicker;
         vec3 col = uColor * (0.55 + fres * 1.3) + edge * vec3(1.0, 0.85, 0.6);
         gl_FragColor = vec4(col * a, a);`
      );
  };
  return m;
}

export async function loadGLBAvatar(url, { solidPlane, holoPlane, holoUniforms }) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  const holder = new THREE.Group(); // per-state offsets live here
  const root = new THREE.Group(); // scene positions/rotates this
  holder.rotation.y = FACING;
  holder.add(model);
  root.add(holder);

  // ── normalise size + put feet on the floor, centred ──
  model.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(model, true);
  const h = box.max.y - box.min.y;
  if (h > 0) model.scale.multiplyScalar(TARGET_HEIGHT / h);
  model.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(model, true);
  model.position.x -= (box.min.x + box.max.x) / 2;
  model.position.z -= (box.min.z + box.max.z) / 2;
  model.position.y -= box.min.y;

  // ── solid materials follow the scan plane; hologram twin below it ──
  const holoMat = makeHoloMaterial(holoPlane, holoUniforms);
  const meshes = [];
  model.traverse((o) => o.isMesh && meshes.push(o));
  meshes.forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => {
      mat.clippingPlanes = [solidPlane];
      mat.clipShadows = true;
      mat.needsUpdate = true;
    });
    let twin;
    if (m.isSkinnedMesh) {
      twin = new THREE.SkinnedMesh(m.geometry, holoMat);
      twin.bind(m.skeleton, m.bindMatrix);
      twin.position.copy(m.position);
      twin.quaternion.copy(m.quaternion);
      twin.scale.copy(m.scale);
      m.parent.add(twin);
    } else {
      twin = new THREE.Mesh(m.geometry, holoMat);
      m.add(twin);
    }
    twin.frustumCulled = false;
    twin.renderOrder = 2;
  });

  // ── animation ──
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const clipNames = gltf.animations.map((c) => c.name);
  for (const [state, re] of Object.entries(PATTERNS)) {
    const clip = gltf.animations.find((c) => re.test(c.name));
    if (clip) actions[state] = mixer.clipAction(clip);
  }
  if (!actions.idle && gltf.animations[0]) actions.idle = mixer.clipAction(gltf.animations[0]);
  let current = null;
  let currentState = "";
  const offTarget = new THREE.Vector3();

  function setState(state) {
    if (state === currentState) return;
    currentState = state;
    const key = (FALLBACKS[state] || ["idle"]).find((k) => actions[k]);
    const next = key ? actions[key] : null;
    if (!next || next === current) return;
    next.reset().fadeIn(0.4).play();
    current?.fadeOut(0.4);
    current = next;
  }

  function update(dt) {
    mixer.update(dt);
    const o = STATE_OFFSETS[currentState] || [0, 0, 0];
    offTarget.set(...o);
    holder.position.lerp(offTarget, 1 - Math.exp(-dt * 6));
  }

  return {
    root,
    isStatic: !gltf.animations.length, // no clips: the scene animates the whole body instead
    setState,
    update,
    report: { clips: clipNames, mapped: Object.keys(actions), meshes: meshes.length, skinned: meshes.filter((m) => m.isSkinnedMesh).length },
  };
}
