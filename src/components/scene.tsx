import { Canvas } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";
import * as THREE from "three";
import { useRef } from "react";
import { initial } from "lodash";

function hsl(h: number, s: number, l: number) {
  return new THREE.Color(`hsl(${h}, ${s}%, ${l}%)`);
}

function createBody() {
  const bodyGroup = new THREE.Group();

  const centerBody = new THREE.BoxGeometry(11, 8, 11);
  const centerBodyMaterial = new THREE.MeshLambertMaterial({ color: hsl(60, 100, 50) });
  const centerBodyMesh = new THREE.Mesh(centerBody, centerBodyMaterial);
  centerBodyMesh.position.set(0, 0, 0);
  bodyGroup.add(centerBodyMesh);

  const frontBody = new THREE.BoxGeometry(11, 8, 21);
  const frontBodyMaterial = new THREE.MeshLambertMaterial({ color: hsl(50, 100, 50) });
  const frontBodyMesh = new THREE.Mesh(frontBody, frontBodyMaterial);
  frontBodyMesh.position.set(11, 0, 0);
  bodyGroup.add(frontBodyMesh);

  const backBody = new THREE.BoxGeometry(11, 8, 21);
  const backBodyMaterial = new THREE.MeshLambertMaterial({ color: hsl(50, 100, 50) });
  const backBodyMesh = new THREE.Mesh(backBody, backBodyMaterial);
  backBodyMesh.position.set(-11, 0, 0);
  bodyGroup.add(backBodyMesh);

  bodyGroup.add(createSkeleton().bones[0]);

  return bodyGroup;
}

function createSkeleton() {
  const skeleton = new THREE.Skeleton();

  const centerBodyBone = new THREE.Bone();
  centerBodyBone.name = "centerBody";
  centerBodyBone.position.set(0, 0, 0);
  skeleton.bones.push(centerBodyBone);

  const frontBodyBone = new THREE.Bone();
  frontBodyBone.name = "frontBody";
  frontBodyBone.position.set(11, 0, 0);
  centerBodyBone.add(frontBodyBone);

  const frontRightBodyBone = new THREE.Bone();
  frontRightBodyBone.name = "frontRightBody";
  frontRightBodyBone.position.set(0, 0, 11);
  frontBodyBone.add(frontRightBodyBone);

  const frontRightHipBone = new THREE.Bone();
  frontRightHipBone.name = "frontRightHip";
  frontRightHipBone.position.set(0, 0, 3);
  frontRightBodyBone.add(frontRightHipBone);

  const frontLeftBodyBone = new THREE.Bone();
  frontLeftBodyBone.name = "frontLeftBody";
  frontLeftBodyBone.position.set(0, 0, -11);
  frontBodyBone.add(frontLeftBodyBone);

  const backBodyBone = new THREE.Bone();
  backBodyBone.name = "backBody";
  backBodyBone.position.set(-11, 0, 0);
  centerBodyBone.add(backBodyBone);

  const backRightBodyBone = new THREE.Bone();
  backRightBodyBone.name = "backRightBody";
  backRightBodyBone.position.set(0, 0, 11);
  backBodyBone.add(backRightBodyBone);

  const backLeftBodyBone = new THREE.Bone();
  backLeftBodyBone.name = "backLeftBody";
  backLeftBodyBone.position.set(0, 0, -11);
  backBodyBone.add(backLeftBodyBone);

  return skeleton;
}

export function Scene() {
  const body = createBody();
  const directionalLightRef = useRef<THREE.DirectionalLight>();
  const initialCameraPosition = new THREE.Vector3(-12, 18, -20);

  function handleChange(e: any) {
    const light = directionalLightRef.current;
    const camera = e.target._camera;

    if (!light) return;

    light.position.set(camera.position.x, camera.position.y, camera.position.z);
  }

  return (
    <Canvas camera={{ position: initialCameraPosition }}>
      <primitive object={body} />
      <skeletonHelper args={[body]} />
      <ambientLight intensity={0.2} />
      <directionalLight ref={directionalLightRef} position={initialCameraPosition} />
      <CameraControls onChange={handleChange} />
    </Canvas>
  );
}
