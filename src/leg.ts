import * as THREE from "three";
import { Triangle } from "./triangle";
type Position = THREE.Vector3;
type Angles = [number, number, number];

export function legForwardKinematics(angles: Angles): Position {
  const object = new THREE.Object3D();

  const transforms = [
    (object, angle) => object.rotateX(angle).translateY(-5),
    (object, angle) => object.rotateY(angle).translateZ(-7),
    (object, angle) => object.rotateY(angle).translateZ(-9),
  ];

  transforms.forEach((transform, i) => transform(object, angles[i]));
  return object.position;
}

export function legInverseKinematics(position: Position): Angles {
  // First calculate C from y and z
  // See https://www.calculator.net/triangle-calculator.html?vc=&vx=&vy=16&va=&vz=5&vb=90&angleunits=d&x=Calculate
  // const C = new Triangle({ a: position.z, c: position.y }).calculateAngleWithCosine();
  return [0, 0, 0];
}
