import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js?v=072a6ec7';
import * as SkeletonUtils from '../vendor/three/SkeletonUtils.js?v=072a6ec7';
import { keepModel } from './render-resources.js?v=owned261214a';

const loader = new GLTFLoader();
const rawGltfs = new Map();
const propTemplates = new Map();

// Curated CC0 3D asset catalog (Quaternius & Kenney)
const ASSET_MANIFEST = {
  // Rigged animated human characters (Quaternius CC0, 49-51 bones)
  skater_casual_boy: './models/skaters/casual_boy.glb',
  skater_punk_boy: './models/skaters/punk_boy.glb',
  skater_casual_girl: './models/skaters/casual_girl.glb',
  skater_beach_boy: './models/skaters/beach_boy.glb',

  // Authentic skateboard & skatepark grind rails (Kenney CC0)
  skateboard: './models/skate/skateboard.glb',
  rail_high: './models/skate/rail_high.glb',
  rail_slope: './models/skate/rail_slope.glb',
  steps: './models/skate/steps.glb',

  // Detailed city vehicles (Kenney CC0)
  car_taxi: './models/cars/taxi.glb',
  car_sedan: './models/cars/sedan.glb',
  car_sports: './models/cars/sedan_sports.glb',
  car_suv: './models/cars/suv.glb',
  car_van: './models/cars/van.glb',
  car_police: './models/cars/police.glb',
  car_delivery: './models/cars/delivery.glb',
  car_firetruck: './models/cars/firetruck.glb',

  // Architectural modular buildings & street furniture (Quaternius & Kenney CC0)
  bldg_balcony_3f: './models/city/bldg_balcony_3f.glb',
  bldg_balcony_2f: './models/city/bldg_balcony_2f.glb',
  bldg_sign_2f: './models/city/bldg_sign_2f.glb',
  bldg_cafe_1f: './models/city/bldg_cafe_1f.glb',
  bldg_wide_4f: './models/city/bldg_wide_4f.glb',
  bldg_tall_6f: './models/city/bldg_tall_6f.glb',
  skyscraper_a: './models/city/skyscraper_a.glb',
  skyscraper_b: './models/city/skyscraper_b.glb',
  parasol_a: './models/city/parasol_a.glb',
  parasol_b: './models/city/parasol_b.glb',
  traffic_light: './models/city/traffic_light.glb',
  streetlight: './models/city/streetlight.glb',
  sign_stop: './models/city/sign_stop.glb',

  // Detailed stylized trees, palms, pines & desert props (Kenney CC0)
  palm_tall: './models/nature/palm_tall.glb',
  palm_bend: './models/nature/palm_bend.glb',
  oak: './models/nature/oak.glb',
  tree_detailed: './models/nature/tree_detailed.glb',
  pine_a: './models/nature/pine_a.glb',
  pine_b: './models/nature/pine_b.glb',
  cactus: './models/nature/cactus.glb',
  rock_large: './models/nature/rock_large.glb',
  bush: './models/nature/bush.glb',
};

function tuneMaterials(root, { envIntensity = 0.22, castShadow = true, receiveShadow = true, naturePalette = false } = {}) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if ('envMapIntensity' in m) m.envMapIntensity = envIntensity;
      if (m.map) m.map.colorSpace = T.SRGBColorSpace;
      if (naturePalette) {
        const mn = (m.name || '').toLowerCase();
        if (mn.includes('leafsdark')) {
          m.color.set('#1c7c44');
          m.roughness = 0.78;
        } else if (mn.includes('leafsgreen') || mn.includes('grass')) {
          m.color.set('#2eb84d');
          m.roughness = 0.72;
        } else if (mn.includes('woodbarkdark')) {
          m.color.set('#633b22');
          m.roughness = 0.88;
        } else if (mn.includes('woodbark') || mn.includes('dirt')) {
          m.color.set('#875632');
          m.roughness = 0.86;
        }
      }
    }
  });
}

/**
 * Normalize a static GLB into a grounded Group (min.y = 0, centered X & Z) scaled to targetHeight meters.
 */
function buildNormalizedTemplate(key, targetHeight, opts = {}) {
  const gltf = rawGltfs.get(key);
  if (!gltf) return null;
  const src = gltf.scene.clone(true);
  src.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(src);
  const size = new T.Vector3();
  const center = new T.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.0001 ? targetHeight / size.y : 1;
  const wrapper = new T.Group();
  src.scale.multiplyScalar(scale);
  src.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  if (opts.rotY) {
    const inner = new T.Group();
    inner.add(src);
    inner.rotation.y = opts.rotY;
    wrapper.add(inner);
  } else {
    wrapper.add(src);
  }
  tuneMaterials(wrapper, opts);
  wrapper.updateMatrixWorld(true);
  const outBox = new T.Box3().setFromObject(wrapper);
  const outSize = new T.Vector3();
  outBox.getSize(outSize);
  wrapper.userData.size = outSize;
  return wrapper;
}

let loadPromise = null;

export function preloadAllAssets(onProgress = null) {
  if (loadPromise) return loadPromise;
  const entries = Object.entries(ASSET_MANIFEST);
  let loaded = 0;

  loadPromise = Promise.all(
    entries.map(([key, url]) =>
      new Promise((resolve) => {
        loader.load(
          url,
          (gltf) => {
            rawGltfs.set(key, gltf);
            loaded++;
            onProgress?.(loaded / entries.length);
            resolve();
          },
          undefined,
          (err) => {
            console.warn('[assets] failed to load', key, url, err);
            loaded++;
            onProgress?.(loaded / entries.length);
            resolve();
          },
        );
      }),
    ),
  ).then(() => {
    // Pre-normalize static prop templates with exact real-world dimensions!
    const specs = [
      ['skateboard', 0.2, { envIntensity: 0.85, castShadow: true, receiveShadow: true }],
      ['rail_high', 0.88, { envIntensity: 0.9, castShadow: true }],
      ['rail_slope', 0.9, { envIntensity: 0.9, castShadow: true }],
      ['steps', 1.2, { envIntensity: 0.25, castShadow: true, receiveShadow: true }],

      // Kenney cars face +Z by default; rotate Math.PI so they face -Z (track forward)!
      ['car_taxi', 1.85, { rotY: Math.PI, envIntensity: 1.15, castShadow: true }],
      ['car_sedan', 1.72, { rotY: Math.PI, envIntensity: 1.15, castShadow: true }],
      ['car_sports', 1.55, { rotY: Math.PI, envIntensity: 1.25, castShadow: true }],
      ['car_suv', 2.02, { rotY: Math.PI, envIntensity: 1.1, castShadow: true }],
      ['car_van', 2.15, { rotY: Math.PI, envIntensity: 1.0, castShadow: true }],
      ['car_police', 1.76, { rotY: Math.PI, envIntensity: 1.2, castShadow: true }],
      ['car_delivery', 2.85, { rotY: Math.PI, envIntensity: 0.9, castShadow: true }],
      ['car_firetruck', 2.95, { rotY: Math.PI, envIntensity: 1.1, castShadow: true }],

      // Quaternius architectural buildings (real balconies, signs, storefronts facing +Z!)
      ['bldg_cafe_1f', 7.4, { envIntensity: 0.14, castShadow: false, receiveShadow: true }],
      ['bldg_balcony_2f', 11.2, { envIntensity: 0.14, castShadow: false, receiveShadow: true }],
      ['bldg_sign_2f', 11.0, { envIntensity: 0.14, castShadow: false, receiveShadow: true }],
      ['bldg_balcony_3f', 15.2, { envIntensity: 0.14, castShadow: false, receiveShadow: true }],
      ['bldg_wide_4f', 18.8, { envIntensity: 0.14, castShadow: false, receiveShadow: true }],
      ['bldg_tall_6f', 25.5, { envIntensity: 0.16, castShadow: false, receiveShadow: true }],
      ['skyscraper_a', 34.0, { envIntensity: 0.35, castShadow: false, receiveShadow: true }],
      ['skyscraper_b', 46.0, { envIntensity: 0.35, castShadow: false, receiveShadow: true }],
      ['parasol_a', 2.8, { envIntensity: 0.18, castShadow: true }],
      ['parasol_b', 2.8, { envIntensity: 0.18, castShadow: true }],
      ['traffic_light', 6.4, { envIntensity: 0.35, castShadow: false }],
      ['streetlight', 6.8, { envIntensity: 0.35, castShadow: false }],
      ['sign_stop', 2.9, { envIntensity: 0.3, castShadow: false }],

      // Kenney stylized trees & nature (rich saturated sunlit foliage & bark!)
      ['palm_tall', 10.5, { envIntensity: 0.08, castShadow: true, naturePalette: true }],
      ['palm_bend', 9.2, { envIntensity: 0.08, castShadow: true, naturePalette: true }],
      ['oak', 7.8, { envIntensity: 0.08, castShadow: true, naturePalette: true }],
      ['tree_detailed', 8.6, { envIntensity: 0.08, castShadow: true, naturePalette: true }],
      ['pine_a', 11.8, { envIntensity: 0.08, castShadow: false, naturePalette: true }],
      ['pine_b', 14.5, { envIntensity: 0.08, castShadow: false, naturePalette: true }],
      ['cactus', 5.2, { envIntensity: 0.1, castShadow: true, naturePalette: true }],
      ['rock_large', 3.4, { envIntensity: 0.1, castShadow: false, naturePalette: true }],
      ['bush', 1.65, { envIntensity: 0.08, castShadow: false, naturePalette: true }],
    ];

    for (const [key, h, opts] of specs) {
      const tpl = buildNormalizedTemplate(key, h, opts);
      if (tpl) propTemplates.set(key, tpl);
    }
  });

  return loadPromise;
}

export function cloneProp(key) {
  const tpl = keepModel(propTemplates.get(key));
  if (!tpl) return null;
  const clone = tpl.clone(true);
  clone.userData.size = tpl.userData.size.clone();
  return clone;
}

export function getPropSize(key) {
  const tpl = propTemplates.get(key);
  return tpl ? tpl.userData.size : null;
}

export function cloneSkinnedCharacter(key) {
  const gltf = rawGltfs.get(key);
  keepModel(gltf?.scene);
  if (!gltf) return null;
  const cloned = SkeletonUtils.clone(gltf.scene);
  return { scene: cloned, animations: gltf.animations || [] };
}

export function hasAsset(key) {
  return rawGltfs.has(key);
}
