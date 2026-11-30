import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { CityWorld } from "./city";
import { GameAudio } from "./audio";
import { makeBike, makeGate, Particles, RainSystem, type BikeRig, type GateRig } from "./models";
import { createGlowTexture, createParcelTexture, createSkyTexture, SKY_PRESETS, type SkyPreset } from "./textures";
import type { EngineCallbacks, GameSettings, HudState, RunResult } from "./types";

const LANES = [-9.75, -3.25, 3.25, 9.75];
const PLAY_X_LIMIT = 11.2;
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => window.setTimeout(resolve, 12)));

type Mode = "menu" | "playing" | "paused" | "over";

interface Car {
  active: boolean;
  x: number;
  z: number;
  speed: number;
  lane: number;
  kind: "car" | "truck";
  color: number;
  nearMissed: boolean;
  swerve: number;
  spin: number;
}
interface Parcel {
  active: boolean;
  x: number;
  z: number;
  phase: number;
}
interface Barrier {
  active: boolean;
  x: number;
  z: number;
}
interface GateSlot extends GateRig {
  slot: number;
  z: number;
  active: boolean;
}

interface Options {
  settings: GameSettings;
  callbacks: EngineCallbacks;
  audio: GameAudio;
}

export class NightShiftGame {
  settings: GameSettings;
  private cb: EngineCallbacks;
  private audio: GameAudio;
  private container: HTMLElement;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private composer?: EffectComposer;
  private bloom?: UnrealBloomPass;
  private skyTex?: THREE.Texture;
  private envMap?: THREE.Texture;
  private pmrem?: THREE.PMREMGenerator;
  private moon!: THREE.DirectionalLight;
  private heroLight!: THREE.PointLight;
  private lampLights: THREE.PointLight[] = [];
  private city?: CityWorld;
  private bike!: BikeRig;
  private rain!: RainSystem;
  private sparks!: Particles;
  private smoke!: Particles;
  private glowTex = createGlowTexture();

  private carBody!: THREE.InstancedMesh;
  private carCabin!: THREE.InstancedMesh;
  private carWheels!: THREE.InstancedMesh;
  private carLights!: THREE.InstancedMesh;
  private carGlow!: THREE.InstancedMesh;
  private pkgMesh!: THREE.InstancedMesh;
  private pkgHalo!: THREE.Points;
  private pkgRing!: THREE.InstancedMesh;
  private barrierBoard!: THREE.InstancedMesh;
  private barrierLeg!: THREE.InstancedMesh;
  private barrierLight!: THREE.InstancedMesh;
  private gates: GateSlot[] = [];
  private glowHaloMat!: THREE.PointsMaterial;

  private cars: Car[] = [];
  private parcels: Parcel[] = [];
  private barriers: Barrier[] = [];
  private gateCursor = 0;
  private parcelCursor = 0;
  private parcelHaloPos = new Float32Array(40 * 3);

  private mode: Mode = "menu";
  private playerZ = 0;
  private px = 0;
  private pvx = 0;
  private speed = 0;
  private lean = 0;
  private bob = 0;
  private wheelSpin = 0;
  private boost = 100;
  private boosting = false;
  private integrity = 100;
  private timeLeft = 75;
  private invuln = 0;
  private score = 0;
  private parcelsCollected = 0;
  private gatesPassed = 0;
  private nearMisses = 0;
  private topSpeed = 0;
  private combo = 0;
  private comboTimer = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private spawnTimer = 0;
  private packageTimer = 0;
  private barrierTimer = 4;
  private lightningTimer = 9;
  private flash = 0;
  private shake = 0;
  private scrapeCd = 0;
  private audioTimer = 0;
  private rainSplashAcc = 0;
  private steamAcc = 0;
  private exhaustAcc = 0;
  private skyPreset!: SkyPreset;
  private weatherTarget: "clear" | "rain" | "storm" | "fog" = "rain";
  private weatherAutoTimer = 0;
  private wet = 0.95;
  private rainLevel = 0.7;
  private fogLevel = 1;
  private clockMinutes = 23 * 60 + 48;
  private pausedRaf = 0;
  private raf = 0;
  private lastTs = 0;
  private disposed = false;
  private lookTarget = new THREE.Vector3();
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private keys = new Set<string>();
  private touch = { steer: 0, boost: false, brake: false };
  private timeouts: number[] = [];

  constructor(container: HTMLElement, opts: Options) {
    this.container = container;
    this.settings = { ...opts.settings };
    this.cb = opts.callbacks;
    this.audio = opts.audio;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = "block h-full w-full";
    container.appendChild(this.renderer.domElement);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(
      64,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      900
    );
    this.camera.position.set(6, 4, 9);

    this.bindEvents();
    this.resize();
  }

  /* ============================== SETUP ============================== */

  async init() {
    const step = async (pct: number, note: string, fn: () => void) => {
      if (this.disposed) return;
      this.cb.onProgress?.(pct, note);
      await nextFrame();
      if (this.disposed) return;
      fn();
    };

    await step(8, "Booting render core", () => {
      this.scene.fog = new THREE.FogExp2(0x0b1522, 0.014);
      this.pmrem = new THREE.PMREMGenerator(this.renderer);
    });

    await step(20, "Compiling atmosphere", () => this.applySky(true));

    await step(34, "Simulating city lights", () => this.buildLights());

    await step(48, "Pouring wet asphalt", () => {
      this.city = new CityWorld(this.scene, this.settings.quality);
      this.city.setWetness(0.95);
    });

    await step(62, "Rolling out the rider", () => this.buildTraffic());

    await step(74, "Tuning the machine", () => {
      this.bike = makeBike();
      this.scene.add(this.bike.group);
      this.heroLight = new THREE.PointLight(0xc4e4ff, 16, 18, 2);
      this.heroLight.position.set(1.6, 3.6, -2.2);
      this.scene.add(this.heroLight);
      this.rain = new RainSystem(this.scene);
      this.rain.setIntensity(0.7);
      this.sparks = new Particles(this.scene, { capacity: 420, gravity: -17, drag: 1.1, sizeScale: 230 });
      this.smoke = new Particles(this.scene, {
        capacity: 320,
        gravity: 1.6,
        drag: 2.1,
        blending: THREE.NormalBlending,
        sizeScale: 300,
      });
    });

    await step(86, "Stitching the route", () => {
      this.buildGameplayObjects();
      this.buildComposer();
      this.prepareMenu();
      this.applyQuality();
    });

    await step(94, "Warming shaders", () => {
      this.renderer.compile(this.scene, this.camera);
      this.renderer.render(this.scene, this.camera);
      this.camera.position.set(5.4, 3.2, 7.6);
      this.camera.lookAt(0, 1.3, -10);
    });

    await step(100, "Ready", () => {});
    if (this.disposed) return;
    this.cb.onReady?.();
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private applySky(first = false) {
    const preset = SKY_PRESETS[this.settings.timeOfDay] ?? SKY_PRESETS.night;
    this.skyPreset = preset;
    const tex = createSkyTexture(preset);
    const env = this.pmrem!.fromEquirectangular(tex).texture;
    const oldSky = this.skyTex;
    const oldEnv = this.envMap;
    this.skyTex = tex;
    this.envMap = env;
    this.scene.background = tex;
    this.scene.environment = env;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(new THREE.Color(preset.fog).lerp(new THREE.Color(0x2c4257), 0.4));
    }
    this.scene.backgroundIntensity = 1;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(preset.fog);
      this.scene.fog.density = this.fogDensityFor(this.weatherTarget);
    } else {
      this.scene.fog = new THREE.FogExp2(preset.fog, 0.014);
    }
    this.renderer.toneMappingExposure = preset.exposure;
    if (this.moon) {
      this.moon.intensity = preset.moonIntensity;
      this.moon.color.set(this.settings.timeOfDay === "dawn" || this.settings.timeOfDay === "dusk" ? 0xffd9b8 : 0xb9d5ff);
    }
    if (this.city) this.city.setNightIntensity(this.settings.timeOfDay === "dawn" ? 0.5 : 1);
    if (!first) {
      oldSky?.dispose();
      oldEnv?.dispose();
    }
  }

  private buildLights() {
    const preset = this.skyPreset ?? SKY_PRESETS.night;
    this.scene.add(new THREE.AmbientLight(0x243546, 0.85));
    this.moon = new THREE.DirectionalLight(
      this.settings.timeOfDay === "dawn" || this.settings.timeOfDay === "dusk" ? 0xffd9b8 : 0xbdd7ff,
      preset.moonIntensity
    );
    this.moon.position.set(38, 62, 24);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1536, 1536);
    this.moon.shadow.camera.left = -52;
    this.moon.shadow.camera.right = 52;
    this.moon.shadow.camera.top = 60;
    this.moon.shadow.camera.bottom = -35;
    this.moon.shadow.camera.near = 1;
    this.moon.shadow.camera.far = 190;
    this.moon.shadow.bias = -0.0006;
    this.moon.shadow.normalBias = 0.03;
    this.scene.add(this.moon);
    this.scene.add(this.moon.target);

    const fill = new THREE.DirectionalLight(0xff9b64, 0.55);
    fill.position.set(-40, 26, -20);
    this.scene.add(fill);

    const sky = new THREE.HemisphereLight(0x63879e, 0x0b1118, 0.38);
    this.scene.add(sky);

    for (let i = 0; i < 3; i++) {
      const lamp = new THREE.PointLight(0xffc58c, 26, 30, 2);
      lamp.position.set(0, 7, -i * 30);
      this.scene.add(lamp);
      this.lampLights.push(lamp);
    }
  }

  private buildTraffic() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.46,
      metalness: 0.4,
      envMapIntensity: 0.95,
    });
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x0d161f,
      roughness: 0.12,
      metalness: 0.92,
      envMapIntensity: 1.5,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 0.95, metalness: 0.05 });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 4.2,
      roughness: 0.3,
    });
    const bodyGeo = new THREE.BoxGeometry(1.92, 0.7, 4.4);
    bodyGeo.translate(0, 0.73, 0);
    const cabinGeo = new THREE.BoxGeometry(1.72, 0.62, 2.25);
    cabinGeo.translate(0, 1.25, 0.1);
    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const lightGeo = new THREE.BoxGeometry(0.42, 0.15, 0.06);
    const MAX = 18;
    this.carBody = new THREE.InstancedMesh(bodyGeo, bodyMat, MAX);
    this.carCabin = new THREE.InstancedMesh(cabinGeo, cabinMat, MAX);
    this.carWheels = new THREE.InstancedMesh(wheelGeo, wheelMat, MAX * 4);
    this.carLights = new THREE.InstancedMesh(lightGeo, lightMat, MAX * 2);
    this.carGlow = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: this.glowTex,
        color: 0xff3a52,
        transparent: true,
        opacity: 0.075,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      MAX
    );
    for (const m of [this.carBody, this.carCabin, this.carWheels, this.carLights, this.carGlow]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = false;
      this.scene.add(m);
    }
    for (let i = 0; i < MAX; i++) {
      this.tmpColor.set(0x9aa7b4);
      this.carBody.setColorAt(i, this.tmpColor);
      this.tmpColor.set(0x111820);
      this.carCabin.setColorAt(i, this.tmpColor);
      this.tmpColor.set(0xff2b40);
      this.carLights.setColorAt(i * 2, this.tmpColor);
      this.tmpColor.set(0xcfe6ff);
      this.carLights.setColorAt(i * 2 + 1, this.tmpColor);
      this.cars.push({
        active: false,
        x: 0,
        z: 0,
        speed: 0,
        lane: 0,
        kind: "car",
        color: 0x9aa7b4,
        nearMissed: false,
        swerve: 0,
        spin: 0,
      });
    }
    if (this.carBody.instanceColor) this.carBody.instanceColor.needsUpdate = true;
    if (this.carCabin.instanceColor) this.carCabin.instanceColor.needsUpdate = true;
    if (this.carLights.instanceColor) this.carLights.instanceColor.needsUpdate = true;
    this.carBody.count = MAX;
    this.carCabin.count = MAX;
    this.carWheels.count = MAX * 4;
    this.carLights.count = MAX * 2;
    this.carGlow.count = MAX;
  }

  private buildGameplayObjects() {
    // parcels
    const pkgGeo = new THREE.BoxGeometry(0.64, 0.52, 0.64);
    const pkgMat = new THREE.MeshStandardMaterial({
      map: createParcelTexture(),
      color: 0xffffff,
      roughness: 0.66,
      metalness: 0.16,
      emissive: 0xffa84a,
      emissiveIntensity: 0.34,
      envMapIntensity: 0.8,
    });
    this.pkgMesh = new THREE.InstancedMesh(pkgGeo, pkgMat, 40);
    this.pkgMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pkgMesh.frustumCulled = false;
    this.pkgMesh.castShadow = true;
    this.scene.add(this.pkgMesh);
    for (let i = 0; i < 40; i++) this.parcels.push({ active: false, x: 0, z: -999, phase: 0 });

    const haloGeo = new THREE.BufferGeometry();
    this.parcelHaloPos.fill(-999);
    haloGeo.setAttribute("position", new THREE.BufferAttribute(this.parcelHaloPos, 3));
    this.glowHaloMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: 0xffc46a,
      size: 2.2,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.pkgHalo = new THREE.Points(haloGeo, this.glowHaloMat);
    this.pkgHalo.frustumCulled = false;
    this.scene.add(this.pkgHalo);

    const ringGeo = new THREE.TorusGeometry(0.72, 0.024, 5, 28);
    ringGeo.rotateX(Math.PI / 2);
    this.pkgRing = new THREE.InstancedMesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      40
    );
    this.pkgRing.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pkgRing.frustumCulled = false;
    this.scene.add(this.pkgRing);

    // barriers
    const bGeo = new THREE.BoxGeometry(3.6, 0.9, 0.22);
    bGeo.translate(0, 0.9, 0);
    const bMat = new THREE.MeshStandardMaterial({ color: 0xff8a2b, roughness: 0.55, metalness: 0.2, emissive: 0x4a1c00, emissiveIntensity: 1 });
    this.barrierBoard = new THREE.InstancedMesh(bGeo, bMat, 4);
    const legGeo = new THREE.BoxGeometry(0.16, 1.4, 0.6);
    legGeo.translate(0, 0.7, 0);
    this.barrierLeg = new THREE.InstancedMesh(legGeo, new THREE.MeshStandardMaterial({ color: 0x232b33, metalness: 0.7, roughness: 0.4 }), 8);
    const blinkGeo = new THREE.SphereGeometry(0.14, 8, 6);
    this.barrierLight = new THREE.InstancedMesh(
      blinkGeo,
      new THREE.MeshStandardMaterial({ color: 0xffc23a, emissive: 0xff8a00, emissiveIntensity: 6 }),
      8
    );
    for (const m of [this.barrierBoard, this.barrierLeg, this.barrierLight]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      this.scene.add(m);
    }
    for (let i = 0; i < 4; i++) this.barriers.push({ active: false, x: 0, z: -999 });
    this.updateBarrierInstances();

    // gates
    for (let i = 0; i < 3; i++) {
      const rig = makeGate(0x5ff5d0);
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.gates.push({ ...rig, slot: i, z: -999, active: false });
    }
    this.updatePackageInstances();
  }

  private buildComposer() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.5, 0.5, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.setSize(w, h);
  }

  private prepareMenu() {
    this.px = 0;
    this.playerZ = 0;
    this.speed = 0;
    this.camera.position.set(5.4, 3.2, 7.6);
    this.camera.lookAt(0, 1.4, -10);
    this.bike.group.position.set(0, 0, 0);
    this.bike.group.rotation.set(0, 0.12, 0.02);
    this.setGameplayVisible(false);
    this.spawnAmbient();
    this.mode = "menu";
    this.cb.onHud?.(this.hud());
  }

  private spawnAmbient() {
    for (let i = 0; i < 8; i++) {
      this.spawnCar(-40 - Math.random() * 320, Math.floor(Math.random() * 4));
    }
  }

  setGameplayVisible(v: boolean) {
    this.pkgMesh.visible = v;
    this.pkgRing.visible = v;
    this.pkgHalo.visible = v;
    this.barrierBoard.visible = v;
    this.barrierLeg.visible = v;
    this.barrierLight.visible = v;
    this.gates.forEach((g) => (g.group.visible = v && g.active));
  }

  applyQuality() {
    const q = this.settings.quality;
    const pr = Math.min(window.devicePixelRatio || 1, q === "high" ? 1.5 : q === "medium" ? 1.15 : 1);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== "low";
    if (this.moon) {
      this.moon.castShadow = q !== "low";
      if (this.moon.shadow.map) {
        this.moon.shadow.map.dispose();
        this.moon.shadow.map = null as unknown as THREE.WebGLRenderTarget;
      }
      const size = q === "high" ? 1536 : 1024;
      this.moon.shadow.mapSize.set(size, size);
    }
    if (this.composer) this.composer.setPixelRatio(pr);
    if (this.bloom) {
      this.bloom.enabled = q === "high";
      this.bloom.strength = 0.5;
    }
    this.city?.setQuality(q);
    this.resize();
  }

  applySettings(s: GameSettings) {
    const prev = this.settings;
    this.settings = { ...s };
    if (prev.quality !== s.quality) this.applyQuality();
    if (prev.timeOfDay !== s.timeOfDay) this.applySky();
    if (prev.weather !== s.weather) {
      this.weatherAutoTimer = 0;
      this.weatherTarget = s.weather === "auto" ? "rain" : (s.weather as typeof this.weatherTarget);
    }
    if (prev.camera !== s.camera) this.setCamera(s.camera);
  }

  setCamera(mode: "chase" | "hood") {
    this.settings.camera = mode;
    if (this.bike) {
      this.bike.rider.visible = mode === "chase" || this.mode !== "playing";
      this.bike.shadow.visible = mode === "chase";
      this.bike.underglow.visible = mode === "chase";
      this.bike.pool.visible = mode === "chase";
    }
  }

  setVolumes(master: number, music: number, sfx: number) {
    this.audio.setVolumes(master, music, sfx);
  }

  /* ============================= CONTROLS ============================ */

  private bindEvents() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  private onVisibility = () => {
    if (document.hidden && this.mode === "playing") this.pause();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (document.querySelector('[data-modal="true"]')) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)
    ) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (e.code === "KeyP" || e.code === "Escape") {
      if (this.mode === "playing") this.pause();
      else if (this.mode === "paused") this.resume();
      return;
    }
    if (this.mode !== "playing") return;
    if (e.code === "KeyC") this.setCamera(this.settings.camera === "chase" ? "hood" : "chase");
    if (e.code === "KeyE" && !e.repeat) this.honk();
    if (e.code === "KeyR" && !e.repeat) this.startRun();
    if ((e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Space") && this.boost > 2) {
      if (!this.boosting) this.audio.boost();
      this.boosting = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Space") this.boosting = false;
  };

  private resize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
  };

  setSteer(v: number) {
    this.touch.steer = Math.max(-1, Math.min(1, v));
  }
  setBoost(b: boolean) {
    this.touch.boost = b;
    if (b && this.mode === "playing" && this.boost > 2 && !this.boosting) this.audio.boost();
  }
  setBrake(b: boolean) {
    this.touch.brake = b;
  }

  private honk() {
    this.audio.horn();
    for (const c of this.cars) {
      if (c.active && Math.abs(c.z - this.playerZ) < 45) c.swerve = (Math.random() > 0.5 ? 1 : -1) * 1.6;
    }
    this.cb.onEvent?.({ kind: "toast", label: "HORN", sub: "TRAFFIC YIELDING", tone: "cyan" });
  }

  /* ============================== PUBLIC ============================= */

  startRun() {
    this.audio.unlock().then(() => {
      this.audio.setEngineActive(true);
      this.audio.confirm();
    });
    this.resetRun();
    this.mode = "playing";
    this.bike.rider.visible = this.settings.camera === "chase";
    this.bike.shadow.visible = this.settings.camera === "chase";
    this.bike.underglow.visible = this.settings.camera === "chase";
    this.setGameplayVisible(true);
    this.cb.onPhase?.("playing");
    this.cb.onHud?.(this.hud());
    this.cb.onEvent?.({ kind: "toast", label: "SHIFT STARTED", sub: "COLLECT PARCELS · HIT DROP GATES", tone: "mint" });
  }

  pause() {
    if (this.mode !== "playing") return;
    this.mode = "paused";
    this.keys.clear();
    this.boosting = false;
    this.audio.setEngineActive(false);
    this.cb.onPhase?.("paused");
  }

  resume() {
    if (this.mode !== "paused") return;
    this.mode = "playing";
    this.lastTs = performance.now();
    this.audio.setEngineActive(true);
    this.cb.onPhase?.("playing");
  }

  toMenu() {
    this.mode = "menu";
    this.keys.clear();
    this.boosting = false;
    this.audio.setEngineActive(false);
    this.score = 0;
    this.timeLeft = 75;
    this.integrity = 100;
    this.boost = 100;
    this.speed = 0;
    this.playerZ = 0;
    this.px = 0;
    this.pvx = 0;
    this.cars.forEach((c) => (c.active = false));
    this.parcels.forEach((p) => (p.active = false));
    this.barriers.forEach((b) => (b.active = false));
    this.gates.forEach((g) => {
      g.active = false;
      g.group.visible = false;
    });
    this.updateCarInstances();
    this.updatePackageInstances();
    this.setGameplayVisible(false);
    this.bike.rider.visible = true;
    this.spawnAmbient();
    this.cb.onPhase?.("menu");
    this.cb.onHud?.(this.hud());
  }

  private resetRun() {
    this.playerZ = 0;
    this.px = 0;
    this.pvx = 0;
    this.speed = 20;
    this.lean = 0;
    this.boost = 100;
    this.boosting = false;
    this.integrity = 100;
    this.timeLeft = 75;
    this.invuln = 0;
    this.score = 0;
    this.parcelsCollected = 0;
    this.gatesPassed = 0;
    this.nearMisses = 0;
    this.topSpeed = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this.clockMinutes = 23 * 60 + 48;
    this.cars.forEach((c) => (c.active = false));
    this.parcels.forEach((p) => (p.active = false));
    this.barriers.forEach((b) => (b.active = false));
    this.gates.forEach((g) => {
      g.active = false;
      g.group.visible = false;
    });
    this.spawnTimer = 0.2;
    this.packageTimer = 0;
    this.barrierTimer = 6;
    this.weatherAutoTimer = 0;
    this.weatherTarget = this.settings.weather === "auto" ? "rain" : (this.settings.weather as typeof this.weatherTarget);
    // opening beats: parcels immediately ahead
    for (const [lane, z] of [
      [1, -34],
      [1, -46],
      [2, -66],
      [2, -78],
      [2, -90],
    ]) {
      this.spawnParcel(LANES[lane] + (Math.random() - 0.5), z);
    }
    for (let i = 0; i < 8; i++) {
      this.spawnCar(-58 - i * 26 - Math.random() * 18, Math.floor(Math.random() * 4));
    }
    this.pushGate(-185);
    this.mode = "playing";
    this.updateCarInstances();
    this.updatePackageInstances();
    this.updateBarrierInstances();
  }

  private endRun(reason: "time" | "wreck") {
    if (this.mode !== "playing") return;
    this.mode = "over";
    this.boosting = false;
    this.audio.setEngineActive(false);
    this.audio.gameOver();
    const result: RunResult = {
      score: Math.round(this.score),
      distance: Math.round(-this.playerZ),
      parcels: this.parcelsCollected,
      gates: this.gatesPassed,
      topSpeed: Math.round(Math.min(this.topSpeed, 82) * 3.6),
      nearMisses: this.nearMisses,
      reason,
      date: new Date().toISOString(),
    };
    this.cb.onGameOver?.(result);
    this.cb.onPhase?.("gameover");
  }

  /* ============================ LOOP ================================ */

  private loop = (ts: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dtRaw = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.1, Math.max(0, dtRaw));
    const realDt = Math.min(0.5, Math.max(0, dtRaw));
    if (this.mode === "paused") {
      this.renderFrame();
      return;
    }
    this.elapsed += dt;
    if (this.mode === "playing") this.updateGameplay(dt, realDt);
    else this.updateAmbient(dt);
    this.updateVisuals(dt);
    this.updateCamera(dt);
    this.renderFrame();
    if (this.mode === "playing") {
      this.hudTimer += dt;
      if (this.hudTimer > 0.08) {
        this.hudTimer = 0;
        this.cb.onHud?.(this.hud());
      }
      this.audioTimer += dt;
      if (this.audioTimer > 0.16) {
        this.audioTimer = 0;
        this.audio.setSpeed(Math.min(1, this.speed / 78), this.boosting);
        this.audio.setRain(this.rainLevel * 0.9);
      }
    }
  };

  private renderFrame() {
    if (!this.renderer) return;
    if (this.composer && this.bloom?.enabled) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /* ========================== GAMEPLAY ============================== */

  private updateGameplay(dt: number, realDt = dt) {
    const s = this.settings;
    const steerInput =
      (this.keys.has("ArrowLeft") || this.keys.has("KeyA") ? -1 : 0) +
      (this.keys.has("ArrowRight") || this.keys.has("KeyD") ? 1 : 0) +
      (s.touchSteer ? this.touch.steer : 0);
    const steer = Math.max(-1, Math.min(1, steerInput));
    const throttle = this.keys.has("ArrowUp") || this.keys.has("KeyW");
    const brake = this.keys.has("ArrowDown") || this.keys.has("KeyS") || this.touch.brake;
    const wantBoost = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.keys.has("Space") || this.touch.boost;

    if (wantBoost && this.boost > 1 && this.speed > 8) {
      if (!this.boosting) this.audio.boost();
      this.boosting = true;
    } else this.boosting = false;

    // lateral bike physics — weighted, grippy, with a little drift
    const accel = 46 * (1 - Math.min(0.35, Math.abs(this.pvx) / 40));
    this.pvx += steer * accel * dt;
    this.pvx *= Math.exp(-6.2 * dt);
    this.pvx = THREE.MathUtils.clamp(this.pvx, -17, 17);
    this.px += this.pvx * dt;

    if (Math.abs(this.px) > PLAY_X_LIMIT) {
      this.px = Math.sign(this.px) * PLAY_X_LIMIT;
      if (Math.abs(this.pvx) > 2) {
        this.pvx *= -0.28;
        this.shake = Math.min(1, this.shake + 0.18);
        if (this.scrapeCd <= 0) {
          this.sparks.burst(this.px, 0.5, this.playerZ - 0.2, 16, 0xffbf6a, 5, 0.7, 0.5);
          this.scrapeCd = 0.45;
        }
        this.speed *= 0.992;
      }
    }
    this.scrapeCd -= dt;

    let targetSpeed = throttle ? 58 : 39;
    if (brake) targetSpeed = 13;
    if (this.boosting) targetSpeed = 82;
    const rate = targetSpeed > this.speed ? (this.boosting ? 26 : throttle ? 16 : 11) : brake ? 26 : 9;
    this.speed += THREE.MathUtils.clamp(targetSpeed - this.speed, -rate * dt, rate * dt);
    this.speed = Math.max(6, this.speed);
    this.topSpeed = Math.max(this.topSpeed, this.speed);

    // distance & score
    this.playerZ -= this.speed * dt;
    this.score += this.speed * dt * 1.35;
    this.timeLeft -= realDt;
    this.clockMinutes += realDt * 0.65;

    if (this.boosting) {
      this.boost = Math.max(0, this.boost - 25 * dt);
      this.shake = Math.min(1, this.shake + dt * 0.6);
    } else {
      this.boost = Math.min(100, this.boost + dt * 2.6);
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    this.invuln = Math.max(0, this.invuln - dt);
    this.flash = Math.max(0, this.flash - dt * 1.9);

    this.spawnTraffic(dt);
    this.spawnParcels(dt);
    this.spawnBarriers(dt);
    this.manageGate();

    this.checkCollisions(dt);
    this.updateWeather(dt);
    this.city?.update(this.playerZ, this.elapsed);

    // thunder + flashes
    if (this.weatherTarget === "storm" || this.weatherTarget === "rain") {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5 + Math.random() * 11;
        this.flash = 1;
        this.cb.onLightning?.();
        this.timeouts.push(
          window.setTimeout(() => {
            if (!this.disposed) this.audio.thunder();
          }, 240 + Math.random() * 800)
        );
      }
    }

    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endRun("time");
    }
  }

  private updateAmbient(dt: number) {
    if (this.mode === "menu") {
      this.updateWeather(dt);
      this.city?.update(this.playerZ, this.elapsed);
      this.updateTrafficMotion(dt);
      this.bike.group.position.set(0, 0, 0);
      this.lean *= Math.exp(-2 * dt);
      this.px *= Math.exp(-2 * dt);
    } else {
      this.city?.update(this.playerZ, this.elapsed);
    }
  }

  private updateVisuals(dt: number) {
    // bike pose
    this.lean += (-this.pvx * 0.033 - this.lean) * Math.min(1, dt * 9);
    this.lean = THREE.MathUtils.clamp(this.lean, -0.46, 0.46);
    const playing = this.mode === "playing" || this.mode === "over";
    const speedBob = Math.min(1, this.speed / 60);
    this.bob += dt * (4 + speedBob * 6);
    const riding = this.mode === "playing";
    const bikeY = riding ? Math.sin(this.bob) * 0.018 : 0;
    this.bike.group.position.set(this.px, bikeY, this.playerZ);
    this.bike.group.rotation.z = this.mode === "menu" ? 0.015 : this.lean;
    this.bike.group.rotation.x = riding ? -0.015 - speedBob * 0.02 - (this.boosting ? 0.035 : 0) : 0;
    this.bike.group.rotation.y = this.mode === "menu" ? 0.18 : -this.lean * 0.2;
    this.bike.rider.rotation.z = -this.lean * 0.4;
    this.bike.rider.rotation.x = riding ? Math.sin(this.bob * 1.3) * 0.012 : 0;

    this.bike.pool.scale.set(1 + Math.min(0.35, speedBob * 0.3), 1 + speedBob * 0.65, 1);
    this.bike.pool.position.z = -14 - speedBob * 8;
    this.wheelSpin += (this.speed * dt) / 0.35;
    this.bike.wheels.forEach((w) => (w.rotation.x = this.wheelSpin));

    // exhaust & speed particles
    if (playing) {
      this.exhaustAcc += dt;
      if (this.exhaustAcc > (this.boosting ? 0.02 : 0.075)) {
        this.exhaustAcc = 0;
        const bx = this.px + (Math.random() - 0.5) * 0.35;
        const bz = this.playerZ + 1.25;
        if (this.boosting) {
          this.sparks.spawn(bx, 0.55, bz, (Math.random() - 0.5) * 2.4, Math.random() * 1.2, 8 + Math.random() * 5, 0x5ff5d0, 0.55, 0.3);
          this.smoke.spawn(bx, 0.5, bz, (Math.random() - 0.5) * 1.2, 0.4, 4, 0x58ffd8, 0.6, 0.34);
        } else {
          this.smoke.spawn(bx, 0.52, bz, (Math.random() - 0.5) * 0.5, 0.3, 2.5, 0x33414f, 0.55, 0.45);
        }
      }
    }
    // steam venting from the street grates
    if (this.mode !== "paused") {
      this.steamAcc += dt;
      if (this.steamAcc > 0.075) {
        this.steamAcc = 0;
        const side = Math.random() > 0.5 ? 1 : -1;
        this.smoke.spawn(
          side * (10.5 + Math.random() * 2),
          0.15,
          this.playerZ - 24 - Math.random() * 90,
          (Math.random() - 0.5) * 0.7,
          1.9 + Math.random() * 1.6,
          0.4 + Math.random() * 0.6,
          0x8fa4b4,
          2.4 + Math.random() * 1.8,
          2.6 + Math.random() * 1.4
        );
      }
    }
    // rain splashes near the player
    if (this.rainLevel > 0.1 && (this.mode === "playing" || this.mode === "menu")) {
      this.rainSplashAcc += dt;
      if (this.rainSplashAcc > 0.03) {
        this.rainSplashAcc = 0;
        const sx = this.px + (Math.random() - 0.5) * 34;
        const sz = this.playerZ - Math.random() * 50 + 8;
        this.smoke.spawn(sx, 0.06, sz, (Math.random() - 0.5) * 1.4, 1.4 + Math.random(), (Math.random() - 0.5) * 1.4, 0x9fc7e6, 0.55, 0.3);
      }
    }

    this.rain.setIntensity(
      this.rainLevel * (this.settings.quality === "high" ? 1 : this.settings.quality === "medium" ? 0.7 : 0.4)
    );
    this.rain.update(dt, this.px, this.playerZ, -2.4, this.speed);
    this.sparks.update(dt);
    this.smoke.update(dt);

    // package / gate / traffic animation
    this.updatePackageInstances();
    this.animateGates(dt);
    this.updateCarInstances();
    this.updateBarrierInstances();

    // lights follow the rider
    if (this.moon) {
      this.moon.position.set(this.px + 36, 62, this.playerZ + 26);
      this.moon.target.position.set(this.px, 0, this.playerZ - 26);
      this.moon.intensity = this.skyPreset.moonIntensity + this.flash * 2.6;
    }
    if (this.city) {
      const near = this.city.nearestLamps(this.playerZ, this.lampLights.length);
      this.lampLights.forEach((l, i) => {
        const p = near[i];
        if (p) {
          l.position.set(p.x, 6.7, p.z);
          l.visible = true;
        } else l.visible = false;
      });
    }
    this.heroLight.position.set(this.px + 1.7, 3.5, this.playerZ - 2.2);
    this.heroLight.intensity = this.mode === "menu" || this.mode === "over" ? 46 : 24;
    this.scene.backgroundIntensity = 1 + this.flash * 1.6;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density += (this.fogDensityFor(this.weatherTarget) * this.fogLevel - this.scene.fog.density) * Math.min(1, dt * 0.7);
    }
    this.shake = Math.max(0, this.shake - dt * 2.6);
  }

  /* -------------------------- weather -------------------------------- */

  private fogDensityFor(w: typeof this.weatherTarget) {
    const base = w === "clear" ? 0.0045 : w === "fog" ? 0.022 : w === "storm" ? 0.0135 : 0.0092;
    return base * (this.settings.timeOfDay === "dawn" ? 1.2 : 1);
  }

  private updateWeather(dt: number) {
    if (this.settings.weather !== "auto") {
      this.weatherTarget = this.settings.weather as typeof this.weatherTarget;
    } else {
      this.weatherAutoTimer += dt;
      if (this.weatherAutoTimer > 34) {
        this.weatherAutoTimer = 0;
        const seq: (typeof this.weatherTarget)[] = ["rain", "storm", "rain", "clear", "fog"];
        const idx = seq.indexOf(this.weatherTarget);
        this.weatherTarget = seq[(idx + 1) % seq.length];
        const labels = { rain: "RAIN INCREASING", storm: "THUNDERSTORM", clear: "SKIES CLEARING", fog: "LOW VISIBILITY" };
        this.cb.onEvent?.({ kind: "toast", label: "WEATHER SHIFT", sub: labels[this.weatherTarget], tone: "cyan" });
      }
    }
    const wetTarget =
      this.weatherTarget === "storm" ? 1 : this.weatherTarget === "rain" ? 0.95 : this.weatherTarget === "fog" ? 0.8 : 0.38;
    const rainTarget = this.weatherTarget === "storm" ? 1 : this.weatherTarget === "rain" ? 0.72 : this.weatherTarget === "fog" ? 0.12 : 0;
    const fogTarget = this.weatherTarget === "fog" ? 1.15 : this.weatherTarget === "storm" ? 1.05 : 0.8;
    this.wet += (wetTarget - this.wet) * Math.min(1, dt * 0.5);
    this.rainLevel += (rainTarget - this.rainLevel) * Math.min(1, dt * 0.7);
    this.fogLevel += (fogTarget - this.fogLevel) * Math.min(1, dt * 0.5);
    this.city?.setWetness(this.wet);
    if (this.rain) this.rain.lines.visible = this.rainLevel > 0.02;
  }

  private get weatherName() {
    return this.weatherTarget.toUpperCase();
  }

  /* --------------------------- spawning ------------------------------ */

  private spawnTraffic(dt: number) {
    this.spawnTimer -= dt;
    const target = 10 + Math.min(8, Math.floor(-this.playerZ / 200));
    const active = this.cars.filter((c) => c.active).length;
    if (this.spawnTimer <= 0 && active < target) {
      this.spawnTimer = 0.55 + Math.random() * 0.7;
      const z = this.playerZ - 105 - Math.random() * 130;
      let lane = Math.floor(Math.random() * 4);
      for (let attempt = 0; attempt < 8; attempt++) {
        const test = Math.floor(Math.random() * 4);
        const blocked = this.cars.some((c) => c.active && c.lane === test && Math.abs(c.z - z) < 26);
        if (!blocked) {
          lane = test;
          break;
        }
      }
      this.spawnCar(z, lane);
    }
    this.updateTrafficMotion(dt);
  }

  private spawnCar(z: number, lane: number) {
    const slot = this.cars.findIndex((c) => !c.active);
    if (slot < 0) return;
    const car = this.cars[slot];
    const truck = Math.random() > 0.82;
    const palette = [0xa8b4bd, 0x3b4a59, 0x8a2a32, 0x255059, 0xd3dade, 0x35456f, 0xd8a53c, 0x4a4a4e];
    car.active = true;
    car.kind = truck ? "truck" : "car";
    car.lane = lane;
    car.x = LANES[lane] + (Math.random() - 0.5) * 0.7;
    car.z = z;
    car.speed = 14 + Math.random() * 15;
    car.color = palette[Math.floor(Math.random() * palette.length)];
    car.nearMissed = false;
    car.swerve = 0;
    car.spin = Math.random() * 6;
    this.tmpColor.set(car.color);
    this.carBody.setColorAt(slot, this.tmpColor);
    this.tmpColor.set(truck ? 0x1b242e : 0x0e1a24);
    this.carCabin.setColorAt(slot, this.tmpColor);
    if (this.carBody.instanceColor) this.carBody.instanceColor.needsUpdate = true;
    if (this.carCabin.instanceColor) this.carCabin.instanceColor.needsUpdate = true;
    this.updateCarInstances();
  }

  private updateTrafficMotion(dt: number) {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!c.active) continue;
      c.z -= c.speed * dt;
      c.spin += (c.speed * dt) / 0.33;
      if (c.swerve !== 0) {
        c.x = THREE.MathUtils.clamp(c.x + c.swerve * dt, -11, 11);
        c.swerve *= Math.exp(-1.6 * dt);
        if (Math.abs(c.swerve) < 0.05) c.swerve = 0;
      }
      if (c.z > this.playerZ + 26) {
        c.active = false;
        if (this.mode === "menu") {
          c.active = true;
          const lane = Math.floor(Math.random() * 4);
          c.lane = lane;
          c.x = LANES[lane];
          c.z = this.playerZ - 200 - Math.random() * 220;
          c.speed = 13 + Math.random() * 16;
          c.nearMissed = false;
          c.kind = Math.random() > 0.85 ? "truck" : "car";
        }
        // recycle far ahead while the run is live
        if (this.mode === "playing") {
          const lane = Math.floor(Math.random() * 4);
          const slotBusy = this.cars.some((o) => o !== c && o.active && o.lane === lane && Math.abs(o.z - (this.playerZ - 240)) < 30);
          if (!slotBusy) {
            c.active = true;
            c.lane = lane;
            c.x = LANES[lane] + (Math.random() - 0.5) * 0.7;
            c.z = this.playerZ - 130 - Math.random() * 150;
            c.speed = 14 + Math.random() * 16;
            c.nearMissed = false;
            c.swerve = 0;
            this.tmpColor.set([0xa8b4bd, 0x3b4a59, 0x8a2a32, 0x255059, 0xd3dade, 0x35456f, 0xd8a53c][Math.floor(Math.random() * 7)]);
            this.carBody.setColorAt(i, this.tmpColor);
            if (this.carBody.instanceColor) this.carBody.instanceColor.needsUpdate = true;
          }
        }
      }
    }
  }

  private updateCarInstances() {
    if (!this.carBody) return;
    let wheel = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      const hidden = !c.active;
      const s = c.kind === "truck" ? 1 : 0.98;
      this.dummy.position.set(c.x, hidden ? -999 : 0, c.z);
      this.dummy.rotation.set(0, Math.abs(c.swerve) > 0.02 ? c.swerve * 0.04 : 0, 0);
      this.dummy.scale.set(s, c.kind === "truck" ? 1.9 : 1, c.kind === "truck" ? 2 : 1);
      this.dummy.updateMatrix();
      this.carBody.setMatrixAt(i, this.dummy.matrix);
      this.carCabin.setMatrixAt(i, this.dummy.matrix);

      const wheelsX = [0.9, -0.9];
      const wheelsZ = [1.42, -1.42];
      for (const wx of wheelsX) {
        for (const wz of wheelsZ) {
          this.dummy.position.set(c.x + wx, hidden ? -999 : 0.34, c.z + wz * (c.kind === "truck" ? 1.5 : 1));
          this.dummy.rotation.set(c.spin, 0, 0);
          this.dummy.scale.set(1, 1, 1);
          this.dummy.updateMatrix();
          this.carWheels.setMatrixAt(wheel++, this.dummy.matrix);
        }
      }
      for (let l = 0; l < 2; l++) {
        const rear = l === 0;
        this.dummy.position.set(c.x + (rear ? 0 : 0), hidden ? -999 : rear ? 1.02 : 0.72, c.z + (rear ? 2.2 : -2.2) * (c.kind === "truck" ? 1.7 : 1));
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, c.kind === "truck" ? 1.6 : 1, 1);
        this.dummy.updateMatrix();
        this.carLights.setMatrixAt(i * 2 + l, this.dummy.matrix);
      }
      this.dummy.position.set(c.x, hidden ? -999 : 0.02, c.z + 2.2);
      this.dummy.rotation.set(-Math.PI / 2, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.carGlow.setMatrixAt(i, this.dummy.matrix);
    }
    for (const m of [this.carBody, this.carCabin, this.carWheels, this.carLights, this.carGlow]) {
      m.instanceMatrix.needsUpdate = true;
    }
  }

  private spawnParcels(dt: number) {
    this.packageTimer -= dt;
    const active = this.parcels.filter((p) => p.active).length;
    if (this.packageTimer <= 0 && active < 22) {
      this.packageTimer = 1.2 + Math.random() * 1.1;
      const lane = 1 + Math.floor(Math.random() * 3);
      const start = this.playerZ - 230 - Math.random() * 150;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        this.spawnParcel(LANES[lane] + (Math.random() - 0.5) * 1.2, start - i * 13);
      }
    }
  }

  private spawnParcel(x: number, z: number) {
    const p = this.parcels.find((v) => !v.active);
    if (!p) return;
    p.active = true;
    p.x = x;
    p.z = z;
    p.phase = Math.random() * Math.PI * 2;
    this.parcelCursor = (this.parcelCursor + 1) % this.parcels.length;
  }

  private updatePackageInstances() {
    if (!this.pkgMesh) return;
    for (let i = 0; i < this.parcels.length; i++) {
      const p = this.parcels[i];
      if (p.active) {
        const bobY = 1.02 + Math.sin(this.elapsed * 2.6 + p.phase) * 0.13;
        this.dummy.position.set(p.x, bobY, p.z);
        this.dummy.rotation.set(0.2, this.elapsed * 1.5 + p.phase, 0.14);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.pkgMesh.setMatrixAt(i, this.dummy.matrix);
        this.dummy.position.set(p.x, bobY - 0.34, p.z);
        this.dummy.rotation.set(0, this.elapsed * 0.9 + p.phase, 0);
        const rs = 1 + Math.sin(this.elapsed * 4 + p.phase) * 0.06;
        this.dummy.scale.set(rs, 1, rs);
        this.dummy.updateMatrix();
        this.pkgRing.setMatrixAt(i, this.dummy.matrix);
        this.parcelHaloPos[i * 3] = p.x;
        this.parcelHaloPos[i * 3 + 1] = bobY;
        this.parcelHaloPos[i * 3 + 2] = p.z;
      } else {
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.pkgMesh.setMatrixAt(i, this.dummy.matrix);
        this.pkgRing.setMatrixAt(i, this.dummy.matrix);
        this.parcelHaloPos[i * 3 + 1] = -999;
      }
    }
    this.pkgMesh.instanceMatrix.needsUpdate = true;
    this.pkgRing.instanceMatrix.needsUpdate = true;
    const attr = this.pkgHalo.geometry.attributes.position as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }

  private spawnBarriers(dt: number) {
    this.barrierTimer -= dt;
    if (this.barrierTimer > 0) return;
    this.barrierTimer = 9 + Math.random() * 8;
    const lane = Math.floor(Math.random() * 4);
    const z = this.playerZ - 190 - Math.random() * 160;
    const b = this.barriers.find((b2) => !b2.active);
    if (!b) return;
    b.active = true;
    b.x = LANES[lane];
    b.z = z;
  }

  private updateBarrierInstances() {
    if (!this.barrierBoard) return;
    let n = 0;
    for (const b of this.barriers) {
      if (!b.active) continue;
      this.dummy.position.set(b.x, 0, b.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.barrierBoard.setMatrixAt(n, this.dummy.matrix);
      this.dummy.position.set(b.x - 1.5, 0, b.z);
      this.dummy.updateMatrix();
      this.barrierLeg.setMatrixAt(n * 2, this.dummy.matrix);
      this.dummy.position.set(b.x + 1.5, 0, b.z);
      this.dummy.updateMatrix();
      this.barrierLeg.setMatrixAt(n * 2 + 1, this.dummy.matrix);
      this.dummy.position.set(b.x - 1.45, 1.5, b.z);
      this.dummy.updateMatrix();
      this.barrierLight.setMatrixAt(n, this.dummy.matrix);
      this.dummy.position.set(b.x + 1.45, 1.5, b.z);
      this.dummy.updateMatrix();
      this.barrierLight.setMatrixAt(n + 4, this.dummy.matrix);
      n++;
    }
    // hide unused
    for (let i = n; i < 4; i++) {
      this.dummy.position.set(0, -999, 0);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.barrierBoard.setMatrixAt(i, this.dummy.matrix);
      this.barrierLeg.setMatrixAt(i * 2, this.dummy.matrix);
      this.barrierLeg.setMatrixAt(i * 2 + 1, this.dummy.matrix);
      this.barrierLight.setMatrixAt(i, this.dummy.matrix);
      this.barrierLight.setMatrixAt(i + 4, this.dummy.matrix);
    }
    this.barrierBoard.count = 4;
    this.barrierLeg.count = 8;
    this.barrierLight.count = 8;
    this.barrierBoard.instanceMatrix.needsUpdate = true;
    this.barrierLeg.instanceMatrix.needsUpdate = true;
    this.barrierLight.instanceMatrix.needsUpdate = true;
  }

  private pushGate(z: number) {
    const g = this.gates[this.gateCursor % this.gates.length];
    this.gateCursor++;
    g.z = z;
    g.active = true;
    g.group.visible = true;
    g.group.position.set(0, 0, z);
  }

  private manageGate() {
    const active = this.gates.filter((g) => g.active);
    const ahead = active.filter((g) => g.z < this.playerZ - 20);
    if (ahead.length === 0) {
      this.pushGate(this.playerZ - 260 - Math.random() * 70);
    }
    for (const g of this.gates) {
      if (g.active && g.z > this.playerZ + 25) {
        g.active = false;
        g.group.visible = false;
      }
    }
  }

  private animateGates(dt: number) {
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      if (!g.active) continue;
      const pulse = 0.65 + Math.sin(this.elapsed * 3 + i) * 0.3;
      g.curtainMat.opacity = 0.55 + pulse * 0.35;
      g.strips.forEach((s) => {
        const m = s.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = 3.4 + pulse * 3;
      });
      if (g.curtainMat.map) g.curtainMat.map.offset.y = (g.curtainMat.map.offset.y - dt * 0.06) % 1;
    }
  }

  /* --------------------------- collisions --------------------------- */

  private checkCollisions(dt: number) {
    // parcels
    for (const p of this.parcels) {
      if (!p.active) continue;
      if (Math.abs(p.x - this.px) < 2.1 && Math.abs(p.z - this.playerZ) < 2.3) {
        p.active = false;
        this.parcelsCollected++;
        this.combo++;
        this.comboTimer = 6;
        const mult = this.multiplier;
        this.score += 180 * mult;
        this.timeLeft = Math.min(99, this.timeLeft + 2.4);
        this.boost = Math.min(100, this.boost + 9);
        this.audio.pickup(this.combo);
        this.sparks.burst(p.x, 1.15, p.z, 22, 0xffca7a, 7, 0.9, 0.7);
        this.smoke.burst(p.x, 1.0, p.z, 8, 0xfff1c9, 3, 1.2, 0.5);
        this.cb.onEvent?.({
          kind: "toast",
          label: `PARCEL SECURED +${180 * mult}`,
          sub: mult > 1 ? `CHAIN ×${mult}` : "ROUTE POINTS",
          tone: "amber",
        });
        this.shake = Math.min(1, this.shake + 0.14);
      }
    }

    // gates
    for (const g of this.gates) {
      if (!g.active) continue;
      if (Math.abs(g.z - this.playerZ) < 2.6) {
        g.active = false;
        g.group.visible = false;
        this.gatesPassed++;
        this.combo += 2;
        this.comboTimer = 7;
        const mult = this.multiplier;
        this.score += 420 * mult;
        this.timeLeft = Math.min(99, this.timeLeft + 8);
        this.boost = Math.min(100, this.boost + 26);
        if (this.integrity < 100) this.integrity = Math.min(100, this.integrity + 16);
        this.audio.gate();
        this.sparks.burst(this.px, 1.4, this.playerZ, 34, 0x5ff5d0, 9, 1.1, 0.9);
        this.sparks.burst(this.px, 1.4, this.playerZ, 18, 0xffffff, 5, 0.8, 0.7);
        this.cb.onEvent?.({ kind: "toast", label: `DROP CLEAR +${420 * mult}`, sub: "+8s · BIKE REPAIRED", tone: "mint" });
        this.cb.onEvent?.({ kind: "pulse", tone: "mint" });
        this.shake = Math.min(1, this.shake + 0.3);
      }
    }

    // traffic
    for (const c of this.cars) {
      if (!c.active) continue;
      const dz = c.z - this.playerZ;
      const dx = c.x - this.px;
      const long = c.kind === "truck" ? 5.4 : 3.1;
      const wide = c.kind === "truck" ? 1.5 : 1.35;
      if (Math.abs(dz) < long && Math.abs(dx) < wide) {
        if (this.invuln <= 0) this.crash(c);
      } else if (!c.nearMissed && dz > 0.6 && dz < 8 && Math.abs(dx) < 3.1 && Math.abs(dx) > wide && Math.abs(dx) < 3.1) {
        c.nearMissed = true;
        this.nearMisses++;
        this.boost = Math.min(100, this.boost + 13);
        this.score += 70 * this.multiplier;
        this.audio.nearMiss();
        this.cb.onEvent?.({ kind: "toast", label: "NEAR MISS +70", sub: "BOOST CHARGE", tone: "cyan" });
        this.shake = Math.min(1, this.shake + 0.12);
      }
    }

    // barriers
    for (const b of this.barriers) {
      if (!b.active) continue;
      if (Math.abs(b.z - this.playerZ) < 2.2 && Math.abs(b.x - this.px) < 2.5) {
        if (this.invuln <= 0) this.crash(null);
      }
      if (b.z > this.playerZ + 16) b.active = false;
    }

    // road edges scrape
    if (Math.abs(this.px) >= PLAY_X_LIMIT - 0.02 && this.scrapeCd <= 0) {
      this.sparks.burst(this.px, 0.4, this.playerZ - 0.4, 12, 0xffb066, 6, 0.7, 0.5);
      this.scrapeCd = 0.3;
      this.shake = Math.max(this.shake, 0.18);
    }
    void dt;
  }

  private crash(car: Car | null) {
    this.invuln = 1.5;
    this.integrity = Math.max(0, this.integrity - 34);
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 1.1;
    this.speed = Math.max(12, this.speed * 0.42);
    this.boosting = false;
    this.pvx += car ? Math.sign(this.px - car.x) * 5.5 : (Math.random() - 0.5) * 8;
    if (car) car.swerve = Math.sign(car.x - this.px || 1) * 4;
    this.audio.crash();
    this.sparks.burst(this.px, 0.9, this.playerZ - 0.7, 34, 0xffd08a, 11, 1.2, 0.7);
    this.sparks.burst(this.px, 0.7, this.playerZ - 0.7, 18, 0xff5a3c, 7, 1.4, 0.5);
    this.smoke.burst(this.px, 0.7, this.playerZ, 12, 0x4b5865, 4, 1.7, 1.1);
    this.cb.onEvent?.({ kind: "damage", amount: 34 });
    this.cb.onEvent?.({ kind: "toast", label: "IMPACT", sub: this.integrity > 0 ? `${this.integrity}% FRAME INTEGRITY` : "FRAME FAILURE", tone: "coral" });
    this.cb.onEvent?.({ kind: "pulse", tone: "coral" });
    if (this.integrity <= 0) this.endRun("wreck");
  }

  /* ----------------------------- camera ----------------------------- */

  private updateCamera(dt: number) {
    const menuLike = this.mode === "menu" || this.mode === "over";
    if (menuLike) {
      const t = this.elapsed;
      const radius = this.mode === "menu" ? 7.4 : 6.4;
      const ang = 0.55 + t * (this.mode === "menu" ? 0.16 : 0.28);
      const targetX = this.px + Math.sin(ang) * radius;
      const targetZ = this.playerZ + Math.cos(ang) * radius;
      const targetY = 2.5 + Math.sin(t * 0.5) * 0.35;
      this.camera.position.x += (targetX - this.camera.position.x) * Math.min(1, dt * 2.4);
      this.camera.position.y += (targetY - this.camera.position.y) * Math.min(1, dt * 2.4);
      this.camera.position.z += (targetZ - this.camera.position.z) * Math.min(1, dt * 2.4);
      this.lookTarget.set(this.px * 0.4, 1.4, this.playerZ - 11);
      this.camera.lookAt(this.lookTarget);
      this.camera.fov += (42 - this.camera.fov) * Math.min(1, dt * 2);
      this.camera.updateProjectionMatrix();
      return;
    }

    const hood = this.settings.camera === "hood";
    const speedNorm = Math.min(1, this.speed / 78);
    if (hood) {
      const desired = new THREE.Vector3(this.px, 1.88 + Math.sin(this.bob) * 0.012, this.playerZ - 0.12);
      this.camera.position.lerp(desired, Math.min(1, dt * 14));
      this.lookTarget.set(this.px + this.lean * 1.6, 1.55, this.playerZ - 34);
      this.camera.lookAt(this.lookTarget);
      this.camera.rotation.z += this.lean * 0.22;
      const fov = 70 + speedNorm * 10 + (this.boosting ? 5 : 0);
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4);
    } else {
      const back = 5.9 - speedNorm * 0.55;
      const desired = new THREE.Vector3(this.px * 0.8, 2.6 + speedNorm * 0.2, this.playerZ + back);
      this.camera.position.lerp(desired, Math.min(1, dt * 7));
      this.lookTarget.set(this.px * 0.9, 1.05, this.playerZ - 15);
      this.camera.lookAt(this.lookTarget);
      this.camera.rotation.z += this.lean * 0.12;
      const fov = 63 + speedNorm * 9 + (this.boosting ? 6 : 0);
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3);
    }
    // rain rumble + collision shake
    const shakeOn = this.settings.shake;
    const amt = shakeOn ? this.shake * 0.62 + Math.min(0.06, speedNorm * 0.045) + this.rainLevel * 0.015 : 0;
    if (amt > 0.0005) {
      const t = this.elapsed * 46;
      this.camera.position.x += (Math.sin(t * 1.7) + Math.sin(t * 2.9) * 0.5) * amt * 0.22;
      this.camera.position.y += (Math.sin(t * 2.3) + Math.cos(t * 3.7) * 0.4) * amt * 0.16;
      this.camera.rotation.z += Math.sin(t * 1.3) * amt * 0.05;
    }
    this.camera.updateProjectionMatrix();
  }

  private hud(): HudState {
    const ahead = this.gates.filter((g) => g.active && g.z < this.playerZ);
    const activeGate = ahead.sort((a, b) => b.z - a.z)[0] ?? this.gates.filter((g) => g.active).sort((a, b) => b.z - a.z)[0];
    const nextGate = activeGate ? Math.max(0, Math.round(this.playerZ - activeGate.z)) : 0;
    const total = Math.floor(this.clockMinutes);
    const hh = String(Math.floor(total / 60) % 24).padStart(2, "0");
    const mm = String(total % 60).padStart(2, "0");
    return {
      score: Math.round(this.score),
      distance: Math.max(0, Math.round(-this.playerZ)),
      speed: Math.round(this.speed * 3.6),
      topSpeed: Math.round(Math.min(this.topSpeed, 82) * 3.6),
      timeLeft: Math.max(0, this.timeLeft),
      integrity: this.integrity,
      boost: this.boost,
      parcels: this.parcelsCollected,
      gates: this.gatesPassed,
      combo: this.combo,
      multiplier: this.multiplier,
      nextGate,
      weather: this.weatherName,
      weatherIntensity: this.rainLevel,
      clock: `${hh}:${mm}`,
      nearMisses: this.nearMisses,
      boosting: this.boosting,
    };
  }

  private get multiplier() {
    return Math.min(5, 1 + Math.floor(this.combo / 4));
  }

  getDebug() {
    return {
      mode: this.mode,
      z: this.playerZ,
      x: this.px,
      speed: this.speed,
      score: this.score,
      integrity: this.integrity,
      timeLeft: this.timeLeft,
      gatesPassed: this.gatesPassed,
      parcels: this.parcelsCollected,
      activeGates: this.gates.filter((g) => g.active).map((g) => Math.round(g.z)),
      activeCars: this.cars.filter((c) => c.active).length,
      activeParcels: this.parcels.filter((p) => p.active).length,
      phase: this.mode,
      nearestParcels: this.parcels
        .filter((p) => p.active && p.z < this.playerZ && p.z > this.playerZ - 90)
        .sort((a, b) => b.z - a.z)
        .slice(0, 3)
        .map((p) => ({ x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10 })),
      nearestCars: this.cars
        .filter((c) => c.active && c.z < this.playerZ && c.z > this.playerZ - 90)
        .sort((a, b) => b.z - a.z)
        .slice(0, 3)
        .map((c) => ({ x: Math.round(c.x * 10) / 10, z: Math.round(c.z * 10) / 10 })),
    };
  }

  debugForce(seconds: number) {
    this.timeLeft = seconds;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.pausedRaf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.resize);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.timeouts.forEach((t) => window.clearTimeout(t));
    this.timeouts = [];
    this.audio.setEngineActive(false);
    this.city?.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.composer?.dispose();
    this.skyTex?.dispose();
    this.envMap?.dispose();
    this.pmrem?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
