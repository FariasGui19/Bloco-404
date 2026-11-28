import * as T from "../vendor/three.module.js";

// Ampliação conserva os texels desenhados. Na redução, uma amostra pontual
// perdia um olho, uma garra ou um cabo inteiro ao mover a câmera meio pixel.
export function spriteTexture(texture, atlas = true) {
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.NearestFilter;
  texture.minFilter = atlas ? T.LinearMipmapLinearFilter : T.NearestFilter;
  texture.generateMipmaps = atlas;
  texture.needsUpdate = true;
  return texture;
}

// Material apenas dos atores. A mip 4 ainda tem um texel TRANSPARENTE de
// guarda em cada lado de cada célula (16 px / 2^4). Mips do atlas inteiro
// menores que isso misturariam vizinhos. Limitar a pegada, não o zoom da lente.
export function protectAtlasMips(material) {
  const footprint = { value: 1 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.atlasFootprint = footprint;
    shader.fragmentShader =
      "uniform float atlasFootprint;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
       vec2 extent = vec2(textureSize(map, 0));
       float span = max(length(dx * extent), length(dy * extent));
       float k = atlasFootprint / max(atlasFootprint, span);
       diffuseColor *= textureGrad(map, vMapUv, dx * k, dy * k);`,
      );
  };
  return footprint;
}

// Pixels físicos do viewport jogável; HUD, missão e canvas isométrico não
// passam aqui. Teto explícito para não quadruplicar o custo em um telefone 4×.
export function limiarBufferSize(width, height, dpr, quality) {
  const native = Math.min(
    dpr || 1,
    2,
    Math.sqrt((2560 * 1440) / (width * height)),
  );
  const w = Math.max(1, Math.round(width * native * quality));
  const h = Math.max(1, Math.round(height * native * quality));
  const zoom = Math.round((width * dpr) / w);
  return {
    w,
    h,
    integer:
      zoom >= 1 &&
      Math.abs(width * dpr - w * zoom) < 0.01 &&
      Math.abs(height * dpr - h * zoom) < 0.01,
  };
}
