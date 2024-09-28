import { create } from "domain";
import * as THREE from "three";

const material = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0 });
const edgesMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 });

export function createLink(length: number) {
  const cylinderGeometry = new THREE.CylinderGeometry(0.5, 0.5, 0, 12);
  const cylinder = createEdges(cylinderGeometry);
  const lineGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(length, 0, 0)]);
  const line = new THREE.Line(lineGeometry, edgesMaterial);
  const group = new THREE.Group();

  group.add(cylinder);
  group.add(line);

  return group;
}

export function createEdges(geometry) {
  const edgesGeometry = new THREE.EdgesGeometry(geometry);
  return new THREE.LineSegments(edgesGeometry, edgesMaterial);
}

export function createBody() {
  const geometry = new THREE.BoxGeometry(8, 0, 4);
  const mesh = new THREE.Mesh(geometry, material);
  const edges = createEdges(geometry);
  const group = new THREE.Group();

  group.add(mesh);
  group.add(edges);

  return group;
}

export const createHip = () => createLink(1);
export const createUpperLeg = () => createLink(4);
export const createLowerLeg = () => createLink(3);
