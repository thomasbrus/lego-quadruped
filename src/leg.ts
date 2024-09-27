import * as THREE from "three";

type Position = THREE.Vector3;
type Angles = [number, number, number];

const transforms = [
  (object, angle) => object.rotateX(angle).translateY(-5),
  (object, angle) => object.rotateY(angle).translateZ(-7),
  (object, angle) => object.rotateY(angle).translateZ(-9),
];

export function legForwardKinematics(index: number, angles: Angles): Position {
  let object = new THREE.Object3D();
  transforms.slice(0, index).forEach((transform, i) => (object = transform(object.clone(), angles[i])));
  return object.position;
}

export function legInverseKinematics(position: Position): Angles {
  // ...

  return [0, 0, 0];
}
