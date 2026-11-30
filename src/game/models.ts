import * as THREE from "three";
import { createSoftDot } from "./textures";

export interface BikeRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  rider: THREE.Group;
  headlight: THREE.SpotLight;
  headlightTarget: THREE.Object3D;
  visorMat: THREE.MeshStandardMaterial;
  tail: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
  underglow: THREE.Mesh;
  pool: THREE.Mesh;
}

function cyl(rt: number, rb: number, h: number, seg = 12) {
  return new THREE.CylinderGeometry(rt, rb, h, seg);
}

export function makeBike(): BikeRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x141c26,
    metalness: 0.74,
    roughness: 0.3,
    envMapIntensity: 1.5,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x5ff5d0,
    emissive: 0x3ef0c4,
    emissiveIntensity: 3.2,
    roughness: 0.3,
    metalness: 0.4,
  });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xa9b8c6, metalness: 1, roughness: 0.18, envMapIntensity: 1.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0a0e13, metalness: 0.5, roughness: 0.55 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 0.92, metalness: 0.02 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x40060d, emissive: 0xff2436, emissiveIntensity: 2.2, roughness: 0.3 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff6ff, emissiveIntensity: 3.5, roughness: 0.1 });

  // chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 1.42), bodyMat);
  chassis.position.set(0, 0.72, 0.1);
  chassis.castShadow = true;
  group.add(chassis);

  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), bodyMat);
  tank.scale.set(1.0, 0.72, 1.75);
  tank.position.set(0, 0.98, -0.06);
  tank.castShadow = true;
  group.add(tank);

  const fairing = new THREE.Mesh(cyl(0.04, 0.34, 0.9, 14), bodyMat);
  fairing.rotation.x = -Math.PI / 2.36;
  fairing.position.set(0, 0.92, -0.78);
  group.add(fairing);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.72), dark);
  seat.position.set(0, 1.04, 0.46);
  group.add(seat);

  const tailBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.5), bodyMat);
  tailBody.position.set(0, 0.99, 0.92);
  tailBody.rotation.x = 0.22;
  group.add(tailBody);

  // accents
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.345, 0.035, 0.9), accentMat);
  strip.position.set(0, 0.86, -0.05);
  group.add(strip);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.6), accentMat);
    side.position.set(s * 0.175, 0.79, 0.3);
    group.add(side);
  }

  // wheels
  const wheels: THREE.Object3D[] = [];
  for (const [z, r] of [
    [-0.82, 0.355],
    [0.86, 0.345],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, r, z);
    const tireGeo = new THREE.CylinderGeometry(r, r, 0.17, 24);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, rubber);
    tire.castShadow = true;
    pivot.add(tire);
    const rimGeo = new THREE.TorusGeometry(r * 0.62, 0.026, 6, 22);
    rimGeo.rotateY(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, chrome);
    pivot.add(rim);
    const hubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.19, 10);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, chrome);
    pivot.add(hub);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.025, r * 1.15), chrome);
      spoke.rotation.x = (i / 3) * Math.PI;
      pivot.add(spoke);
    }
    const brake = new THREE.Mesh(new THREE.TorusGeometry(r * 0.4, 0.015, 5, 16), accentMat);
    brake.rotation.y = Math.PI / 2;
    pivot.add(brake);
    group.add(pivot);
    wheels.push(pivot);
  }

  // forks, bars, mirrors, pegs
  for (const s of [-1, 1]) {
    const fork = new THREE.Mesh(cyl(0.026, 0.03, 0.95, 8), chrome);
    fork.position.set(s * 0.13, 0.78, -0.78);
    fork.rotation.x = 0.24;
    group.add(fork);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.02), dark);
    mirror.position.set(s * 0.36, 1.28, -0.5);
    group.add(mirror);
    const peg = new THREE.Mesh(cyl(0.025, 0.025, 0.18, 6), chrome);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(s * 0.28, 0.49, 0.36);
    group.add(peg);
  }
  const handlebar = new THREE.Mesh(cyl(0.022, 0.022, 0.62, 8), chrome);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.14, -0.55);
  group.add(handlebar);

  // exhaust
  const exhaust = new THREE.Mesh(cyl(0.05, 0.07, 0.9, 10), chrome);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.2, 0.46, 0.55);
  group.add(exhaust);
  const exhaustTip = new THREE.Mesh(cyl(0.075, 0.075, 0.1, 10), accentMat);
  exhaustTip.rotation.x = Math.PI / 2;
  exhaustTip.position.set(0.2, 0.46, 1.02);
  group.add(exhaustTip);

  // headlight
  const lightHousing = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), dark);
  lightHousing.position.set(0, 0.94, -1.06);
  lightHousing.scale.set(1, 0.9, 0.7);
  group.add(lightHousing);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.115, 18), lensMat);
  lens.position.set(0, 0.94, -1.16);
  lens.rotation.y = Math.PI;
  group.add(lens);

  const headlight = new THREE.SpotLight(0xe6f4ff, 430, 92, 0.52, 0.42, 1.6);
  headlight.position.set(0, 1.0, -1.1);
  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, 0.2, -26);
  group.add(headlightTarget);
  headlight.target = headlightTarget;
  group.add(headlight);

  // projected pool of light on the wet road (guarantees readable ground)
  const poolGeo = new THREE.PlaneGeometry(13, 34);
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = 128;
  poolCanvas.height = 128;
  const pctx = poolCanvas.getContext("2d")!;
  const pg = pctx.createRadialGradient(64, 20, 2, 64, 20, 62);
  pg.addColorStop(0, "rgba(255,255,255,0.95)");
  pg.addColorStop(0.35, "rgba(220,240,255,0.5)");
  pg.addColorStop(0.7, "rgba(180,215,255,0.14)");
  pg.addColorStop(1, "rgba(160,200,255,0)");
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 128, 128);
  const poolTex = new THREE.CanvasTexture(poolCanvas);
  const pool = new THREE.Mesh(
    poolGeo,
    new THREE.MeshBasicMaterial({
      map: poolTex,
      color: 0xbfe0ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.05, -15.5);
  group.add(pool);

  // taillight + point light
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.03), redMat);
  tail.position.set(0, 1.02, 1.17);
  group.add(tail);
  const tailLight = new THREE.PointLight(0xff2a44, 2.2, 4, 2);
  tailLight.position.set(0, 0.9, 1.3);
  group.add(tailLight);

  // underglow
  const glowGeo = new THREE.PlaneGeometry(2.8, 4.4);
  const glow = new THREE.Mesh(
    glowGeo,
    new THREE.MeshBasicMaterial({
      color: 0x35e8d0,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: createSoftDot(),
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.035;
  group.add(glow);

  // contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 2.6),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.02, 0.05);
  shadow.scale.set(0.9, 1, 1);
  group.add(shadow);

  /* ------------------------------ rider ------------------------------ */
  const rider = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: 0x1a2129, roughness: 0.72, metalness: 0.18 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x141a20, roughness: 0.86, metalness: 0.1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a7157, roughness: 0.62 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xdfe7ea, roughness: 0.22, metalness: 0.55 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1117,
    metalness: 1,
    roughness: 0.06,
    envMapIntensity: 1.8,
  });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x222c36, roughness: 0.65, metalness: 0.25 });
  const amber = new THREE.MeshStandardMaterial({
    color: 0xffb95c,
    emissive: 0xff9d3a,
    emissiveIntensity: 2.4,
    roughness: 0.4,
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 4, 10), jacket);
  torso.position.set(0, 1.5, 0.32);
  torso.rotation.x = 0.48;
  torso.castShadow = true;
  rider.add(torso);
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.3), pants);
  hips.position.set(0, 1.19, 0.44);
  rider.add(hips);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), helmetMat);
  head.position.set(0, 1.9, 0.06);
  head.scale.set(0.94, 1.0, 1.06);
  head.castShadow = true;
  rider.add(head);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.176, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), visorMat);
  visor.position.set(0, 1.9, -0.005);
  visor.rotation.x = Math.PI * 0.44;
  rider.add(visor);
  const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.36), amber);
  helmetStripe.position.set(0, 2.04, 0.05);
  rider.add(helmetStripe);

  for (const s of [-1, 1]) {
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.3, 3, 6), jacket);
    upper.position.set(s * 0.24, 1.55, 0.08);
    upper.rotation.set(1.05, 0, s * -0.2);
    rider.add(upper);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 3, 6), jacket);
    fore.position.set(s * 0.28, 1.31, -0.28);
    fore.rotation.set(1.3, 0, s * -0.12);
    rider.add(fore);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), skin);
    glove.position.set(s * 0.3, 1.16, -0.53);
    rider.add(glove);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 3, 7), pants);
    thigh.position.set(s * 0.2, 1.04, 0.44);
    thigh.rotation.set(0.8, 0, s * 0.12);
    rider.add(thigh);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 3, 6), pants);
    shin.position.set(s * 0.28, 0.78, 0.5);
    shin.rotation.set(-0.35, 0, s * 0.08);
    rider.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.28), dark);
    boot.position.set(s * 0.29, 0.6, 0.36);
    rider.add(boot);
  }

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.28), packMat);
  pack.position.set(0, 1.53, 0.62);
  pack.rotation.x = 0.18;
  pack.castShadow = true;
  rider.add(pack);
  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.045, 0.02), amber);
  packStripe.position.set(0, 1.6, 0.77);
  packStripe.rotation.x = 0.18;
  rider.add(packStripe);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 4), chrome);
  antenna.position.set(0.15, 1.9, 0.68);
  rider.add(antenna);

  rider.rotation.x = 0;
  group.add(rider);

  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = true;
  });

  return { group, wheels, rider, headlight, headlightTarget, visorMat, tail, bodyMat, shadow, underglow: glow, pool };
}

/* ------------------------------- gate -------------------------------- */

function gateTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 256);
  const grd = ctx.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, "rgba(20,255,210,0.32)");
  grd.addColorStop(0.5, "rgba(20,255,210,0.05)");
  grd.addColorStop(1, "rgba(20,255,210,0.3)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#5ff5d0";
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = "rgba(95,245,208,0.55)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    const y = 60 + i * 34;
    ctx.moveTo(40, y + 22);
    ctx.lineTo(120, y);
    ctx.lineTo(200, y + 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(312, y + 22);
    ctx.lineTo(392, y);
    ctx.lineTo(472, y + 22);
    ctx.stroke();
  }
  ctx.fillStyle = "#c9fff3";
  ctx.font = "700 54px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  ctx.textAlign = "center";
  ctx.shadowColor = "#5ff5d0";
  ctx.shadowBlur = 24;
  ctx.fillText("DROP GATE", 256, 148);
  ctx.font = "500 20px 'JetBrains Mono', monospace";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#8dffe7";
  ctx.fillText("COURIER CLEARANCE // DISTRICT 07", 256, 180);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export interface GateRig {
  group: THREE.Group;
  curtain: THREE.Mesh;
  curtainMat: THREE.MeshBasicMaterial;
  strips: THREE.Mesh[];
}

export function makeGate(accent = 0x5ff5d0): GateRig {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1c2933, roughness: 0.35, metalness: 0.85 });
  const neon = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 5,
    roughness: 0.25,
  });
  const strips: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.4, 0.42), metal);
    post.position.set(s * 12.4, 3.7, 0);
    post.castShadow = true;
    group.add(post);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6.6, 0.06), neon);
    strip.position.set(s * 12.1, 3.8, 0.24);
    group.add(strip);
    strips.push(strip);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), metal);
    foot.position.set(s * 12.4, 0.2, 0);
    group.add(foot);
    for (let i = 0; i < 3; i++) {
      const chev = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      chev.position.set(s * 12.1, 1.4 + i * 1.9, 0.3);
      chev.rotation.y = s > 0 ? Math.PI : 0;
      group.add(chev);
    }
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.5, 0.5), metal);
  beam.position.set(0, 7.3, 0);
  group.add(beam);
  const beamStrip = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.12, 0.12), neon);
  beamStrip.position.set(0, 7.02, 0.26);
  group.add(beamStrip);
  strips.push(beamStrip);

  const curtainMat = new THREE.MeshBasicMaterial({
    map: gateTexture(),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 5.6), curtainMat);
  curtain.position.set(0, 3.7, 0);
  group.add(curtain);

  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(24.4, 3.2),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, 0.04, 0);
  group.add(floorGlow);

  for (const s of [-1, 1]) {
    const beacon = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 26),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    beacon.position.set(s * 12.3, 14, 0);
    beacon.rotation.y = Math.PI / 2;
    group.add(beacon);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 24, 0.1),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    core.position.set(s * 12.1, 14, 0.02);
    group.add(core);
  }
  return { group, curtain, curtainMat, strips };
}

/* ----------------------------- particles ----------------------------- */

export interface ParticleOpts {
  capacity: number;
  gravity: number;
  drag: number;
  blending?: THREE.Blending;
  sizeScale?: number;
}

export class Particles {
  points: THREE.Points;
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private cursor = 0;
  private cap: number;
  private gravity: number;
  private drag: number;
  private geo: THREE.BufferGeometry;
  private mat: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene, opts: ParticleOpts) {
    this.cap = opts.capacity;
    this.gravity = opts.gravity;
    this.drag = opts.drag;
    this.pos = new Float32Array(this.cap * 3);
    this.col = new Float32Array(this.cap * 3);
    this.size = new Float32Array(this.cap);
    this.alpha = new Float32Array(this.cap);
    this.vel = new Float32Array(this.cap * 3);
    this.life = new Float32Array(this.cap);
    this.maxLife = new Float32Array(this.cap);
    for (let i = 0; i < this.cap; i++) this.pos[i * 3 + 1] = -999;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("aColor", new THREE.BufferAttribute(this.col, 3));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1));
    this.geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: createSoftDot() },
        uScale: { value: opts.sizeScale ?? 260 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uScale;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (uScale / max(0.1, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vColor, t.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: opts.blending ?? THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: THREE.ColorRepresentation,
    size: number,
    life: number
  ) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.cap;
    const c = new THREE.Color(color);
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = c.r;
    this.col[i * 3 + 1] = c.g;
    this.col[i * 3 + 2] = c.b;
    this.size[i] = size;
    this.alpha[i] = 1;
    this.life[i] = life;
    this.maxLife[i] = life;
  }

  burst(
    x: number,
    y: number,
    z: number,
    count: number,
    color: THREE.ColorRepresentation,
    speed = 6,
    size = 1.2,
    life = 0.7,
    up = 1
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * speed;
      this.spawn(
        x + (Math.random() - 0.5) * 0.4,
        y + (Math.random() - 0.5) * 0.4,
        z + (Math.random() - 0.5) * 0.4,
        Math.cos(a) * r,
        (Math.random() * 0.8 + 0.2) * speed * up,
        Math.sin(a) * r,
        color,
        size * (0.5 + Math.random()),
        life * (0.5 + Math.random() * 0.8)
      );
    }
  }

  update(dt: number) {
    let any = false;
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        this.pos[i * 3 + 1] = -999;
        continue;
      }
      const damp = Math.max(0, 1 - this.drag * dt);
      this.vel[i * 3] *= damp;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * damp + this.gravity * dt;
      this.vel[i * 3 + 2] *= damp;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      this.alpha[i] = k * k;
      this.size[i] *= 1 + dt * 0.4;
    }
    if (any) {
      (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.geo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (this.geo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (this.geo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}

/* -------------------------------- rain -------------------------------- */

export class RainSystem {
  lines: THREE.LineSegments;
  private data: { x: number; y: number; z: number; len: number; spd: number }[] = [];
  private positions: Float32Array;
  private max = 1900;
  private geo: THREE.BufferGeometry;
  private mat: THREE.LineBasicMaterial;
  private count = 1900;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(this.max * 6);
    for (let i = 0; i < this.max; i++) {
      this.data.push({
        x: (Math.random() - 0.5) * 90,
        y: Math.random() * 34,
        z: (Math.random() - 0.5) * 110,
        len: 0.4 + Math.random() * 1.1,
        spd: 26 + Math.random() * 22,
      });
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.mat = new THREE.LineBasicMaterial({
      color: 0xa8c8e4,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lines = new THREE.LineSegments(this.geo, this.mat);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }

  setIntensity(v: number) {
    this.count = Math.floor(this.max * Math.min(1, Math.max(0, v)));
    this.geo.setDrawRange(0, this.count * 2);
    this.mat.opacity = 0.1 + v * 0.32;
    this.lines.visible = v > 0.02;
  }

  update(dt: number, cx: number, cz: number, wind: number, speed: number) {
    if (!this.lines.visible) return;
    const n = this.count;
    const arr = this.positions;
    for (let i = 0; i < n; i++) {
      const d = this.data[i];
      d.y -= d.spd * dt * (1 + speed * 0.006);
      d.x += wind * dt * 3;
      if (d.y < 0) {
        d.y = 24 + Math.random() * 18;
        d.x = cx + (Math.random() - 0.5) * 84;
        d.z = cz + (Math.random() - 0.5) * 110;
      }
      const i6 = i * 6;
      arr[i6] = d.x;
      arr[i6 + 1] = d.y;
      arr[i6 + 2] = d.z;
      arr[i6 + 3] = d.x - wind * d.len * 0.55;
      arr[i6 + 4] = d.y + d.len * 1.6;
      arr[i6 + 5] = d.z;
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
