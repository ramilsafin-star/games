import * as T from '../vendor/three/three.module.min.js';
import { trackCenterX, trackSlopeX, groundHeightAt, snowTrackWidth } from './rules.js?v=course-variety-1';

const styles = [
  { hue: 0x36945b, light: 0xd7f9ec, dark: '#105636' },
  { hue: 0x1595bf, light: 0xd9fcff, dark: '#135779' },
  { hue: 0xd75c1f, light: 0xffe6aa, dark: '#993f23' },
  { hue: 0x487bc9, light: 0xaafee6, dark: '#183975' },
  { hue: 0x485aab, light: 0xd5dbff, dark: '#2b3677' },
];

function signTexture(section, style) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 192;
  const g = c.getContext('2d');
  const gradient = g.createLinearGradient(0, 0, c.width, c.height);
  gradient.addColorStop(0, '#' + style.hue.toString(16).padStart(6, '0'));
  gradient.addColorStop(1, style.dark);
  g.fillStyle = gradient;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#e6fbff';
  g.lineWidth = 7; g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = 'bold 53px system-ui, sans-serif';
  g.fillText(section.label, c.width / 2, 73, 700);
  g.fillStyle = '#e8faff'; g.font = 'bold 30px system-ui, sans-serif';
  g.fillText(section.tip, c.width / 2, 129, 695);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function shoulderGeometry(stage) {
  if (stage === 0) return new T.ConeGeometry(1, 1, 7);
  if (stage === 1 || stage === 3) return new T.OctahedronGeometry(1);
  if (stage === 2) return new T.CylinderGeometry(.7, 1, 1, 3);
  return new T.BoxGeometry(1, 1, 1);
}

export function paintLandmarks(layout, stage) {
  const group = new T.Group();
  group.name = 'Authored snow course landmarks';
  const style = styles[stage];
  const shoulders = new T.InstancedMesh(shoulderGeometry(stage), new T.MeshStandardMaterial({
    color: style.hue, roughness: stage === 1 ? .23 : .69,
    emissive: style.hue, emissiveIntensity: stage === 3 ? .28 : .09, flatShading: true,
  }), layout.sections.length * 12);
  const lanterns = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({
    color: style.light,
  }), layout.sections.length * 12);
  shoulders.name = 'Snow setpiece pylons';
  lanterns.name = 'Snow setpiece beacons';
  group.add(shoulders, lanterns);
  const pivot = new T.Object3D();
  const postMat = new T.MeshStandardMaterial({ color: style.hue, roughness: .48 });
  const postGeom = new T.CylinderGeometry(.24, .38, 6.35, 7);
  let i = 0;
  for (const section of layout.sections) {
    const z = -section.start + 9;
    const center = trackCenterX(z, stage);
    const y = groundHeightAt(center, z, stage);
    const yaw = Math.atan(-trackSlopeX(z, stage));
    const board = new T.Mesh(new T.PlaneGeometry(13, 3.25),
      new T.MeshBasicMaterial({ map: signTexture(section, style), side: T.DoubleSide }));
    board.name = section.id;
    board.position.set(center, y + 7.55, z);
    board.rotation.y = yaw;
    group.add(board);
    for (const side of [-1, 1]) {
      const px = center + side * 6.05 * Math.cos(yaw);
      const pz = z - side * 6.05 * Math.sin(yaw);
      const post = new T.Mesh(postGeom, postMat);
      post.position.set(px, groundHeightAt(px, pz, stage) + 3.1, pz);
      group.add(post);
    }
    for (let j = 0; j < 6; j++) for (const side of [-1, 1]) {
      const z = -(section.start + 16 + j * 24);
      const x = trackCenterX(z, stage) + side * (snowTrackWidth(z, stage, side) + 1.15);
      const y = groundHeightAt(x, z, stage);
      const h = (j % 2 ? 3.0 : 4.2) + (stage === 4 ? 1.5 : 0);
      pivot.position.set(x, y + h * .49, z);
      pivot.rotation.set(0, j * .54 + stage, stage === 1 ? side * .12 : 0);
      pivot.scale.set(stage === 4 ? 2 : 1.25, stage === 1 || stage === 3 ? h * .52 : h, 1.05);
      pivot.updateMatrix(); shoulders.setMatrixAt(i, pivot.matrix);
      pivot.position.set(x, y + h + .32, z);
      pivot.scale.setScalar(stage === 3 ? .8 : .46);
      pivot.rotation.set(0, 0, 0);
      pivot.updateMatrix(); lanterns.setMatrixAt(i++, pivot.matrix);
    }
    if (section.surface === 'ice') {
      const positions = [], indices = [];
      const steps = Math.ceil((section.end - section.start) / 3);
      for (let n = 0; n <= steps; n++) {
        const z = -(section.start + (section.end - section.start) * n / steps);
        const width = Math.min(7.7, n * 1.7 + .25, (steps - n) * 1.7 + .25);
        for (const sign of [-1, 1]) {
          const x = trackCenterX(z, stage) + sign * (width + Math.sin(n * .75) * .17);
          positions.push(x, groundHeightAt(x, z, stage) + .21, z);
        }
        if (n) indices.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices); geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({
        color: 0x5bc9ee, metalness: .16, roughness: .14, side: T.DoubleSide,
        transparent: true, opacity: .63, depthWrite: false,
      }));
      mesh.name = 'Mirror lake ice';
      group.add(mesh);
    }
  }
  return group;
}

export function disposeLandmarks(group) {
  if (!group) return;
  const materials = new Set(), geometries = new Set();
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (mesh.isInstancedMesh) mesh.dispose();
    materials.add(mesh.material);
    geometries.add(mesh.geometry);
  });
  geometries.forEach(g => g.dispose());
  materials.forEach(m => { m.map?.dispose(); m.dispose(); });
  group.removeFromParent();
}
