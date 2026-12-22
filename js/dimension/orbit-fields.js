import * as T from "../vendor/three.module.js";
import { STAR_FIELDS, orbitBlend } from "./orbit-zone.js";

// LOD do mesmo arquipélago visto do alto. O centro usa o albedo/altura reais;
// a calota oceânica curva impede que o fim do plano de água vire um retângulo no céu.
function oceanLimb(environment) {
  const geometry = new T.SphereGeometry(232, 72, 48);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i) - 233;
    const cap = T.MathUtils.smoothstep(Math.hypot(x, z), 96, 215);
    p.setY(i, y > -233 ? -1 + (y + 1) * cap : y);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        uAlbedo: { value: environment.terrainMaterial.map },
        uHeight: environment.waterMaterial.uniforms.uHeight,
        uWeight: { value: 0 },
      },
      vertexShader: `varying vec3 vP,vN; void main(){vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vP,vN; uniform sampler2D uHeight,uAlbedo; uniform float uWeight;
    void main(){
      vec2 stipple=mod(floor(gl_FragCoord.xy),4.);
      if(uWeight<(1.+mod(stipple.x*5.+stipple.y*3.,16.))/16.) discard;
      vec3 n=normalize(vN); float sun=max(0.,dot(n,normalize(vec3(-.65,.8,-.32))));
      vec3 sea=mix(vec3(.009,.022,.064),vec3(.038,.13,.17),sun);
      vec3 q=floor(vP*.52)/.52; float band=sin(q.z*.061+3.*sin(q.x*.043)+1.6*sin((q.x+q.z)*.087));
      sea+=smoothstep(.16,.74,band)*vec3(.005,.011,.014);
      vec2 uv=clamp(vP.xz/256.+.5,0.,1.);
      float land=step(0.,texture2D(uHeight,uv).r)*step(-1.1,vP.y);
      vec3 color=mix(sea,texture2D(uAlbedo,uv).rgb*.77,land);
      float limb=pow(1.-max(0.,dot(n,normalize(cameraPosition-vP))),3.);
      color+=vec3(.05,.17,.22)*limb;
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
}

// Duas espirais atravessáveis em posições fixas, com paralaxe e estrelas
// próximas em várias profundidades. Nenhum upload de vértices por frame.
export function createOrbitFields(scene, environment) {
  const root = new T.Group(),
    materials = [];
  root.name = "orbital-fields";
  scene.add(root);
  const globe = oceanLimb(environment);
  root.add(globe);
  let seed = 404;
  const random = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  function points(parent, xyz, rgb, size) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    const m = new T.PointsMaterial({
      size,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 pix=floor(gl_PointCoord*7.)-3.; float d=length(pix); if(d>3.2) discard;
        diffuseColor.a*=.21+.79*exp(-d*d*.41);`,
      );
    };
    materials.push(m);
    parent.add(new T.Points(g, m));
  }
  const spiral = [];
  for (const f of STAR_FIELDS) {
    const cloud = new T.Group();
    cloud.position.set(f.x, f.y, f.z);
    cloud.rotation.z = f.tilt;
    cloud.rotation.x = 0.48;
    root.add(cloud);
    spiral.push(cloud);
    const xyz = [],
      rgb = [],
      tint = new T.Color(f.color),
      col = new T.Color(),
      core = new T.Color(0xfff5dc);
    for (let i = 0; i < 1100; i++) {
      const r = random() ** 1.45,
        arm = i % 3,
        scatter = (random() - 0.5) * (1.7 - r),
        a = arm * 2.094 + r * 5.4 + scatter;
      xyz.push(
        Math.cos(a) * r * f.radius,
        (random() - 0.5) * (2 - r) * 2.7,
        Math.sin(a) * r * f.radius,
      );
      col
        .copy(tint)
        .lerp(core, 1 - r)
        .multiplyScalar(0.32 + 0.68 * random());
      rgb.push(col.r, col.g, col.b);
    }
    points(cloud, xyz, rgb, 0.38);
  }
  const xyz = [],
    rgb = [];
  for (let i = 0; i < 1500; i++) {
    xyz.push(
      (random() - 0.5) * 800,
      90 + random() * 255,
      (random() - 0.5) * 800,
    );
    const k = 0.35 + random() * 0.55;
    rgb.push(k * 0.82, k * 0.9, k);
  }
  points(root, xyz, rgb, 0.19);
  function update(c, time, reduced) {
    const weight = orbitBlend(c.y);
    root.visible = weight > 0.005;
    globe.material.uniforms.uWeight.value = weight;
    if (!root.visible) return;
    for (const m of materials) m.opacity = weight;
    spiral.forEach((g, i) => {
      g.rotation.y = reduced ? 0 : time * 0.017 * (i ? 1 : -1);
    });
  }
  return { root, update };
}
