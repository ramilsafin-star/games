import * as T from "../vendor/three/three.module.min.js?v=f774c88c";

// Small light footprints on the toy plastic. No extra render pass and no actors.
export function makeRoadGlint(paint) {
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(paint) }, amount: { value: 0 }, brake: { value: 0 } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 glintUV;
      void main() {
        glintUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float amount;
      uniform float brake;
      varying vec2 glintUV;
      void main() {
        vec2 v = glintUV;
        float center = exp(-14.*pow(v.x-.5,2.));
        float lamps = exp(-82.*pow(v.x-.27,2.))+exp(-82.*pow(v.x-.73,2.));
        float fade = smoothstep(0.,.26,v.y)*(1.-smoothstep(.66,1.,v.y));
        float tail = smoothstep(0.,.3,v.y)*(1.-smoothstep(.34,.88,v.y));
        float grain = .87+.13*sin(v.x*185.+sin(v.y*14.)*1.1);
        vec3 body = tint * amount * center * fade * .20;
        vec3 red = vec3(1.,.045,.105) * lamps * tail * (.09+.17*brake);
        gl_FragColor = vec4((body+red)*grain, 1.);
      }`,
  }));
  mesh.name = "Toy road paint glint";
  mesh.renderOrder = 1;
  mesh.visible = false;
  return mesh;
}
