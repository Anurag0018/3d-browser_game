import * as THREE from "three";
import {
  createFacadeSet,
  createGlowTexture,
  createRoadMaps,
  createSidewalkMap,
  createSignTexture,
  createStreakTexture,
  createCrosswalkTexture,
  createShopfrontTexture,
  NEON_WORDS,
} from "./textures";

const CHUNK_LEN = 60;
const CHUNKS = 13;
const SPAN = CHUNK_LEN * CHUNKS;
const ROAD_HALF = 13;
const SIDEWALK_W = 4.6;
const WORLD_LEN = 1500;

const dummy = new THREE.Object3D();

class Batch {
  mesh: THREE.InstancedMesh;
  n = 0;
  private color = new THREE.Color();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, max: number, scene: THREE.Object3D) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  begin() {
    this.n = 0;
    return this;
  }
  add(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    ry = 0,
    color?: THREE.ColorRepresentation,
    rx = 0,
    rz = 0
  ) {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(this.n, dummy.matrix);
    if (color !== undefined) {
      this.color.set(color);
      this.mesh.setColorAt(this.n, this.color);
    }
    this.n++;
    return this;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

interface Node {
  z: number;
  seed: number;
  side: number;
}

/** Fix box top/bottom UVs so instanced facades don't smear windows on roofs. */
function roofSafeBox(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < 12; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2.6);
  for (let i = 24; i < 36; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2.6);
  // top (12..17) and bottom (18..23) faces sample the dark parapet strip
  for (let i = 12; i < 24; i++) {
    uv.setXY(i, 0.5, 0.985);
  }
  uv.needsUpdate = true;
  g.translate(0, h / 2, 0);
  return g;
}

export class CityWorld {
  root = new THREE.Group();
  private scene: THREE.Scene;
  private chunks: Node[] = [];
  private road!: THREE.Mesh;
  private roadMat!: THREE.MeshStandardMaterial;
  private sidewalkMat!: THREE.MeshStandardMaterial;
  private sidewalkMeshes: THREE.Mesh[] = [];

  private buildings: Batch[] = [];
  private farSkyline!: Batch;
  private lampPole!: Batch;
  private lampArm!: Batch;
  private lampHead!: Batch;
  private lampHalo!: Batch;
  private reflections!: Batch;
  private puddles!: Batch;
  private trunks!: Batch;
  private foliage!: Batch;
  private storefront!: Batch;
  private awnings!: Batch;
  private mullions!: Batch;
  private pedestrians!: Batch;
  private umbrellas!: Batch;
  private parkedBody!: Batch;
  private parkedCabin!: Batch;
  private acUnits!: Batch;
  private signs: { mesh: THREE.Mesh; chunk: Node; offset: number }[] = [];
  private signMats: THREE.Material[] = [];
  private glowTex = createGlowTexture();
  private disposed = false;
  wetness = 0.95;
  lampPositions: { x: number; z: number }[] = [];
  private crosswalks: THREE.Mesh[] = [];
  private crosswalkTex: THREE.Texture;

  constructor(scene: THREE.Scene, quality: "low" | "medium" | "high") {
    this.scene = scene;
    scene.add(this.root);
    this.buildLights();
    this.crosswalkTex = createCrosswalkTexture();

    const { map, roughnessMap } = createRoadMaps();
    map.repeat.set(1, WORLD_LEN / 40);
    roughnessMap.repeat.set(1, WORLD_LEN / 40);
    this.roadMat = new THREE.MeshStandardMaterial({
      map,
      roughnessMap,
      color: 0xd7dde4,
      roughness: 0.62,
      metalness: 0.34,
      envMapIntensity: 1.15,
    });
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2 + 6, WORLD_LEN, 1, 1), this.roadMat);
    this.road.rotation.x = -Math.PI / 2;
    this.road.receiveShadow = true;
    this.root.add(this.road);

    // far ground
    const farGround = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 22000),
      new THREE.MeshStandardMaterial({ color: 0x090d13, roughness: 0.95, metalness: 0.05 })
    );
    farGround.rotation.x = -Math.PI / 2;
    farGround.position.y = -0.12;
    this.root.add(farGround);

    const swMap = createSidewalkMap();
    swMap.repeat.set(1, WORLD_LEN / 16);
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      map: swMap,
      roughness: 0.52,
      metalness: 0.18,
      envMapIntensity: 0.8,
      color: 0xc9d2da,
    });
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(SIDEWALK_W, 0.26, WORLD_LEN), this.sidewalkMat);
      m.position.set(side * (ROAD_HALF + SIDEWALK_W / 2), 0.13, 0);
      m.receiveShadow = true;
      this.sidewalkMeshes.push(m);
      this.root.add(m);
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.3, WORLD_LEN),
        new THREE.MeshStandardMaterial({ color: 0x8f9aa3, roughness: 0.6, metalness: 0.2 })
      );
      curb.position.set(side * (ROAD_HALF + 0.15), 0.15, 0);
      this.root.add(curb);
    }

    // facade materials
    const facades = createFacadeSet();
    const facadeMats = facades.map(
      (f, i) =>
        new THREE.MeshStandardMaterial({
          map: f.map,
          emissiveMap: f.emissiveMap,
          emissive: new THREE.Color(i === 2 ? 0xffc48a : 0x9edcff),
          emissiveIntensity: i === 2 ? 0.95 : 0.82,
          roughness: i === 1 || i === 3 ? 0.42 : 0.78,
          metalness: i === 1 || i === 3 ? 0.5 : 0.15,
          envMapIntensity: 0.75,
        })
    );
    for (let i = 0; i < 4; i++) {
      this.buildings.push(new Batch(roofSafeBox(1, 1, 1), facadeMats[i], 90, this.root));
    }

    const facadeCount = 200;
    const farTex = facades[1];
    const farMat = new THREE.MeshStandardMaterial({
      color: 0x8a97a6,
      map: farTex.map,
      emissiveMap: farTex.emissiveMap,
      emissive: 0x9fd4ff,
      emissiveIntensity: 0.7,
      roughness: 0.85,
      metalness: 0.2,
    });
    this.farSkyline = new Batch(new THREE.BoxGeometry(1, 1, 1), farMat, facadeCount, this.root);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b333c, roughness: 0.42, metalness: 0.85 });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffcf94,
      emissiveIntensity: 2.6,
      roughness: 0.3,
      metalness: 0.1,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffce9a,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: this.glowTex,
      side: THREE.DoubleSide,
    });
    this.lampPole = new Batch(new THREE.CylinderGeometry(0.09, 0.13, 1, 6), poleMat, 90, this.root);
    this.lampArm = new Batch(new THREE.BoxGeometry(1, 0.1, 0.14), poleMat, 90, this.root);
    this.lampHead = new Batch(new THREE.BoxGeometry(1.5, 0.16, 0.42), headMat, 120, this.root);
    this.lampHalo = new Batch(new THREE.PlaneGeometry(1, 1), haloMat, 120, this.root);

    const reflectionMat = new THREE.MeshBasicMaterial({
      map: createStreakTexture(),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.reflections = new Batch(new THREE.PlaneGeometry(1, 1), reflectionMat, 260, this.root);

    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x0b1219,
      roughness: 0.06,
      metalness: 0.95,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.puddles = new Batch(new THREE.CircleGeometry(1, 14), puddleMat, 130, this.root);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2f28, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x1b3227,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
    });
    this.trunks = new Batch(new THREE.CylinderGeometry(0.13, 0.2, 1, 6), trunkMat, 60, this.root);
    this.foliage = new Batch(new THREE.IcosahedronGeometry(1, 1), leafMat, 120, this.root);

    const storeMat = new THREE.MeshBasicMaterial({
      map: createShopfrontTexture(),
      color: 0xffffff,
      toneMapped: true,
    });
    this.storefront = new Batch(new THREE.PlaneGeometry(1, 1), storeMat, 140, this.root);

    const awnMat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.2, color: 0xffffff });
    this.awnings = new Batch(new THREE.BoxGeometry(1, 1, 1), awnMat, 140, this.root);
    this.mullions = new Batch(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x0d1319, roughness: 0.45, metalness: 0.7 }),
      900,
      this.root
    );

    const pedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.05 });
    this.pedestrians = new Batch(new THREE.CapsuleGeometry(0.22, 0.9, 3, 6), pedMat, 90, this.root);
    const umbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
    this.umbrellas = new Batch(new THREE.ConeGeometry(0.75, 0.28, 9, 1, true), umbMat, 90, this.root);

    const carMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.7, envMapIntensity: 1.2 });
    this.parkedBody = new Batch(new THREE.BoxGeometry(1, 1, 1), carMat, 90, this.root);
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x0b131b, roughness: 0.12, metalness: 0.9, envMapIntensity: 1.4 });
    this.parkedCabin = new Batch(new THREE.BoxGeometry(1, 1, 1), cabMat, 90, this.root);

    this.acUnits = new Batch(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x39424b, roughness: 0.8, metalness: 0.35 }),
      280,
      this.root
    );

    this.initChunks();
    this.buildSigns();
    this.rebuild();
    this.setQuality(quality);
  }

  private buildLights() {
    const hemi = new THREE.HemisphereLight(0x6d8fb5, 0x0a0f16, 0.6);
    this.root.add(hemi);
  }

  private buildSigns() {
    for (let i = 0; i < 18; i++) {
      const word = NEON_WORDS[i % NEON_WORDS.length];
      const texture = createSignTexture(word);
      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        toneMapped: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
      });
      this.signMats.push(mat);
    }
    for (let i = 0; i < 18; i++) {
      const mat = this.signMats[i];
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 3.75), mat);
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.signs.push({ mesh, chunk: this.chunks[0], offset: i });
    }
  }

  private initChunks() {
    for (let i = 0; i < CHUNKS; i++) {
      this.chunks.push({ z: -i * CHUNK_LEN, seed: Math.floor(Math.random() * 1e6), side: i % 2 });
    }
  }

  setQuality(q: "low" | "medium" | "high") {
    const shadow = q === "high";
    for (const b of this.buildings) {
      b.mesh.castShadow = shadow;
      b.mesh.receiveShadow = true;
    }
    this.lampPole.mesh.castShadow = false;
    this.lampHalo.mesh.visible = q !== "low";
    this.puddles.mesh.visible = q !== "low";
  }

  setWetness(w: number) {
    this.wetness = w;
    this.roadMat.roughness = 0.9 - w * 0.52;
    this.roadMat.metalness = 0.2 + w * 0.35;
    this.roadMat.envMapIntensity = 0.6 + w * 1.1;
    (this.roadMat as THREE.MeshStandardMaterial).needsUpdate = true;
    const refl = this.reflections.mesh.material as THREE.MeshBasicMaterial;
    refl.opacity = 0.12 + w * 0.42;
    const p = this.puddles.mesh.material as THREE.MeshStandardMaterial;
    p.opacity = w * 0.9;
    this.puddles.mesh.visible = w > 0.35;
  }

  private chunkProps(chunk: Node, index: number) {
    const rand = mulberry(chunk.seed + index * 131);
    const inChunk = chunk.z;
    for (const side of [-1, 1]) {
      // street level storefronts (back of sidewalk)
      let z = inChunk - rand() * 8;
      while (z > inChunk - CHUNK_LEN) {
        const w = 5 + rand() * 8;
        const color = palettes[(Math.floor(rand() * palettes.length)) % palettes.length];
        const isLit = rand() > 0.25;
        this.storefront.add(
          side * (ROAD_HALF + SIDEWALK_W + 0.9),
          1.65,
          z - w / 2,
          w * 0.92,
          2.9,
          1,
          side < 0 ? Math.PI / 2 : -Math.PI / 2,
          isLit ? color : 0x1a222b
        );
        if (rand() > 0.45) {
          this.awnings.add(
            side * (ROAD_HALF + SIDEWALK_W - 0.4),
            3.15,
            z - w / 2,
            w * 0.8,
            0.18,
            2.4,
            0,
            awningColors[Math.floor(rand() * awningColors.length)]
          );
        }
        z -= w + 1.5 + rand() * 4;
      }

      // buildings
      let bz = inChunk - rand() * 6;
      let idx = 0;
      while (bz > inChunk - CHUNK_LEN - 8 && idx < 4) {
        const w = 7 + rand() * 13;
        const d = w * (0.7 + rand() * 0.7);
        const h = 11 + Math.pow(rand(), 1.6) * (rand() > 0.85 ? 58 : 34);
        const ox = ROAD_HALF + SIDEWALK_W + 4 + rand() * 24 + d / 2;
        const variant = Math.floor(rand() * 4);
        this.buildings[variant].add(side * ox, 0.2, bz - d / 2, w, h, d, 0);
        // rooftop clutter
        if (rand() > 0.45) {
          this.acUnits.add(side * (ox + (rand() - 0.5) * w * 0.4), h + 0.9, bz - d / 2, 1.5 + rand() * 2, 1.4, 1.6, rand() * Math.PI);
        }
        if (rand() > 0.5) {
          this.acUnits.add(side * (ox + (rand() - 0.5) * w * 0.4), h + 2.4, bz - d / 2, 0.2, 3.2, 0.2);
        }
        bz -= w + 2 + rand() * 6;
        idx++;
      }
    }

    // lamps
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const z = inChunk - i * 30 - 8 - rand() * 8;
        const x = side * (ROAD_HALF + 1.1);
        const h = 7.4;
        this.lampPole.add(x, h / 2, z, 1, h, 1);
        this.lampArm.add(x - side * 1.3, h - 0.12, z, 2.6, 1, 1);
        this.lampHead.add(x - side * 2.3, h - 0.25, z, 1, 1, 1, 0, 0xfff2cf);
        this.lampHalo.add(x - side * 2.3, h - 0.3, z, 4.4, 4.4, 1);
        this.lampPositions.push({ x: x - side * 2.3, z });
        this.reflections.add(x - side * 2.4, 0.035, z + 3, 2.2, 13, 1, 0, 0xffc88b, -Math.PI / 2);
        this.puddles.add(
          side * (rand() * 10 + 1),
          0.02,
          z + (rand() - 0.5) * 24,
          1.2 + rand() * 3.2,
          0.7 + rand() * 2.2,
          1,
          rand() * Math.PI,
          undefined,
          -Math.PI / 2
        );
      }
    }

    // crosswalk at selected blocks
    if (index % 2 === 0) {
      const cw = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_HALF * 2 - 1, 3.6),
        new THREE.MeshBasicMaterial({ color: 0xcfd8d4, transparent: true, opacity: 0.4, depthWrite: false })
      );
      cw.rotation.x = -Math.PI / 2;
      cw.position.set(0, 0.025, inChunk - CHUNK_LEN + 7);
      (cw.material as THREE.MeshBasicMaterial).map = this.crosswalkTex;
      this.root.add(cw);
      this.crosswalks.push(cw);
    }

    // neon spill reflections on the wet asphalt
    for (let i = 0; i < 3; i++) {
      const side = rand() > 0.5 ? 1 : -1;
      this.reflections.add(
        side * (5 + rand() * 7),
        0.032,
        inChunk - rand() * CHUNK_LEN,
        1.2 + rand() * 1.8,
        6 + rand() * 9,
        1,
        0,
        palettes[Math.floor(rand() * palettes.length)],
        -Math.PI / 2
      );
    }

    // trees + pedestrians
    for (const side of [-1, 1]) {
      const z = inChunk - 14 - rand() * 26;
      const x = side * (ROAD_HALF + SIDEWALK_W - 1.1);
      this.trunks.add(x, 1.55, z, 1, 3.1, 1);
      this.foliage.add(x, 4.1, z, 2.1, 1.7, 2.1, rand() * 3);
      this.foliage.add(x + 0.4, 5.0, z - 0.3, 1.5, 1.3, 1.5, rand() * 3);
      for (let i = 0; i < 2; i++) {
        const px = side * (ROAD_HALF + 1.4 + rand() * 2.2);
        const pz = inChunk - 6 - rand() * 46;
        const coat = rand();
        this.pedestrians.add(px, 0.96, pz, 1, 0.92 + rand() * 0.16, 1, rand() * 6, coat > 0.6 ? 0x2d3b49 : coat > 0.3 ? 0x231f28 : 0x35404a);
        if (rand() > 0.35) {
          this.umbrellas.add(px, 1.78, pz, 1, 1, 1, rand() * 3, rand() > 0.5 ? 0x141b24 : 0x28333d);
        }
        // parked cars
        if (rand() > 0.55) {
          this.parkedBody.add(side * (ROAD_HALF + 2.0), 0.76, pz - 3, 2.0, 1.0, 4.2, 0, rand() > 0.5 ? 0x1e2a35 : 0x2b2426);
          this.parkedCabin.add(side * (ROAD_HALF + 2.0), 1.44, pz - 3.1, 1.75, 0.66, 2.1, 0);
        }
      }
    }
  }

  private placeSigns() {
    for (const s of this.signs) {
      const chunk = this.chunks[s.offset % this.chunks.length];
      s.chunk = chunk;
      const rand = mulberry(chunk.seed + s.offset * 77);
      const side = s.offset % 2 === 0 ? -1 : 1;
      s.mesh.position.set(
        side * (ROAD_HALF + SIDEWALK_W + 1.5),
        5 + rand() * 11,
        chunk.z - 10 - (s.offset % 5) * 10
      );
      s.mesh.rotation.y = side * -Math.PI * 0.5;
    }
  }

  update(playerZ: number, elapsed: number) {
    if (this.disposed) return;
    this.road.position.z = playerZ;
    const rm = this.roadMat.map;
    if (rm) rm.offset.y = -playerZ / 40;
    this.roadMat.roughnessMap!.offset.y = -playerZ / 40;
    for (const m of this.sidewalkMeshes) m.position.z = playerZ;
    const swMap = this.sidewalkMat.map;
    if (swMap) swMap.offset.y = -playerZ / 16;

    let recycled = false;
    for (const c of this.chunks) {
      if (c.z - playerZ > CHUNK_LEN * 1.4) {
        c.z -= SPAN;
        c.seed = (c.seed * 16807 + 11) % 2147483647;
        recycled = true;
      }
    }
    if (recycled) this.rebuild();
    // subtle sign flicker
    for (let i = 0; i < this.signs.length; i++) {
      const mat = this.signs[i].mesh.material as THREE.MeshBasicMaterial;
      const flick = 0.86 + Math.sin(elapsed * 7 + i * 2.3) * 0.06 + (Math.sin(elapsed * 41 + i) > 0.985 ? -0.4 : 0);
      mat.opacity = Math.max(0.35, flick);
    }
  }

  private rebuild() {
    for (const c of this.crosswalks) {
      this.root.remove(c);
      c.geometry.dispose();
      (c.material as THREE.Material).dispose();
    }
    this.crosswalks.length = 0;
    for (const b of this.buildings) b.begin();
    this.farSkyline.begin();
    this.lampPole.begin();
    this.lampArm.begin();
    this.lampHead.begin();
    this.lampHalo.begin();
    this.reflections.begin();
    this.puddles.begin();
    this.trunks.begin();
    this.foliage.begin();
    this.storefront.begin();
    this.awnings.begin();
    this.mullions.begin();
    this.pedestrians.begin();
    this.umbrellas.begin();
    this.parkedBody.begin();
    this.parkedCabin.begin();
    this.acUnits.begin();
    this.lampPositions.length = 0;
    this.chunks.forEach((c, i) => this.chunkProps(c, i));
    // distant skyline is quasi-static but follows recycled span
    for (let i = 0; i < 130; i++) {
      const rand = mulberry(i * 977 + 5);
      const side = i % 2 === 0 ? -1 : 1;
      const z = -((i * 37) % SPAN);
      const h = 30 + rand() * 120;
      this.farSkyline.add(side * (82 + rand() * 120), h / 2, z, 16 + rand() * 26, h, 16 + rand() * 20);
    }
    for (const b of this.buildings) b.end();
    this.farSkyline.end();
    this.lampPole.end();
    this.lampArm.end();
    this.lampHead.end();
    this.lampHalo.end();
    this.reflections.end();
    this.puddles.end();
    this.trunks.end();
    this.foliage.end();
    this.storefront.end();
    this.awnings.end();
    this.mullions.end();
    this.pedestrians.end();
    this.umbrellas.end();
    this.parkedBody.end();
    this.parkedCabin.end();
    this.acUnits.end();
    this.placeSigns();
  }

  nearestLamps(z: number, count = 3) {
    return this.lampPositions
      .slice()
      .sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z))
      .slice(0, count);
  }

  setNightIntensity(v: number) {
    this.farSkyline.mesh.material = this.farSkyline.mesh.material;
    const mat = this.farSkyline.mesh.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = v;
  }

  dispose() {
    this.disposed = true;
    this.scene.remove(this.root);
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else if (m) m.dispose();
    });
    this.glowTex.dispose();
    this.signMats.forEach((m) => m.dispose());
  }
}

const palettes = [0xffc478, 0x86e8ff, 0xff8fae, 0xc6ff9a, 0xffe9b8, 0x8bb8ff, 0xffd0f0];
const awningColors = [0x8f2f38, 0x1f4a4a, 0x2a3a5e, 0x5a3a22, 0x3a2a46];

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CITY_CONST = { ROAD_HALF, CHUNK_LEN, CHUNKS, SPAN, SIDEWALK_W };
