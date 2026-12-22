// Decodifica as texturas embutidas no GLB sem passar por URL blob:
// (alguns visualizadores/webviews bloqueiam ou reescrevem essas URLs).
import * as THREE from 'three';

const toBase64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const loadImage = (src) => new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = src; });

function flat() { const t = new THREE.DataTexture(new Uint8Array([235, 235, 235, 255]), 1, 1); t.needsUpdate = true; return t; }

async function decode(bytes, mime) {
  try { if (typeof createImageBitmap === 'function') return new THREE.Texture(await createImageBitmap(new Blob([bytes], { type: mime }))); } catch { /* tenta data: */ }
  try { return new THREE.Texture(await loadImage(`data:${mime};base64,${toBase64(bytes)}`)); } catch { /* usa cor lisa */ }
  console.warn('[regiao] textura indisponível, usando cor lisa');
  return null;
}

export function embeddedTexturePlugin(parser) {
  const cache = new Map();
  return {
    name: 'VALE_embedded_textures',
    loadTexture(index) {
      const def = parser.json.textures[index], image = parser.json.images[def.source];
      if (image.bufferView === undefined) return null;
      if (!cache.has(index)) cache.set(index, parser.getDependency('bufferView', image.bufferView).then(async (buf) => {
        const t = (await decode(new Uint8Array(buf), image.mimeType)) ?? flat();
        t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
        t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
        t.name = image.name ?? ''; t.needsUpdate = true;
        return t;
      }));
      return cache.get(index);
    },
  };
}
