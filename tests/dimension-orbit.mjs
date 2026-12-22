import assert from "node:assert/strict";
import test from "node:test";
import * as T from "../js/vendor/three.module.js";
import { SpatialController } from "../js/dimension/controller.js";
import { createOrbitCamera } from "../js/dimension/orbit-camera.js";
import {
  ORBIT,
  STAR_FIELDS,
  nearestField,
} from "../js/dimension/orbit-zone.js";
import { terrainHeight } from "../js/dimension/sector-data.js";
const controller = (id) =>
  new SpatialController({
    progress: { archetype: id },
    player: { energy: 100, maxEnergy: 100 },
  });
function travel(c, seconds, keys, pressed = [], yaw = 0, pitch = 0) {
  const input = { keys: new Set(keys), pressed: new Set(pressed) };
  for (let i = 0; i < Math.ceil(seconds * 60); i++) {
    c.step(1 / 60, input, yaw, pitch);
    input.pressed.clear();
  }
}
test("órbita alcançada desde o spawn, deriva/turbo limitados; volta pelo mar sem salto de coordenada", () => {
  const c = controller("nucleo_dez_forma");
  travel(c, 12, ["Space"], ["KeyF"]);
  assert(c.y > ORBIT.enter && c.orbital);
  assert.equal(c.mode, "ÓRBITA");
  travel(c, 4.3, ["KeyD", "ShiftLeft"]);
  assert(c.x > 160 && c.speed > 40);
  assert(c.state.player.energy < 100);
  travel(c, 1, []);
  const x = c.x;
  travel(c, 20, ["ControlLeft"]);
  assert(Math.abs(c.x - x) < 1, "não realocar na borda da ilha");
  assert(!c.orbital);
  assert(c.y >= terrainHeight(c.x, c.z));
  assert(Math.abs(c.z) < ORBIT.extent);
  for (const field of STAR_FIELDS)
    assert.equal(nearestField(field).distance, 0);
});
test("nado realmente volumétrico: rumo inclinado, freio neutro no fundo, subida à linha d’água e gate de superfície", () => {
  const c = controller("mare_astral");
  Object.assign(c, { x: 86, y: -1, z: 80, grounded: false });
  travel(c, 1.1, ["KeyW", "KeyD"], ["KeyF"], 0, 1.15);
  assert(!c.flying && c.x > 88 && c.z < 77 && c.y < -3);
  travel(c, 1.3, []);
  const depth = c.y;
  travel(c, 2, []);
  assert(Math.abs(c.y - depth) < 0.02, "não sobe sozinho sem comando");
  travel(c, 2, ["Space"]);
  assert(c.y > -0.4 && c.y < 0);
  assert.equal(c.mode, "NADO");
  c.state.progress.archetype = "motor_bio_forja";
  travel(c, 2, ["ControlLeft"], ["KeyF"]);
  assert(!c.flying && c.y >= -0.65);
});
test("braço orbital recolhe contra sólido, afasta suavemente, segue o volume sem perder o corpo", () => {
  const camera = new T.PerspectiveCamera(58, 1.5, 0.09, 720),
    wall = new T.Mesh(new T.BoxGeometry(12, 9, 0.5), new T.MeshBasicMaterial());
  wall.position.set(0, 3, 3);
  wall.updateMatrixWorld(true);
  const c = controller("nucleo_dez_forma");
  Object.assign(c, { x: 0, y: 0, z: 0 });
  const orbit = createOrbitCamera(camera, [wall], () => -20);
  orbit.drag(0.3 / 0.006, -0.38 / 0.004);
  const tick = (n, opts) => {
    for (let i = 0; i < n; i++) {
      orbit.input(1 / 60);
      orbit.resolve(c, 1 / 60, opts);
    }
  };
  tick(120);
  assert(orbit.obstructed);
  assert(camera.position.z < 2.75 && camera.position.z > 1);
  const close = camera.position.z;
  wall.visible = false;
  tick(1);
  assert(camera.position.z > close && camera.position.z < 4.8);
  tick(120);
  const normal = camera.position.distanceTo(orbit.target);
  assert(normal > 7);
  tick(120, { combat: true });
  assert.equal(orbit.framing.mode, "combat");
  assert(camera.position.distanceTo(orbit.target) < normal - 1);
  Object.assign(c, { x: 88, y: -5, z: 82, mode: "SUBMERSO" });
  orbit.drag(0, 700);
  tick(100);
  assert(camera.position.y < -0.25);
  assert.equal(orbit.framing.mode, "water");
  Object.assign(c, {
    flying: true,
    mode: "VOO LIVRE",
    y: 49,
    speed: 22,
    vy: 9,
    vz: -18,
  });
  tick(120);
  assert.equal(orbit.framing.mode, "air");
  assert(camera.fov > 60 && camera.fov <= 63);
  c.mode = "ÓRBITA";
  c.speed = 55;
  for (let i = 0; i < 120; i++) {
    c.y += 0.3;
    c.z -= 0.75;
    tick(1);
  }
  camera.updateMatrixWorld();
  const center = new T.Vector3(c.x, c.y + 0.9, c.z).project(camera);
  assert(
    Math.abs(center.x) < 0.6 &&
      Math.abs(center.y) < 0.6 &&
      center.z < 1 &&
      center.z > 0,
  );
  assert.equal(orbit.framing.mode, "space");
  assert(orbit.framing.distance > 2 && camera.fov <= 64);
  tick(280, { reducedMotion: true });
  assert(Math.abs(camera.fov - 58) < 0.02);
  assert(Math.abs(orbit.framing.lookZ) < 0.001);
});
