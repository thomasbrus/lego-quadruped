import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";
import { applyTorsoTransform } from "./transform";
import { applyHipTransform, applyLowerLegTransform, applyUpperLegTransform } from "./transform";

function makeOnLoad(group, count, transformFn) {
  return function onLoad(object) {
    return Array.from({ length: count }).map((_, index) => {
      const clone = object.clone();
      transformFn(clone, index);
      group.add(clone);
      return clone;
    });
  };
}

function loadTorso(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/torso.mpd").then(makeOnLoad(robot, 1, applyTorsoTransform));
}

function loadHips(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/hip.mpd").then(makeOnLoad(robot, 4, applyHipTransform));
}

function loadUpperLegs(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/upper_leg.mpd").then(makeOnLoad(robot, 4, applyUpperLegTransform));
}

function loadLowerLegs(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/lower_leg.mpd").then(makeOnLoad(robot, 4, applyLowerLegTransform));
}

export async function loadRobot(scene: THREE.Scene, renderCallback: () => void) {
  const robot = new THREE.Group();

  scene.add(robot);

  const handleLoad = (object) => {
    renderCallback();
    return object;
  };

  return Promise.all([
    loadTorso(robot).then(handleLoad),
    loadHips(robot).then(handleLoad),
    loadUpperLegs(robot).then(handleLoad),
    loadLowerLegs(robot).then(handleLoad),
  ]);
}

function applyMaterial(object) {
  object.material = new THREE.MeshPhysicalMaterial({ color: object.material.color, roughness: 0.4, metalness: 0.9 });
  object.material.needsUpdate = true;
}

function applyMaterials(group) {
  group.traverse((object) => object.isMesh && applyMaterial(object));
  return group;
}

async function loadModel(src): Promise<THREE.Group<THREE.Object3DEventMap>> {
  const loader = new LDrawLoader();
  const onProgress = (xhr) => xhr.loaded === xhr.total && console.log(`Loaded ${src}`);

  return loader.loadAsync(src, onProgress).then((group) => {
    return applyMaterials(LDrawUtils.mergeObject(group));
  });
}
