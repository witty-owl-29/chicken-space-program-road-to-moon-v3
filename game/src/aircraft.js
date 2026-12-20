// The Eggspress: a chunky biplane seaplane with Captain Cluck at the stick.
// Built from lathed, extruded and swept primitives so the silhouette reads as
// a real aeroplane from behind-above at thumbnail size.
import * as THREE from "three";

export const PALETTE = {
  sky: 0x58b9f3, grass: 0x92d36e, gold: 0xffc857, red: 0xe94b45,
  orange: 0xff9556, leather: 0x805038, cream: 0xfff4dc,
  turquoise: 0x40d9cf, purple: 0x8962e8, deep: 0x2c5f7c,
};

function mat(color, rough = 0.55, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.04, ...extra });
}

function roundedBox(w, h, d, color, rough) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 2, 2, 2), mat(color, rough));
  mesh.castShadow = true;
  return mesh;
}

// Airfoil wing: an extruded teardrop section, tapered and swept at the tips.
function makeWing(span, chord, thick, color, tipColor) {
  const section = new THREE.Shape();
  section.moveTo(-chord / 2, 0);
  section.quadraticCurveTo(-chord / 2, thick, -chord * 0.1, thick);
  section.quadraticCurveTo(chord * 0.42, thick * 0.72, chord / 2, 0);
  section.quadraticCurveTo(chord * 0.1, -thick * 0.55, -chord / 2, 0);
  const geo = new THREE.ExtrudeGeometry(section, {
    depth: span, bevelEnabled: true, bevelThickness: thick * 0.7,
    bevelSize: thick * 0.7, bevelSegments: 2, steps: 6,
  });
  geo.translate(0, 0, -span / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = Math.abs(z) / (span / 2);
    pos.setX(i, pos.getX(i) * (1 - t * t * 0.34) + t * t * chord * 0.16);
    pos.setY(i, pos.getY(i) + t * t * span * 0.045);
  }
  geo.computeVertexNormals();
  const wing = new THREE.Mesh(geo, mat(color, 0.5));
  wing.rotation.y = Math.PI / 2;
  wing.castShadow = true;
  const group = new THREE.Group();
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = roundedBox(chord * 0.72, thick * 1.15, span * 0.09, tipColor, 0.5);
    tip.position.set(chord * 0.1, span * 0.045, side * span * 0.475);
    group.add(tip);
  }
  return group;
}

function strut(a, b, radius, color) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat(color, 0.6));
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

function makeChicken() {
  const bird = new THREE.Group();
  const bodyProfile = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    bodyProfile.push(new THREE.Vector2(Math.sin(t * Math.PI) * 0.52 + 0.02, t * 1.05));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(bodyProfile, 20), mat(PALETTE.cream, 0.7));
  body.castShadow = true;
  bird.add(body);
  const head = new THREE.Group();
  head.position.set(0, 1.28, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 18), mat(PALETTE.cream, 0.65));
  skull.scale.set(0.95, 1.02, 1.05);
  skull.castShadow = true;
  head.add(skull);
  for (let i = 0; i < 3; i++) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.17 - Math.abs(i - 1) * 0.035, 14, 10), mat(PALETTE.red, 0.55));
    lobe.position.set(0, 0.46, -0.2 + i * 0.2);
    lobe.scale.y = 1.35;
    head.add(lobe);
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 14), mat(PALETTE.orange, 0.5));
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, -0.05, -0.52);
  head.add(beak);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), mat(0x1c2733, 0.25));
    eye.position.set(side * 0.3, 0.13, -0.34);
    head.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(0xffffff, 0.1));
    glint.position.set(side * 0.33, 0.19, -0.4);
    head.add(glint);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), mat(0xffb3a7, 0.8));
    cheek.position.set(side * 0.38, -0.14, -0.26);
    cheek.scale.set(0.5, 0.8, 0.8);
    head.add(cheek);
  }
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mat(PALETTE.leather, 0.75),
  );
  helmet.position.y = 0.08;
  helmet.rotation.x = 0.32;
  head.add(helmet);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 8, 28), mat(0x5f3a24, 0.8));
  strap.rotation.x = Math.PI / 2 - 0.3;
  strap.position.y = 0.16;
  head.add(strap);
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.07, 20),
      mat(0xbfe9ff, 0.12, { metalness: 0.35 }),
    );
    lens.rotation.x = Math.PI / 2 - 0.25;
    lens.position.set(side * 0.2, 0.38, -0.4);
    head.add(lens);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 22), mat(0xc9962e, 0.35, { metalness: 0.6 }));
    rim.position.copy(lens.position);
    rim.rotation.x = -0.25;
    head.add(rim);
  }
  bird.add(head);
  const scarfTail = new THREE.Group();
  const scarfMat = mat(PALETTE.red, 0.7, { side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42, 1, 1), scarfMat);
    seg.position.set(0, 0, i * 0.36);
    seg.rotation.x = -Math.PI / 2 + 0.25;
    scarfTail.add(seg);
  }
  const knot = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.13, 10, 20), mat(PALETTE.red, 0.7));
  knot.rotation.x = Math.PI / 2;
  knot.position.y = 0.98;
  bird.add(knot);
  scarfTail.position.set(0.12, 1.02, 0.3);
  bird.add(scarfTail);
  for (const side of [-1, 1]) {
    const wingArm = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), mat(0xf3e3c2, 0.75));
    wingArm.position.set(side * 0.52, 0.55, 0.05);
    wingArm.scale.set(0.42, 1.15, 0.85);
    wingArm.rotation.z = side * 0.5;
    bird.add(wingArm);
  }
  return { bird, head, scarfTail };
}

export function buildAircraft() {
  const plane = new THREE.Group();
  const profile = [];
  const stations = [
    [0.02, -3.1], [0.62, -2.95], [0.86, -2.55], [0.92, -1.7], [0.9, -0.6],
    [0.82, 0.5], [0.66, 1.5], [0.44, 2.4], [0.24, 3.1], [0.05, 3.55],
  ];
  for (const [r, z] of stations) profile.push(new THREE.Vector2(r, z));
  const fuselage = new THREE.Mesh(new THREE.LatheGeometry(profile, 26), mat(PALETTE.cream, 0.48));
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  plane.add(fuselage);
  const bellyStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.8, 3.4, 26, 1, true, Math.PI * 1.15, Math.PI * 0.7), mat(PALETTE.red, 0.5, { side: THREE.DoubleSide }));
  bellyStripe.rotation.x = Math.PI / 2;
  bellyStripe.position.z = -0.9;
  plane.add(bellyStripe);
  const cowling = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.94, 0.85, 26), mat(PALETTE.red, 0.42));
  cowling.rotation.x = Math.PI / 2;
  cowling.position.z = -2.72;
  cowling.castShadow = true;
  plane.add(cowling);
  const intake = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.14, 10, 26), mat(0x8f2f2b, 0.55));
  intake.position.z = -3.16;
  plane.add(intake);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.85, 18), mat(PALETTE.gold, 0.3, { metalness: 0.45 }));
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -3.55;
  plane.add(spinner);
  const prop = new THREE.Group();
  prop.position.z = -3.3;
  for (let i = 0; i < 2; i++) {
    const blade = roundedBox(0.24, 3.5, 0.07, 0x6b4429, 0.55);
    blade.rotation.z = i * Math.PI / 2 + 0.5;
    prop.add(blade);
    const tipA = roundedBox(0.26, 0.5, 0.08, PALETTE.gold, 0.45);
    tipA.position.set(Math.sin(i * Math.PI / 2 + 0.5) * -1.55, Math.cos(i * Math.PI / 2 + 0.5) * 1.55, 0);
    tipA.rotation.z = i * Math.PI / 2 + 0.5;
    prop.add(tipA);
  }
  const propDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 36),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
  );
  prop.add(propDisc);
  plane.add(prop);
  const upperWing = makeWing(8.6, 1.85, 0.17, PALETTE.red, PALETTE.gold);
  upperWing.position.set(0, 1.62, -0.95);
  plane.add(upperWing);
  const lowerWing = makeWing(7.4, 1.65, 0.15, PALETTE.cream, PALETTE.red);
  lowerWing.position.set(0, -0.52, -0.8);
  plane.add(lowerWing);
  for (const side of [-1, 1]) {
    for (const z of [-1.55, -0.35]) {
      plane.add(strut(new THREE.Vector3(side * 2.7, -0.45, z + 0.15), new THREE.Vector3(side * 3.0, 1.58, z), 0.055, PALETTE.leather));
      plane.add(strut(new THREE.Vector3(side * 2.7, -0.45, z), new THREE.Vector3(side * 3.0, 1.58, z + 0.15), 0.028, 0x44586a));
    }
    plane.add(strut(new THREE.Vector3(side * 0.55, 0.75, -1.5), new THREE.Vector3(side * 1.15, 1.6, -1.35), 0.05, PALETTE.leather));
    plane.add(strut(new THREE.Vector3(side * 0.55, 0.75, -0.3), new THREE.Vector3(side * 1.15, 1.6, -0.5), 0.05, PALETTE.leather));
  }
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.15, 1.5, 0.95, 1.72);
  finShape.quadraticCurveTo(1.55, 1.6, 1.6, 0.4);
  finShape.lineTo(1.6, 0);
  finShape.lineTo(0, 0);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 }), mat(PALETTE.red, 0.5));
  fin.rotation.y = Math.PI / 2;
  fin.position.set(0.07, 0.18, 1.95);
  fin.castShadow = true;
  plane.add(fin);
  const eggBadge = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), mat(PALETTE.gold, 0.35));
  eggBadge.scale.set(0.22, 1.15, 0.9);
  eggBadge.position.set(0.14, 1.05, 2.85);
  plane.add(eggBadge);
  const tailWing = makeWing(3.5, 1.15, 0.11, PALETTE.cream, PALETTE.red);
  tailWing.position.set(0, 0.32, 3.05);
  plane.add(tailWing);
  for (const side of [-1, 1]) {
    const pontoonProfile = [];
    const pts = [[0.03, -2.2], [0.34, -1.9], [0.42, -1.0], [0.42, 0.6], [0.34, 1.6], [0.1, 2.15]];
    for (const [r, z] of pts) pontoonProfile.push(new THREE.Vector2(r, z));
    const pontoon = new THREE.Mesh(new THREE.LatheGeometry(pontoonProfile, 18), mat(side < 0 ? 0xd9e6ea : PALETTE.cream, 0.5));
    pontoon.rotation.x = Math.PI / 2;
    pontoon.position.set(side * 1.25, -1.72, -0.55);
    pontoon.castShadow = true;
    plane.add(pontoon);
    const pontoonStripe = roundedBox(0.5, 0.16, 3.2, PALETTE.red, 0.5);
    pontoonStripe.position.set(side * 1.25, -1.45, -0.5);
    plane.add(pontoonStripe);
    plane.add(strut(new THREE.Vector3(side * 0.5, -0.7, -1.7), new THREE.Vector3(side * 1.25, -1.45, -1.6), 0.055, 0x44586a));
    plane.add(strut(new THREE.Vector3(side * 0.5, -0.7, 0.4), new THREE.Vector3(side * 1.25, -1.45, 0.35), 0.055, 0x44586a));
    plane.add(strut(new THREE.Vector3(side * 1.25, -1.45, -1.6), new THREE.Vector3(side * 1.25, -1.45, 0.35), 0.04, 0x44586a));
  }
  const cockpitRim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.13, 10, 26), mat(PALETTE.leather, 0.7));
  cockpitRim.rotation.x = Math.PI / 2;
  cockpitRim.scale.set(1, 1.35, 1);
  cockpitRim.position.set(0, 0.82, 0.55);
  plane.add(cockpitRim);
  const windshield = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 20, 12, -0.7, 1.4, 0.5, 1.0),
    mat(0xbfe9ff, 0.08, { transparent: true, opacity: 0.42, metalness: 0.2, side: THREE.DoubleSide }),
  );
  windshield.position.set(0, 0.95, -0.15);
  windshield.rotation.y = Math.PI;
  plane.add(windshield);
  const dash = roundedBox(1.15, 0.55, 0.16, 0x24384c, 0.6);
  dash.position.set(0, 0.78, -0.32);
  dash.rotation.x = -0.35;
  plane.add(dash);
  for (let i = 0; i < 3; i++) {
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.13, 18), mat(i === 1 ? PALETTE.gold : 0xbfe9ff, 0.2));
    dial.position.set(-0.34 + i * 0.34, 0.86, -0.42);
    dial.rotation.x = -0.35;
    plane.add(dial);
  }
  const { bird, head, scarfTail } = makeChicken();
  bird.position.set(0, 0.55, 0.62);
  bird.scale.setScalar(1.18);
  plane.add(bird);
  const overdriveWings = new THREE.Group();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const feather = new THREE.Mesh(
        new THREE.ConeGeometry(0.34 - i * 0.035, 3.4 - i * 0.32, 8),
        mat(PALETTE.gold, 0.25, { emissive: 0xff9d00, emissiveIntensity: 0.75, transparent: true, opacity: 0.92 }),
      );
      feather.position.set(side * (1.4 + i * 0.85), 0.75 + i * 0.34, 1.15 + i * 0.22);
      feather.rotation.z = side * (Math.PI / 2 + 0.38 - i * 0.13);
      feather.scale.z = 0.28;
      overdriveWings.add(feather);
    }
  }
  overdriveWings.visible = false;
  plane.add(overdriveWings);
  const exhaustGlow = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 2.6, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  exhaustGlow.rotation.x = Math.PI / 2;
  exhaustGlow.position.set(0, -0.15, 4.4);
  exhaustGlow.visible = false;
  plane.add(exhaustGlow);
  plane.scale.setScalar(1.28);
  return { plane, prop, head, scarfTail, overdriveWings, exhaustGlow };
}
