import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";
import { degToRad } from "three/src/math/MathUtils.js";

const loader = new LDrawLoader();

export async function loadRobot() {
  const [torso, lowerLeg, upperLeg, hip] = await Promise.all([
    loadModel("models/torso.mpd"),
    loadModel("models/lower_leg.mpd"),
    loadModel("models/upper_leg.mpd"),
    loadModel("models/hip.mpd"),
  ]);

  applyMaterial(torso);
  applyMaterial(lowerLeg);
  applyMaterial(upperLeg);
  applyMaterial(hip);

  torso.rotateY(degToRad(-90));

  hip.translateX(-305.5);
  hip.translateY(-65);
  hip.translateZ(156.5);
  hip.rotateY(degToRad(90));
  hip.rotateX(degToRad(180));

  upperLeg.translateX(-300);
  upperLeg.translateY(0);
  upperLeg.translateZ(200);

  lowerLeg.scale.set(1, -1, 1);
  lowerLeg.translateX(-300);
  lowerLeg.translateY(-200);
  lowerLeg.translateZ(200);
  lowerLeg.rotateY(degToRad(-90));

  const robot = new THREE.Group();

  robot.add(torso);
  robot.add(hip);
  // robot.add(upperLeg);
  // robot.add(lowerLeg);

  return robot;
}

function applyMaterial(object) {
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
