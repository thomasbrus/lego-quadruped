import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";
import { degToRad } from "three/src/math/MathUtils.js";

const loader = new LDrawLoader();

export async function loadRobot() {
  const [torso, lowerLeg] = await Promise.all([loadModel("models/torso.mpd"), loadModel("models/lower_leg.mpd")]);

  torso.rotateY(degToRad(-90));

  fixMaterial(torso);
  fixMaterial(lowerLeg);

  lowerLeg.scale.set(1, -1, 1);
  lowerLeg.translateZ(200);
  lowerLeg.translateY(-200);
  lowerLeg.translateX(-300);
  lowerLeg.rotateY(degToRad(-90));

  const robot = new THREE.Group();

  robot.add(torso);
  robot.add(lowerLeg);

  return robot;
}

function fixMaterial(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.material = new THREE.MeshPhysicalMaterial({
        color: child.material.color,
        roughness: 0.4, // lower values make the surface more reflective
        metalness: 0.9, // higher values for metallic surfaces
      });

      child.material.needsUpdate = true;
    }
  });
}

function onProgress(xhr) {
  console.log((xhr.loaded / xhr.total) * 100 + "% loaded");
}

async function loadModel(src) {
  const group = await loader.loadAsync(src, onProgress);
  return LDrawUtils.mergeObject(group);
}
