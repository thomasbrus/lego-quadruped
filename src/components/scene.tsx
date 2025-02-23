import { Canvas } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";
import * as THREE from "three";
import { useRef } from "react";

function hsl(h: number, s: number, l: number) {
  return new THREE.Color(`hsl(${h}, ${s}%, ${l}%)`);
}

type Sizing = { segmentHeight: number; segmentCount: number; height: number; halfHeight: number };

function createGeometry(sizing: Sizing) {
  const geometry = new THREE.CylinderGeometry(
    5, // radiusTop
    5, // radiusBottom
    sizing.height, // height
    8, // radiusSegments
    sizing.segmentCount * 3, // heightSegments
    true // openEnded
  );

  const position = geometry.attributes.position;

  const vertex = new THREE.Vector3();

  const skinIndices = [];
  const skinWeights = [];

  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);

    const y = vertex.y + sizing.halfHeight;

    const skinIndex = Math.floor(y / sizing.segmentHeight);
    const skinWeight = (y % sizing.segmentHeight) / sizing.segmentHeight;

    skinIndices.push(skinIndex, skinIndex + 1, 0, 0);
    skinWeights.push(1 - skinWeight, skinWeight, 0, 0);
  }

  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeights, 4));

  return geometry;
}

function createBones(sizing: Sizing) {
  const bones = [];

  let prevBone = new THREE.Bone();
  bones.push(prevBone);
  prevBone.position.y = -sizing.halfHeight;

  for (let i = 0; i < sizing.segmentCount; i++) {
    const bone = new THREE.Bone();
    bone.position.y = sizing.segmentHeight;
    bones.push(bone);
    prevBone.add(bone);
    prevBone = bone;
  }

  return bones;
}

function createMesh(geometry: any, bones: any) {
  const material = new THREE.MeshPhongMaterial({
    color: 0x156289,
    emissive: 0x072534,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  const mesh = new THREE.SkinnedMesh(geometry, material);
  const skeleton = new THREE.Skeleton(bones);

  mesh.add(bones[0]);

  mesh.bind(skeleton);

  const skeletonHelper = new THREE.SkeletonHelper(mesh);
  // skeletonHelper.material.linewidth = 2;
  // scene.add(skeletonHelper);

  return mesh;
}

// https://threejs.org/docs/scenes/bones-browser.html
function initBones() {
  const segmentHeight = 8;
  const segmentCount = 4;
  const height = segmentHeight * segmentCount;
  const halfHeight = height * 0.5;

  const sizing = {
    segmentHeight: segmentHeight,
    segmentCount: segmentCount,
    height: height,
    halfHeight: halfHeight,
  };

  const geometry = createGeometry(sizing);
  const bones = createBones(sizing);
  mesh = createMesh(geometry, bones);

  // mesh.scale.multiplyScalar(1);
  // scene.add(mesh);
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

  const geometry = new THREE.CylinderGeometry(5, 5, 5, 5, 15);
  const material = new THREE.MeshBasicMaterial({ color: hsl(0, 100, 50) });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skeleton);

  const frontRightBodyBone = new THREE.Bone();
  frontRightBodyBone.name = "frontRightBody";
  frontRightBodyBone.position.set(0, 0, 14);
  frontBodyBone.add(frontRightBodyBone);

  const frontLeftBodyBone = new THREE.Bone();
  frontLeftBodyBone.name = "frontLeftBody";
  frontLeftBodyBone.position.set(0, 0, -14);
  frontBodyBone.add(frontLeftBodyBone);

  const backBodyBone = new THREE.Bone();
  backBodyBone.name = "backBody";
  backBodyBone.position.set(-11, 0, 0);
  centerBodyBone.add(backBodyBone);

  const backRightBodyBone = new THREE.Bone();
  backRightBodyBone.name = "backRightBody";
  backRightBodyBone.position.set(0, 0, 14);
  backBodyBone.add(backRightBodyBone);

  const backLeftBodyBone = new THREE.Bone();
  backLeftBodyBone.name = "backLeftBody";
  backLeftBodyBone.position.set(0, 0, -14);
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
