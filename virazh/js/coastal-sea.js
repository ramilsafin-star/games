import * as T from "../vendor/three/three.module.min.js?v=f774c88c";

const SEA_Y = -.75;

export function makeCoastalSea(area, heightAt, sun) {
  // A tiny linear depth map uses the same terrain heights as the driving scene.
  const width = Math.ceil(area.w / 5) + 1, height = Math.ceil(area.h / 5) + 1;
  const bytes = new Uint8Array(width * height);
  for (let z=0;z<height;z++) for (let x=0;x<width;x++) {
    const floor=heightAt(area.x0+x*area.w/(width-1),area.z0+z*area.h/(height-1));
    bytes[z*width+x]=Math.round(255*T.MathUtils.clamp((SEA_Y-floor+2)/11,0,1));
  }
  const depth=new T.DataTexture(bytes,width,height,T.RedFormat);
  depth.minFilter=depth.magFilter=T.LinearFilter;
  depth.needsUpdate=true;
  const waveTime={value:0};
  const material=new T.ShaderMaterial({
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog]),
    fog:true,
    transparent:true,
    depthWrite:false,
    vertexShader:`
      varying vec3 seaWorld;
      #include <fog_pars_vertex>
      void main(){
        seaWorld=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform sampler2D shore;
      uniform vec4 area;
      uniform vec2 texel;
      uniform float waveTime;
      uniform vec3 sunlight;
      varying vec3 seaWorld;
      #include <fog_pars_fragment>
      void main(){
        vec2 p=seaWorld.xz, uv=(p-area.xy)/area.zw;
        vec2 sampleUV=uv*(1.-texel)+.5*texel;
        float nearMap=smoothstep(.002,.09,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        float d=mix(8.,11.*texture2D(shore,sampleUV).r-2.,nearMap);
        float a=dot(p,vec2(.127,.182))-waveTime*1.35;
        float b=dot(p,vec2(-.233,.131))+waveTime*.91;
        float c=dot(p,vec2(.439,-.389))-waveTime*1.06;
        float ripple=.54*sin(a)+.31*sin(b)+.15*sin(c);
        float shallow=1.-smoothstep(.2,7.,d);
        vec3 n=normalize(vec3(.095*cos(a)-.064*cos(b)+.036*cos(c),1.,.092*cos(a)+.06*cos(b)-.041*cos(c)));
        vec3 eye=normalize(cameraPosition-seaWorld);
        float mirror=pow(max(0.,dot(n,normalize(sunlight+eye))),42.);
        float fresnel=pow(1.-max(0.,dot(n,eye)),4.);
        float wash=sin(3.2*d+.58*sin(a)+.36*sin(b)-waveTime*1.75);
        float crest=smoothstep(.72,.99,wash)*(1.-smoothstep(.38,2.1,d))*smoothstep(-.65,.12,d);
        vec3 color=mix(vec3(.018,.32,.49),vec3(.055,.60,.55),shallow);
        color*=1.+ripple*.125;
        color=mix(color,vec3(.42,.72,.90),fresnel*.63);
        color+=vec3(.78,.68,.43)*mirror*.28;
        color=mix(color,vec3(.82,.98,.90),crest*.74);
        gl_FragColor=vec4(color,mix(.92,.74,shallow)+crest*.15);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(material.uniforms,{waveTime,shore:{value:depth},area:{value:new T.Vector4(area.x0,area.z0,area.w,area.h)},
    texel:{value:new T.Vector2(1/width,1/height)},sunlight:{value:new T.Vector3(...sun).normalize()}});
  material.addEventListener("dispose",()=>depth.dispose());
  const sea=new T.Mesh(new T.PlaneGeometry(9000,9000).rotateX(-Math.PI/2),material);
  sea.name="Lagoon waves and coastal foam";
  sea.position.set(area.cx,SEA_Y,area.cz);
  return {sea,waveTime};
}
