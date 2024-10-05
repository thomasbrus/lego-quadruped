import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";
import { degToRad } from "three/src/math/MathUtils.js";

function loadTorso(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/torso.mpd").then((torso) => {
    applyTorsoTransform(torso);
    robot.add(torso);
    return torso;
  });
}

function loadHips(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/hip.mpd").then((hip) => {
    const hips = [hip.clone(), hip.clone(), hip.clone(), hip.clone()];

    hips.forEach((hip, index) => applyHipTransform(hip, index));

    robot.add(...hips);

    return hips;
  });
}

function loadUpperLegs(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/upper_leg.mpd").then((upperLeg) => {
    const upperLegs = [upperLeg.clone(), upperLeg.clone(), upperLeg.clone(), upperLeg.clone()];

    upperLegs.forEach((upperLeg, index) => applyUpperLegTransform(upperLeg, index));

    robot.add(...upperLegs);

    return upperLegs;
  });
}

function loadLowerLegs(robot: THREE.Group<THREE.Object3DEventMap>) {
  return loadModel("models/lower_leg.mpd").then((lowerLeg) => {
    const lowerLegs = [lowerLeg.clone(), lowerLeg.clone(), lowerLeg.clone(), lowerLeg.clone()];

    lowerLegs.forEach((lowerLeg, index) => applyLowerLegTransform(lowerLeg, index));

    robot.add(...lowerLegs);

    return lowerLegs;
  });
}

export async function loadRobot(scene: THREE.Scene, renderCallback: () => void) {
  const robot = new THREE.Group();

  scene.add(robot);

  const handleLoad = (object) => {
    renderCallback();
    return object;
  };

  const hips = loadHips(robot).then(handleLoad);
  const upperLegs = loadUpperLegs(robot).then(handleLoad);
  const lowerLegs = loadLowerLegs(robot).then(handleLoad);
  const torso = loadTorso(robot).then(handleLoad);

  return Promise.all([torso, hips, upperLegs, lowerLegs]);
}

export function resetTransform(object: THREE.Group<THREE.Object3DEventMap>) {
  object.position.set(0, 0, 0);
  object.rotation.set(0, 0, 0);
}

function applyTorsoTransform(object: THREE.Group<THREE.Object3DEventMap>) {
  object.rotateY(degToRad(-90));
}

export function applyHipTransform(object: THREE.Group<THREE.Object3DEventMap>, index: number, theta: number[] = [0]) {
  const x = 305.5;
  const y = 65;
  const z = 156;

  const px = 16;
  const py = 15.5;
  const pz = 0;

  if (index === 0) {
    object.translateX(-x);
    object.translateY(-y);
    object.translateZ(156.5);

    object.rotateY(degToRad(90));
    object.rotateX(degToRad(180));

    pivot(object, new THREE.Vector3(px, py, pz), () => {
      object.rotateZ(degToRad(theta[0]));
    });
  } else if (index === 1) {
    object.translateX(-x);
    object.translateY(-y);
    object.translateZ(-z);

    object.rotateY(degToRad(90));
    object.rotateX(degToRad(180));

    object.scale.set(-1, 1, 1);

    pivot(object, new THREE.Vector3(-px, py, pz), () => {
      object.rotateZ(degToRad(theta[0]));
    });
  } else if (index === 2) {
    object.translateX(x);
    object.translateY(-y);
    object.translateZ(z);

    object.rotateY(degToRad(90));
    object.rotateX(degToRad(180));

    object.scale.set(1, 1, -1);

    pivot(object, new THREE.Vector3(px, py, pz), () => {
      object.rotateZ(degToRad(theta[0]));
    });
  } else if (index === 3) {
    object.translateX(x);
    object.translateY(-y);
    object.translateZ(-z);

    object.rotateY(degToRad(90));
    object.rotateX(degToRad(180));

    object.scale.set(-1, 1, -1);

    pivot(object, new THREE.Vector3(-px, py, pz), () => {
      object.rotateZ(degToRad(theta[0]));
    });
  }
}

export function applyUpperLegTransform(object: THREE.Group<THREE.Object3DEventMap>, index: number, theta: number[] = [0, 0]) {
  applyHipTransform(object, index, [theta[0]]);

  if (index === 0) {
    object.translateX(-83.5);
    object.translateY(65);
    object.translateZ(27.5);

    pivot(object, new THREE.Vector3(0, -50, -15), () => {
      object.rotateX(degToRad(theta[1]));
    });
  } else if (index === 1) {
    object.translateX(83.5);
    object.translateY(65);
    object.translateZ(27.5);

    pivot(object, new THREE.Vector3(0, -50, -15), () => {
      object.rotateX(degToRad(theta[1]));
    });
  } else if (index === 2) {
    object.translateX(-83.5);
    object.translateY(65);
    object.translateZ(-27.5);

    pivot(object, new THREE.Vector3(0, -50, 15), () => {
      object.rotateX(degToRad(theta[1]));
    });
  } else if (index === 3) {
    object.translateX(83.5);
    object.translateY(65);
    object.translateZ(-27.5);

    pivot(object, new THREE.Vector3(0, -50, 15), () => {
      object.rotateX(degToRad(theta[1]));
    });
  }
}

export function applyLowerLegTransform(object: THREE.Group<THREE.Object3DEventMap>, index: number, theta: number[] = [0, 0, 0]) {
  applyUpperLegTransform(object, index, [theta[0], theta[1]]);

  if (index === 0) {
    object.translateZ(14);
    object.translateY(178);

    pivot(object, new THREE.Vector3(0, -77, -28), () => {
      object.rotateX(degToRad(theta[2]));
    });
  } else if (index === 1) {
    object.translateZ(14);
    object.translateY(178);

    pivot(object, new THREE.Vector3(0, -77, -28), () => {
      object.rotateX(degToRad(45));
    });
  } else if (index === 2) {
    object.translateZ(-14);
    object.translateY(178);

    pivot(object, new THREE.Vector3(0, -77, 28), () => {
      object.rotateX(degToRad(theta[2]));
    });
  } else if (index === 3) {
    object.translateZ(-14);
    object.translateY(178);

    pivot(object, new THREE.Vector3(0, -77, 28), () => {
      object.rotateX(degToRad(45));
    });
  }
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

function flipZ(object: THREE.Group<THREE.Object3DEventMap>) {
  const originalZ = object.position.z;
  object.position.z = 0;
  object.scale.set(-1, 1, 1);
  object.position.z = -originalZ;
  return object;
}

function flipX(object: THREE.Group<THREE.Object3DEventMap>) {
  const originalX = object.position.x;
  object.position.x = 0;
  object.scale.set(1, 1, -1);
  object.position.x = -originalX;
  return object;
}

function applyMaterial(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.material = new THREE.MeshPhysicalMaterial({ color: child.material.color, roughness: 0.4, metalness: 0.9 });
      child.material.needsUpdate = true;
    }
  });

  return object;
}

async function loadModel(src): Promise<THREE.Group<THREE.Object3DEventMap>> {
  const loader = new LDrawLoader();
  const onProgress = (xhr) => {
    if (xhr.loaded === xhr.total) console.log(`Loaded ${src}`);
  };

  return loader.loadAsync(src, onProgress).then((group) => {
    return applyMaterial(LDrawUtils.mergeObject(group));
  });
}
