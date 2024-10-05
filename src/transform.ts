import * as THREE from "three";
import { degToRad } from "three/src/math/MathUtils.js";

export function resetTransform(object: THREE.Group<THREE.Object3DEventMap>) {
  object.position.set(0, 0, 0);
  object.rotation.set(0, 0, 0);
}

export function applyTorsoTransform(object: THREE.Group<THREE.Object3DEventMap>) {
  object.rotateY(degToRad(-90));
}

function applyTransform(
  object,
  parameters: {
    tx: number;
    ty: number;
    tz: number;
    sx?: number;
    sy?: number;
    sz?: number;
    px: number;
    py: number;
    pz: number;
    rx?: number;
    ry?: number;
    rz?: number;
  }
) {
  object.translateX(parameters.tx).translateY(parameters.ty).translateZ(parameters.tz);
  object.scale.set(parameters.sx || object.scale.x, parameters.sy || object.scale.y, parameters.sz || object.scale.z);
  object.translateX(parameters.px).translateY(parameters.py).translateZ(parameters.pz);
  object.rotateX(degToRad(parameters.rx || 0));
  object.rotateY(degToRad(parameters.ry || 0));
  object.rotateZ(degToRad(parameters.rz || 0));
  object.translateX(-parameters.px).translateY(-parameters.py).translateZ(-parameters.pz);
}

export function applyHipTransform(object: THREE.Group<THREE.Object3DEventMap>, index: number, theta: number[] = [0]) {
  const tx = -156;
  const ty = 65;
  const tz = 305.5;
  const px = 16;
  const py = 15.5;
  const pz = 0;

  object.rotateX(degToRad(180)).rotateY(degToRad(-90));

  if (index === 0) {
    applyTransform(object, { tx, ty, tz, px: px, py: py, pz: pz, rz: theta[0] });
  } else if (index === 1) {
    applyTransform(object, { tx: -tx, ty, tz, sx: -1, px: -px, py: py, pz: pz, rz: theta[0] });
  } else if (index === 2) {
    applyTransform(object, { tx, ty, tz: -tz, sz: -1, px: px, py: py, pz, rz: -theta[0] });
  } else if (index === 3) {
    applyTransform(object, { tx: -tx, ty, tz: -tz, sx: -1, sz: -1, px: -px, py: py, pz, rz: -theta[0] });
  }
}

export function applyUpperLegTransform(object: THREE.Group<THREE.Object3DEventMap>, index: number, theta: number[] = [0, 0]) {
  applyHipTransform(object, index, [theta[0]]);

  const tx = -83.5;
  const ty = 65;
  const tz = 27.5;
  const px = 0;
  const py = -50;
  const pz = -15;

  if (index === 0) {
    applyTransform(object, { tx, ty, tz, px, py, pz, rx: theta[1] });
  } else if (index === 1) {
    applyTransform(object, { tx: -tx, ty, tz, px, py, pz, rx: theta[1] });
  } else if (index === 2) {
    applyTransform(object, { tx, ty, tz: -tz, px, py, pz: -pz, rx: -theta[1] });
  } else if (index === 3) {
    applyTransform(object, { tx: -tx, ty, tz: -tz, px, py, pz: -pz, rx: -theta[1] });
  }
}

export function applyLowerLegTransform(object: THREE.Group<THREE.Object3DEventMap>, index: number, theta: number[] = [0, 0, 0]) {
  applyUpperLegTransform(object, index, [theta[0], theta[1]]);

  const tx = 0;
  const ty = 178;
  const tz = 14;
  const px = 0;
  const py = -77;
  const pz = -28;

  if (index === 0) {
    applyTransform(object, { tx, ty, tz, px, py, pz, rx: theta[2] });
  } else if (index === 1) {
    applyTransform(object, { tx, ty, tz, px, py, pz, rx: theta[2] });
  } else if (index === 2) {
    applyTransform(object, { tx, ty, tz: -tz, px, py, pz: -pz, rx: -theta[2] });
  } else if (index === 3) {
    applyTransform(object, { tx, ty, tz: -tz, px, py, pz: -pz, rx: -theta[2] });
  }
}
