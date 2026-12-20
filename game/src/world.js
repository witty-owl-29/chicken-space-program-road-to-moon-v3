// Misty Hills first, then Floating Garden, storm wall and the long climb to
// the Moon: one continuous course flown toward -Z.
import * as THREE from "three";
import { PALETTE } from "./aircraft.js";

export const COURSE = { length: 3400, moonDistance: 3000, startY: 30 };

let seed = 20261220;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
function pick(a, b) { return a + rnd() * (b - a); }

function mat(color, rough = 0.8, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, ...extra });
}

// Rolling green hills with a calm valley down the flight corridor.
export function groundHeight(x, z) {
  const side = Math.min(1, Math.abs(x) / 130);
  const hills = Math.sin(z * 0.011 + x * 0.02) * 7 + Math.cos(z * 0.005 - x * 0.013) * 9;
  const ridge = Math.pow(side, 1.6) * 46;
  const far = Math.max(0, (-z - 2100) / 900) * 26;
  return -4 + hills * (0.35 + side) + ridge + far;
}

function buildTerrain(scene) {
  const geo = new THREE.PlaneGeometry(560, 3900, 72, 220);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const low = new THREE.Color(0x6fbf5e);
  const high = new THREE.Color(0xa8dd7e);
  const rock = new THREE.Color(0x8d9a8b);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 1650;
    const y = groundHeight(x, z);
    pos.setZ(i, z);
    pos.setY(i, y);
    const t = THREE.MathUtils.clamp((y + 6) / 55, 0, 1);
    c.copy(low).lerp(high, Math.min(1, t * 1.6));
    if (y > 34) c.lerp(rock, Math.min(0.75, (y - 34) / 40));
    const speckle = 0.94 + rnd() * 0.12;
    colors[i * 3] = c.r * speckle;
    colors[i * 3 + 1] = c.g * speckle;
    colors[i * 3 + 2] = c.b * speckle;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);
  // Turquoise river winding down the valley.
  const riverPts = [];
  for (let z = 120; z >= -3300; z -= 90) riverPts.push(new THREE.Vector3(Math.sin(z * 0.004) * 34, 0, z));
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 180, 7.5, 8, false);
  const rp = riverGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const z = rp.getZ(i);
    rp.setY(i, groundHeight(rp.getX(i), z) + 1.1 + Math.max(0, rp.getY(i)) * 0.12);
  }
  riverGeo.computeVertexNormals();
  const river = new THREE.Mesh(riverGeo, mat(PALETTE.turquoise, 0.25, { emissive: 0x0d5f63, emissiveIntensity: 0.35 }));
  scene.add(river);
}

function makeTree(scale, tone) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.4, 7), mat(0x7a5233, 0.9));
  trunk.position.y = 1.2;
  tree.add(trunk);
  const greens = [0x4e9e4f, 0x65b95c, 0x83cc6d, 0x3f8f57];
  for (let i = 0; i < 4; i++) {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(1.55 - i * 0.24, 12, 9), mat(greens[(tone + i) % 4], 0.9));
    blob.position.set(pick(-0.7, 0.7), 2.9 + i * 0.85, pick(-0.7, 0.7));
    blob.scale.y = 0.82;
    blob.castShadow = true;
    tree.add(blob);
  }
  tree.scale.setScalar(scale);
  return tree;
}

function makePine(scale) {
  const pine = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.4, 2.0, 7), mat(0x6b4429, 0.9));
  trunk.position.y = 1;
  pine.add(trunk);
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9 - i * 0.5, 2.6, 10), mat([0x2f7d4f, 0x3a9459, 0x4cab68][i], 0.9));
    cone.position.y = 2.6 + i * 1.5;
    cone.castShadow = true;
    pine.add(cone);
  }
  pine.scale.setScalar(scale);
  return pine;
}

function scatterNature(scene) {
  const dummy = new THREE.Object3D();
  const treeSpots = [];
  const pineSpots = [];
  for (let i = 0; i < 340; i++) {
    const z = pick(90, -3350);
    const side = rnd() < 0.5 ? -1 : 1;
    const x = side * pick(26, 235);
    (rnd() < 0.55 ? treeSpots : pineSpots).push([x, groundHeight(x, z) - 0.3, z, pick(1.1, 2.4)]);
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.48, 2.4, 7), mat(0x7a5233, 0.9), treeSpots.length + pineSpots.length);
  let ti = 0;
  for (const [x, y, z, sc] of [...treeSpots, ...pineSpots]) {
    dummy.position.set(x, y + 1.2 * sc, z);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti++, dummy.matrix);
  }
  scene.add(trunks);
  const greens = [0x4e9e4f, 0x65b95c, 0x83cc6d, 0x3f8f57];
  const blobs = new THREE.InstancedMesh(new THREE.SphereGeometry(1.55, 10, 8), mat(0xffffff, 0.9), treeSpots.length * 3);
  let bi = 0;
  treeSpots.forEach(([x, y, z, sc], n) => {
    for (let i = 0; i < 3; i++) {
      dummy.position.set(x + Math.sin(n * 7 + i * 2.4) * 0.7 * sc, y + (2.9 + i * 0.95) * sc, z + Math.cos(n * 5 + i) * 0.7 * sc);
      dummy.scale.set(sc * (1 - i * 0.18), sc * 0.82 * (1 - i * 0.18), sc * (1 - i * 0.18));
      dummy.rotation.set(0, n + i, 0);
      dummy.updateMatrix();
      blobs.setMatrixAt(bi, dummy.matrix);
      blobs.setColorAt(bi, new THREE.Color(greens[(n + i) % 4]));
      bi++;
    }
  });
  scene.add(blobs);
  const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 2.6, 9), mat(0xffffff, 0.9), pineSpots.length * 3);
  let ci = 0;
  pineSpots.forEach(([x, y, z, sc], n) => {
    for (let i = 0; i < 3; i++) {
      dummy.position.set(x, y + (2.6 + i * 1.5) * sc, z);
      dummy.scale.set(sc * (1 - i * 0.26), sc, sc * (1 - i * 0.26));
      dummy.rotation.set(0, n, 0);
      dummy.updateMatrix();
      cones.setMatrixAt(ci, dummy.matrix);
      cones.setColorAt(ci, new THREE.Color([0x2f7d4f, 0x3a9459, 0x4cab68][i]));
      ci++;
    }
  });
  scene.add(cones);
  const bushes = new THREE.InstancedMesh(new THREE.SphereGeometry(1.2, 9, 7), mat(0xffffff, 0.95), 130);
  for (let i = 0; i < 130; i++) {
    const z = pick(60, -3200);
    let x = pick(-120, 120);
    if (Math.abs(x) < 18) x += 30;
    dummy.position.set(x, groundHeight(x, z) + 0.5, z);
    dummy.scale.set(pick(0.7, 1.5), 0.65, pick(0.7, 1.5));
    dummy.rotation.set(0, i, 0);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    bushes.setColorAt(i, new THREE.Color([0x5cb85f, 0x77c96a, 0x9ad97c][i % 3]));
  }
  scene.add(bushes);
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 7, 6), mat(0xffffff, 0.6), 90);
  for (let i = 0; i < 90; i++) {
    const z = pick(40, -3000);
    const x = pick(-90, 90);
    dummy.position.set(x, groundHeight(x, z) + 0.8, z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, new THREE.Color([0xff8fab, 0xffc857, 0xffffff, 0x8962e8][i % 4]));
  }
  scene.add(flowers);
}

// Flat, layered, unified cloud banks: wide soft strata, never egg balls.
function cloudBank(width, tint, opacity) {
  const bank = new THREE.Group();
  const layers = 2;
  for (let l = 0; l < layers; l++) {
    const w = width * (1 - l * 0.13);
    const geo = new THREE.PlaneGeometry(w, width * 0.16, 24, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const edge = 1 - Math.pow(Math.abs(x) / (w / 2), 3);
      pos.setY(i, pos.getY(i) * edge + Math.sin(x * 0.05 + l * 2.1) * width * 0.018);
    }
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: tint, transparent: true, opacity: opacity * (0.55 + l * 0.16),
      depthWrite: false, side: THREE.DoubleSide,
    }));
    m.position.y = l * width * 0.035;
    m.rotation.x = -0.32;
    bank.add(m);
  }
  return bank;
}

function buildSky(scene) {
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const bank = cloudBank(pick(150, 330), i % 3 ? 0xffffff : 0xeaf6ff, 0.82);
    bank.position.set(pick(-330, 330), pick(95, 175), pick(80, -3300));
    scene.add(bank);
    clouds.push(bank);
  }
  // Sea of clouds far below the later course.
  for (let i = 0; i < 10; i++) {
    const bank = cloudBank(pick(260, 460), 0xf4fbff, 0.9);
    bank.position.set(pick(-260, 260), pick(-26, -8), -1500 - i * 135);
    scene.add(bank);
    clouds.push(bank);
  }
  // Storm wall on the right of the mid course.
  const storm = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const bank = cloudBank(pick(190, 320), 0x4a5f74, 0.95);
    bank.position.set(150 + pick(-40, 90), 78 + i * 9, -1250 - i * 95);
    storm.add(bank);
  }
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0 });
  const boltPts = [];
  let bx = 185, by = 118;
  for (let i = 0; i < 7; i++) { boltPts.push(new THREE.Vector3(bx, by, -1560)); bx += pick(-9, 9); by -= 15; }
  const bolt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(boltPts), 24, 0.55, 5), boltMat);
  storm.add(bolt);
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    rainPos[i * 3] = pick(70, 300);
    rainPos[i * 3 + 1] = pick(0, 110);
    rainPos[i * 3 + 2] = pick(-2050, -1150);
  }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xbfe3ff, size: 1.15, transparent: true, opacity: 0.55 }));
  storm.add(rain);
  scene.add(storm);
  return { clouds, boltMat, rain };
}

function buildFarm(scene) {
  const farm = new THREE.Group();
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(46, 62, 26, 9), mat(0x7fae63, 0.95));
  plateau.position.set(0, 8, 46);
  plateau.receiveShadow = true;
  farm.add(plateau);
  const barn = new THREE.Group();
  const barnBody = new THREE.Mesh(new THREE.BoxGeometry(13, 9, 16), mat(0xc94f42, 0.8));
  barnBody.position.y = 4.5;
  barnBody.castShadow = true;
  barn.add(barnBody);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(11.5, 6, 4), mat(0x7a4a32, 0.85));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(0.78, 1, 1.05);
  roof.position.y = 12;
  barn.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(5, 6.4, 0.3), mat(0xfff4dc, 0.8));
  door.position.set(0, 3.2, -8.1);
  barn.add(door);
  barn.position.set(-24, 21, 58);
  barn.rotation.y = 0.35;
  farm.add(barn);
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 17, 14), mat(0xd8dee2, 0.5));
  silo.position.set(-36, 29.5, 66);
  silo.castShadow = true;
  farm.add(silo);
  const siloTop = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(PALETTE.red, 0.6));
  siloTop.position.set(-36, 38, 66);
  farm.add(siloTop);
  const mill = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 17, 8), mat(0xb9c4c9, 0.6));
  tower.position.y = 8.5;
  mill.add(tower);
  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.6, 0.16), mat(PALETTE.cream, 0.6));
    blade.position.y = 3.6;
    const holder = new THREE.Group();
    holder.rotation.z = i * Math.PI / 2;
    holder.add(blade);
    blades.add(holder);
  }
  blades.position.set(0, 16.5, -1.4);
  mill.add(blades);
  mill.position.set(36, 21, 74);
  farm.add(mill);
  for (let i = 0; i < 9; i++) {
    const hay = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.4, 12), mat(0xe8c96a, 0.95));
    hay.rotation.z = Math.PI / 2;
    hay.position.set(pick(-30, 32), 22.4, pick(28, 74));
    farm.add(hay);
  }
  for (let i = 0; i < 12; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.32), mat(0x8a623f, 0.9));
    post.position.set(-34 + i * 6.2, 22.1, 24);
    farm.add(post);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(72, 0.3, 0.3), mat(0xa87c50, 0.9));
  rail.position.set(0, 22.7, 24);
  farm.add(rail);
  scene.add(farm);
  return { blades };
}

// The giant slingshot on the cliff edge: two forked posts and a pouch.
function buildSlingshot(scene) {
  const group = new THREE.Group();
  const wood = mat(0x8a5a34, 0.85);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 17, 10), wood);
    post.position.set(side * 6.4, 8.5, 0);
    post.rotation.z = side * -0.13;
    post.castShadow = true;
    group.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), mat(PALETTE.red, 0.55));
    knob.position.set(side * 7.5, 17.1, 0);
    group.add(knob);
  }
  const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 13.5, 8), wood);
  cross.rotation.z = Math.PI / 2;
  cross.position.y = 3.2;
  group.add(cross);
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.7, 4.6), mat(PALETTE.leather, 0.8));
  pouch.position.set(0, 13.4, 2.5);
  pouch.castShadow = true;
  group.add(pouch);
  const bandMat = mat(0x5b3a52, 0.7);
  const bands = [];
  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 8), bandMat);
    group.add(band);
    bands.push({ band, side });
  }
  group.position.set(0, COURSE.startY - 14.5, 14);
  scene.add(group);
  return { group, pouch, bands };
}

function buildIslands(scene) {
  const islands = [];
  const spots = [[-95, 62, -1750], [105, 78, -2050], [-80, 95, -2400], [90, 115, -2750], [-55, 140, -3050]];
  for (const [x, y, z] of spots) {
    const island = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(26, 19, 7, 9), mat(0x86cf6d, 0.95));
    top.castShadow = true;
    island.add(top);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(18, 34, 9), mat(0x9a8a76, 0.95));
    rock.rotation.x = Math.PI;
    rock.position.y = -20;
    island.add(rock);
    for (let i = 0; i < 5; i++) {
      const tree = makeTree(pick(0.9, 1.5), i);
      tree.position.set(pick(-17, 17), 3.4, pick(-17, 17));
      island.add(tree);
    }
    const fall = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 42),
      new THREE.MeshBasicMaterial({ color: 0x9feaff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    );
    fall.position.set(10, -20, 14);
    island.add(fall);
    island.position.set(x, y, z);
    scene.add(island);
    islands.push(island);
  }
  return islands;
}

function buildBalloons(scene) {
  const balloons = [];
  const stripes = [[0xe94b45, 0xfff4dc], [0x40d9cf, 0xffc857], [0x8962e8, 0xfff4dc], [0xff9556, 0x58b9f3]];
  for (let i = 0; i < 12; i++) {
    const balloon = new THREE.Group();
    const [a, b] = stripes[i % 4];
    const envelope = new THREE.Mesh(new THREE.SphereGeometry(6.4, 20, 15), mat(a, 0.55));
    envelope.scale.y = 1.18;
    envelope.castShadow = true;
    balloon.add(envelope);
    for (let s = 0; s < 4; s++) {
      const stripe = new THREE.Mesh(new THREE.SphereGeometry(6.46, 8, 15, s * Math.PI / 2, 0.55), mat(b, 0.55));
      stripe.scale.y = 1.18;
      balloon.add(stripe);
    }
    const basket = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 3.2), mat(0x8a5a34, 0.9));
    basket.position.y = -10.4;
    balloon.add(basket);
    const x = (i % 2 ? 1 : -1) * pick(34, 95);
    const y = pick(52, 118);
    const z = -260 - i * 255;
    balloon.position.set(x, y, z);
    scene.add(balloon);
    balloons.push({ group: balloon, x, y, z, phase: rnd() * 9 });
  }
  return balloons;
}

// Gold rings, coin trails, sky-surf currents and golden eggs along the route.
function buildCourse(scene) {
  const rings = [];
  const coins = [];
  const currents = [];
  const eggs = [];
  const ringAt = [
    [0, 44, -190], [-16, 52, -430], [18, 62, -680], [0, 74, -940],
    [-24, 84, -1210], [22, 92, -1490], [0, 104, -1780], [-18, 118, -2080],
    [16, 134, -2380], [0, 152, -2680], [0, 172, -2980],
  ];
  const ringGeo = new THREE.TorusGeometry(11, 0.85, 12, 44);
  const ringMat = mat(PALETTE.gold, 0.28, { emissive: 0xcc7a00, emissiveIntensity: 0.55, metalness: 0.4 });
  for (const [x, y, z] of ringAt) {
    const mesh = new THREE.Mesh(ringGeo, ringMat.clone());
    mesh.position.set(x, y, z);
    scene.add(mesh);
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(10.4, 36),
      new THREE.MeshBasicMaterial({ color: 0xffdf8a, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
    );
    inner.position.copy(mesh.position);
    scene.add(inner);
    rings.push({ mesh, inner, pos: new THREE.Vector3(x, y, z), r: 11, done: false });
  }
  const coinGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.3, 16);
  const coinMat = mat(PALETTE.gold, 0.22, { emissive: 0xaa6600, emissiveIntensity: 0.5, metalness: 0.55 });
  const coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, 240);
  const coinDummy = new THREE.Object3D();
  let coinIndex = 0;
  for (let arc = 0; arc < 30; arc++) {
    const z0 = -120 - arc * 108;
    const cx = Math.sin(arc * 1.7) * 26;
    const cy = 40 + arc * 4.4 + Math.sin(arc * 2.3) * 7;
    for (let i = 0; i < 8; i++) {
      const pos = new THREE.Vector3(cx + Math.sin(i * 0.7) * 4, cy + Math.sin(i / 7 * Math.PI) * 5, z0 - i * 9);
      coinDummy.position.copy(pos);
      coinDummy.rotation.set(Math.PI / 2, 0, 0);
      coinDummy.scale.setScalar(1);
      coinDummy.updateMatrix();
      coinMesh.setMatrixAt(coinIndex, coinDummy.matrix);
      coins.push({ pos, home: pos.clone(), taken: false, index: coinIndex });
      coinIndex++;
    }
  }
  scene.add(coinMesh);
  const currentColors = [0x2fb9ff, 0x51e07a, 0xffc857, 0x8962e8];
  for (let i = 0; i < 8; i++) {
    const z0 = -330 - i * 360;
    const x0 = Math.sin(i * 2.1) * 30;
    const y0 = 46 + i * 15;
    const pts = [];
    for (let s = 0; s <= 8; s++) {
      pts.push(new THREE.Vector3(x0 + Math.sin(s * 0.9 + i) * 9, y0 + s * 2.6, z0 - s * 26));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ribbon = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 40, 2.6, 8, false),
      new THREE.MeshBasicMaterial({ color: currentColors[i % 4], transparent: true, opacity: 0.4, depthWrite: false }),
    );
    scene.add(ribbon);
    currents.push({ curve, ribbon, kind: i % 4, z0, z1: z0 - 208 });
  }
  for (let i = 0; i < 6; i++) {
    const egg = new THREE.Mesh(new THREE.SphereGeometry(1.9, 18, 14), mat(0xffd94d, 0.18, { emissive: 0xcc8800, emissiveIntensity: 0.8, metalness: 0.5 }));
    egg.scale.y = 1.3;
    egg.position.set(Math.sin(i * 2.7) * 30, 58 + i * 22, -560 - i * 470);
    scene.add(egg);
    eggs.push({ mesh: egg, taken: false });
  }
  // The Moon herself, huge at the end of the climb, flag planted.
  const moon = new THREE.Group();
  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(120, 36, 26), mat(0xf2ead2, 0.95));
  moon.add(moonBall);
  for (let i = 0; i < 16; i++) {
    const crater = new THREE.Mesh(new THREE.SphereGeometry(pick(7, 20), 14, 10), mat(0xd9cfae, 1));
    const th = pick(-0.9, 0.9), ph = pick(-0.8, 0.8);
    crater.position.set(Math.sin(th) * 112, Math.sin(ph) * 105, Math.cos(th) * Math.cos(ph) * 112);
    crater.scale.z = 0.3;
    moon.add(crater);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 34, 8), mat(0xcfd8de, 0.4));
  pole.position.set(0, 128, 34);
  moon.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), mat(PALETTE.red, 0.7, { side: THREE.DoubleSide }));
  flag.position.set(10.5, 138, 34);
  moon.add(flag);
  moon.position.set(0, 330, -3750);
  scene.add(moon);
  return { rings, coins, coinMesh, currents, eggs, moon };
}

export function buildWorld(scene) {
  buildTerrain(scene);
  scatterNature(scene);
  const sky = buildSky(scene);
  const farm = buildFarm(scene);
  const slingshot = buildSlingshot(scene);
  const islands = buildIslands(scene);
  const balloons = buildBalloons(scene);
  const course = buildCourse(scene);
  return { ...sky, ...farm, slingshot, islands, balloons, ...course };
}
