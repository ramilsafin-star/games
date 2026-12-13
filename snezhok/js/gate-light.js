import * as THREE from '../vendor/three/three.module.min.js';

const vertexShader = /* glsl */ `
  varying vec2 gateUv;
  varying vec3 viewNormal;
  varying vec3 viewRay;
  void main() {
    gateUv = uv;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    viewNormal = normalMatrix * normal;
    viewRay = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 rim;
  uniform vec3 ice;
  uniform float t;
  uniform float crossing;
  varying vec2 gateUv;
  varying vec3 viewNormal;
  varying vec3 viewRay;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    float face = max(0.0, dot(normalize(viewNormal), normalize(viewRay)));
    float edge = pow(1.0 - face, 2.4);
    vec2 grid = vec2(gateUv.x * 91.0, gateUv.y * 14.0);
    vec2 cell = floor(grid);
    float h = hash(cell);
    vec2 center = vec2(0.25 + 0.5 * h, 0.25 + 0.5 * hash(cell + 17.0));
    vec2 d = abs(fract(grid) - center);
    float fleck = (1.0 - smoothstep(0.04, 0.24, d.x * 0.75 + d.y * 1.2))
      * smoothstep(0.35, 0.85, h);
    float bands = sin(gateUv.x * 28.0 + gateUv.y * 12.566 + 1.6 * sin(gateUv.x * 38.0));
    float frost = 0.12 + 0.23 * smoothstep(0.27, 0.96, bands) + 0.55 * fleck;
    float distanceToSweep = abs(2.0 * abs(gateUv.x - 0.5) - crossing);
    float wave = (1.0 - smoothstep(0.018, 0.14, distanceToSweep)) * step(0.0, crossing);
    float travel = abs(fract(gateUv.x - t * 0.22 + 0.5) - 0.5);
    float glint = (1.0 - smoothstep(0.015, 0.10, travel)) * (0.32 + frost);
    vec3 tint = mix(rim, ice, clamp(edge * 0.55 + frost + wave * 0.65, 0.0, 1.0));
    gl_FragColor = vec4(tint, 0.10 + edge * 0.23 + frost * 0.22 + glint * 0.34 + wave * 0.40);
    #include <colorspace_fragment>
  }
`;

// One shell over the existing arch. Its rim glows with or without a bloom pass.
export function makeGateLight(curve, radius, helpful) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      rim: { value: new THREE.Color(helpful ? '#16ceff' : '#ff365a') },
      ice: { value: new THREE.Color(helpful ? '#d6fcff' : '#ffd3db') },
      t: { value: 0 },
      crossing: { value: -1 },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shell = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, radius * 1.12, 12, false), material);
  shell.renderOrder = 2;
  let passedAt = null;
  return {
    shell,
    trigger(time) { passedAt = time; },
    update(time, animate) {
      material.uniforms.t.value = animate ? time : -0.75;
      const age = passedAt === null ? -1 : (time - passedAt) / 0.62;
      material.uniforms.crossing.value = animate && age >= 0 && age <= 1.13 ? age : -1;
    },
  };
}
