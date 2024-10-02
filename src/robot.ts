import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";
import { degToRad } from "three/src/math/MathUtils.js";

const loader = new LDrawLoader();

export async function loadRobot() {
  const [lowerLeg] = await Promise.all([loadLowerLeg()]);

  lowerLeg.scale.set(1, -1, 1);
  lowerLeg.rotateY(degToRad(-90));

  const robot = new THREE.Group();

  robot.add(lowerLeg);

  return robot;
}

function onProgress(xhr) {
  console.log((xhr.loaded / xhr.total) * 100 + "% loaded");
}

async function loadLowerLeg() {
  const group = await loader.loadAsync("models/lower_leg.mpd", onProgress);
  return LDrawUtils.mergeObject(group);
}
