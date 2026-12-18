import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  BufferGeometry,
  BufferAttribute,
  ShaderMaterial,
  Points,
  AdditiveBlending,
  Color,
  Vector2,
  Vector3,
  Raycaster,
  Plane,
} from 'three';

/* ---------- Shapes: each returns N points (x,y,z) ---------- */

const rand = (a, b) => a + Math.random() * (b - a);

function sun(n) {
  const out = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const corona = i % 7 === 0;
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    const radius = corona ? rand(1.65, 2.3) : 1.55 + rand(-0.04, 0.04);
    out.set([Math.cos(t) * r * radius, y * radius, Math.sin(t) * r * radius], i * 3);
  }
  return out;
}

// A 3×2 array of tilted solar panels drawn as cell grid lines.
function panels(n) {
  const out = new Float32Array(n * 3);
  const cols = 3, rows = 2, w = 1.15, h = 0.85, gap = 0.12;
  const tilt = -0.55, cosT = Math.cos(tilt), sinT = Math.sin(tilt);
  const totalW = cols * w + (cols - 1) * gap, totalH = rows * h + (rows - 1) * gap;
  for (let i = 0; i < n; i++) {
    const p = i % (cols * rows);
    const cx = (p % cols) * (w + gap) - totalW / 2;
    const cy = Math.floor(p / cols) * (h + gap) - totalH / 2;
    let x, y;
    if (Math.random() < 0.5) {
      x = cx + (Math.round(Math.random() * 6) / 6) * w; // vertical cell lines
      y = cy + Math.random() * h;
    } else {
      x = cx + Math.random() * w;
      y = cy + (Math.round(Math.random() * 4) / 4) * h; // horizontal cell lines
    }
    const z = rand(-0.02, 0.02);
    // tilt panels back like on a roof stand, then lift slightly
    out.set([x, y * cosT - z * sinT + 0.1, y * sinT + z * cosT], i * 3);
  }
  return out;
}

// House: box walls + triangular roof + door and window outlines.
function house(n) {
  const out = new Float32Array(n * 3);
  const W = 1.5, D = 1.1, H = 1.1, roofH = 0.95, base = -1.1;
  for (let i = 0; i < n; i++) {
    const k = Math.random();
    let x, y, z;
    if (k < 0.5) {
      // walls
      const side = Math.floor(Math.random() * 4);
      const u = rand(-1, 1), v = Math.random();
      y = base + v * H * 2;
      if (side < 2) { x = u * W; z = side ? D : -D; }
      else { z = u * D; x = side === 2 ? W : -W; }
    } else if (k < 0.9) {
      // roof slopes
      const side = Math.random() < 0.5 ? -1 : 1;
      const u = Math.random(), along = rand(-1.12, 1.12);
      x = along * W;
      z = side * D * 1.15 * (1 - u);
      y = base + H * 2 + roofH * u;
    } else {
      // door on the front + window
      const door = Math.random() < 0.5;
      const t = Math.random() * 4, e = Math.floor(t), f = t - e;
      const [x0, y0, w, h] = door ? [-0.25, base, 0.5, 0.95] : [0.55, base + 1.05, 0.5, 0.45];
      x = x0 + (e === 0 ? f * w : e === 1 ? w : e === 2 ? (1 - f) * w : 0);
      y = y0 + (e === 0 ? 0 : e === 1 ? f * h : e === 2 ? h : (1 - f) * h);
      z = D + 0.03;
    }
    out.set([x, y - 0.25, z], i * 3);
  }
  return out;
}

// Battery: cylinder body with charge rings and a lightning bolt.
function battery(n) {
  const out = new Float32Array(n * 3);
  const R = 0.95, H = 2.0;
  const bolt = [[0.15, 0.75], [-0.3, 0.0], [0.05, 0.0], [-0.15, -0.75], [0.3, 0.05], [-0.05, 0.05], [0.15, 0.75]];
  for (let i = 0; i < n; i++) {
    const k = Math.random();
    let x, y, z;
    if (k < 0.55) {
      const a = Math.random() * Math.PI * 2;
      y = rand(-H / 2, H / 2);
      if (Math.random() < 0.35) y = -H / 2 + (Math.floor(Math.random() * 5) + 0.5) * (H / 5) * 0.85; // charge rings
      x = Math.cos(a) * R; z = Math.sin(a) * R;
    } else if (k < 0.72) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R;
      x = Math.cos(a) * r; z = Math.sin(a) * r; y = Math.random() < 0.5 ? H / 2 : -H / 2;
    } else if (k < 0.8) {
      const a = Math.random() * Math.PI * 2, r = 0.35;
      x = Math.cos(a) * r; z = Math.sin(a) * r; y = H / 2 + rand(0, 0.22); // terminal
    } else {
      const s = Math.floor(Math.random() * (bolt.length - 1)), f = Math.random();
      x = bolt[s][0] + (bolt[s + 1][0] - bolt[s][0]) * f;
      y = bolt[s][1] + (bolt[s + 1][1] - bolt[s][1]) * f;
      z = R + 0.05;
    }
    out.set([x, y, z], i * 3);
  }
  return out;
}

/* ---------- Shaders ---------- */

const vertex = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute float aRand;
  uniform float uMix;
  uniform float uTime;
  uniform float uSize;
  uniform float uMotion;
  uniform vec3 uMouse;
  uniform float uMouseStrength;
  varying float vRand;
  varying float vDepth;

  void main() {
    float delay = aRand * 0.45;
    float t = smoothstep(delay, delay + 0.55, uMix);
    vec3 p = mix(aFrom, aTo, t);
    // scatter mid-morph so the shape "dissolves" and rebuilds
    p += normalize(p + 0.001) * sin(t * 3.14159) * (0.6 + aRand);
    // gentle breathing
    p += uMotion * 0.03 * vec3(sin(uTime * 1.3 + aRand * 40.0), cos(uTime * 1.1 + aRand * 30.0), sin(uTime * 0.9 + aRand * 20.0));

    vec4 world = modelMatrix * vec4(p, 1.0);
    vec3 d = world.xyz - uMouse;
    float dist = length(d);
    world.xyz += normalize(d + 0.0001) * uMouseStrength * smoothstep(1.3, 0.0, dist) * 0.55;

    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + aRand * 0.9) / -mv.z;
    vRand = aRand;
    vDepth = clamp((-mv.z - 4.0) / 6.0, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uWarm;
  uniform float uOpacity;
  varying float vRand;
  varying float vDepth;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.0, d);
    vec3 col = mix(uColorA, uColorB, step(1.0 - uWarm, vRand));
    gl_FragColor = vec4(col, alpha * uOpacity * (1.0 - vDepth * 0.6));
  }
`;

/* ---------- Scene ---------- */

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function createScene(canvas, { reducedMotion, onReady }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null; // WebGL not supported → caller shows the CSS fallback
  }

  const isSmall = () => window.innerWidth < 768;
  const lowPower = isSmall() || (navigator.hardwareConcurrency || 8) <= 4;
  const N = lowPower ? 3500 : 9000;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.25 : 1.75));

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 50);
  camera.position.set(0, 0, 7);

  const shapes = [sun(N), panels(N), house(N), battery(N)];
  const warmth = [0.75, 0.15, 0.3, 0.45]; // share of gold particles per shape

  const geometry = new BufferGeometry();
  const from = new Float32Array(shapes[0]);
  const to = new Float32Array(shapes[0]);
  const rnd = new Float32Array(N);
  for (let i = 0; i < N; i++) rnd[i] = Math.random();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3)); // required by three, unused
  geometry.setAttribute('aFrom', new BufferAttribute(from, 3));
  geometry.setAttribute('aTo', new BufferAttribute(to, 3));
  geometry.setAttribute('aRand', new BufferAttribute(rnd, 1));
  geometry.boundingSphere = null;

  const uniforms = {
    uMix: { value: 1 },
    uTime: { value: 0 },
    uSize: { value: (lowPower ? 26 : 22) * renderer.getPixelRatio() },
    uMotion: { value: reducedMotion ? 0 : 1 },
    uMouse: { value: new Vector3(99, 99, 99) },
    uMouseStrength: { value: 0 },
    uColorA: { value: new Color('#8b7bff') },
    uColorB: { value: new Color('#f5b942') },
    uWarm: { value: warmth[0] },
    uOpacity: { value: 0.9 },
  };

  const material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  /* --- state --- */
  let current = 0;
  let morphStart = -1;
  const MORPH_MS = 1400;
  const layout = { x: 0, y: 0, scale: 1, opacity: 0.9 };
  const target = { x: 0, y: 0, scale: 1, opacity: 0.9 };
  const pointer = new Vector2(0, 0);
  const smoothPointer = new Vector2(0, 0);
  let pointerActive = false;
  const raycaster = new Raycaster();
  const plane = new Plane(new Vector3(0, 0, 1), 0);
  const hit = new Vector3();
  let needsRender = true;
  let lastSide = 'hero';

  function halfWidth() {
    return Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect;
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    setLayout(lastSide);
  }

  // Freeze the in-between positions, then morph from there to the new shape.
  function morphTo(index) {
    if (index === current && morphStart < 0) return;
    const m = uniforms.uMix.value;
    if (m < 1) {
      for (let i = 0; i < N; i++) {
        const delay = rnd[i] * 0.45;
        let t = Math.min(1, Math.max(0, (m - delay) / 0.55));
        t = t * t * (3 - 2 * t);
        for (let k = 0; k < 3; k++) from[i * 3 + k] += (to[i * 3 + k] - from[i * 3 + k]) * t;
      }
    } else {
      from.set(to);
    }
    to.set(shapes[index]);
    geometry.attributes.aFrom.needsUpdate = true;
    geometry.attributes.aTo.needsUpdate = true;
    current = index;
    uniforms.uWarm.value = warmth[index];
    if (reducedMotion) {
      uniforms.uMix.value = 1;
      morphStart = -1;
    } else {
      uniforms.uMix.value = 0;
      morphStart = performance.now();
    }
    needsRender = true;
  }

  // Place the object beside the text on desktop, centred and dimmer on phones.
  function setLayout(side) {
    lastSide = side;
    if (isSmall()) {
      Object.assign(target, { x: 0, y: side === 'hero' ? 0.9 : 0, scale: 0.72, opacity: side === 'hero' ? 0.75 : 0.22 });
    } else {
      const hw = halfWidth();
      const x = side === 'left' ? -hw * 0.48 : side === 'right' || side === 'hero' ? hw * 0.5 : 0;
      Object.assign(target, { x, y: 0, scale: side === 'center' ? 1.15 : 1, opacity: side === 'center' ? 0.35 : 0.9 });
    }
    if (reducedMotion) Object.assign(layout, target);
    needsRender = true;
  }

  function onPointerMove(e) {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    pointerActive = true;
  }
  function onPointerLeave() {
    pointerActive = false;
  }

  window.addEventListener('resize', resize);
  if (!reducedMotion) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
  }
  resize();

  const startTime = performance.now();
  function frame(now) {
    const animate = !reducedMotion;
    if (animate) {
      uniforms.uTime.value = (now - startTime) / 1000;
      if (morphStart >= 0) {
        const p = Math.min(1, (now - morphStart) / MORPH_MS);
        uniforms.uMix.value = ease(p);
        if (p >= 1) morphStart = -1;
      }
      for (const k of ['x', 'y', 'scale', 'opacity']) layout[k] += (target[k] - layout[k]) * 0.06;

      smoothPointer.lerp(pointer, 0.08);
      // sway instead of a full spin, so flat shapes (panels) are never seen edge-on
      points.rotation.y = 0.45 + Math.sin(uniforms.uTime.value * 0.35) * 0.65 + smoothPointer.x * 0.3;
      points.rotation.x = smoothPointer.y * 0.25;
      points.rotation.z = -smoothPointer.x * 0.08;

      raycaster.setFromCamera(smoothPointer, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) uniforms.uMouse.value.copy(hit);
      uniforms.uMouseStrength.value += ((pointerActive ? 1 : 0) - uniforms.uMouseStrength.value) * 0.05;
    }
    points.position.set(layout.x, layout.y, 0);
    points.scale.setScalar(layout.scale);
    uniforms.uOpacity.value = layout.opacity;

    if (animate || needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
    raf = requestAnimationFrame(frame);
  }

  // Start a little rotated so the first view looks 3D even with reduced motion.
  points.rotation.set(0.25, 0.6, 0);
  let raf = requestAnimationFrame((t) => {
    frame(t);
    onReady?.();
  });

  return {
    morphTo,
    setLayout,
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
