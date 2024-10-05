import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";
import { degToRad } from "three/src/math/MathUtils.js";

const loader = new LDrawLoader();

export async function loadRobot() {
  const [torso, lowerLeg, upperLeg, hip] = await Promise.all([
    null, // loadModel("models/torso.mpd"),
    loadModel("models/lower_leg.mpd"),
    loadModel("models/upper_leg.mpd"),
    loadModel("models/hip.mpd"),
  ]);

  // applyMaterial(torso);
  applyMaterial(lowerLeg);
  applyMaterial(upperLeg);
  applyMaterial(hip);

  // torso.rotateY(degToRad(-90));

  applyHipTransform(hip);
  applyUpperLegTransform(upperLeg);
  applyLowerLegTransform(lowerLeg);

  // upperLeg.translateX(-333);
  // upperLeg.translateY(-130);
  // upperLeg.translateZ(240);
  // upperLeg.rotateY(degToRad(90));
  // upperLeg.rotateX(degToRad(180));

  const frontLeftLeg = new THREE.Group();

  frontLeftLeg.add(hip);
  frontLeftLeg.add(upperLeg);
  frontLeftLeg.add(lowerLeg);

  // const frontRightLeg = frontLeftLeg.clone();
  // const backLeftLeg = frontLeftLeg.clone();
  // const backRightLeg = frontLeftLeg.clone();

  // frontRightLeg.scale.set(1, 1, -1);
  // backLeftLeg.scale.set(-1, 1, 1);
  // backRightLeg.scale.set(-1, 1, -1);

  const robot = new THREE.Group();

  robot.add(frontLeftLeg);
  // robot.add(frontRightLeg);
  // robot.add(backLeftLeg);
  // robot.add(backRightLeg);
  // robot.add(torso);

  return { robot, hip, upperLeg, lowerLeg };
}

function resetTransform(object: THREE.Group<THREE.Object3DEventMap>) {
  object.position.set(0, 0, 0);
  object.rotation.set(0, 0, 0);
}

export function applyHipTransform(object: THREE.Group<THREE.Object3DEventMap>, theta: number = 0) {
  resetTransform(object);

  object.translateX(-305.5);
  object.translateY(-65);
  object.translateZ(156.5);
  object.rotateY(degToRad(90));
  object.rotateX(degToRad(180));

  pivot(object, new THREE.Vector3(14, 16, 0), () => {
    object.rotateZ(degToRad(theta));
  });
}

export function applyUpperLegTransform(object: THREE.Group<THREE.Object3DEventMap>, theta: number[] = [0, 0]) {
  applyHipTransform(object, theta[0]);

  object.translateX(-83.5);
  object.translateY(65);
  object.translateZ(27.5);

  pivot(object, new THREE.Vector3(0, -50, -15), () => {
    object.rotateX(degToRad(theta[1]));
  });
}

export function applyLowerLegTransform(object: THREE.Group<THREE.Object3DEventMap>, theta: number[] = [0, 0, 0]) {
  applyUpperLegTransform(object, [theta[0], theta[1]]);

  object.translateZ(14);
  object.translateY(178);

  pivot(object, new THREE.Vector3(0, -77, -28), () => {
    object.rotateX(degToRad(theta[2]));
  });
}

function pivot(object, offset, callback) {
  object.translateX(offset.x);
  object.translateY(offset.y);
  object.translateZ(offset.z);
  callback();
  object.translateX(-offset.x);
  object.translateY(-offset.y);
  object.translateZ(-offset.z);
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
