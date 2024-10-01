import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { degToRad } from "three/src/math/MathUtils.js";
import { legForwardKinematics } from "./leg";

let angles = [0, 0, 0];
let minAngles = [-5, 0, -90];
let maxAngles = [5, 90, 0];

const targetOffset1 = new THREE.Vector3(0, 0, -2);
const targetOffset2 = new THREE.Vector3(0, 0, -4);

// Todo: calcukate leg forward kinematics for left leg from body center of mass
// and flip it for right leg along the x (?) axis

function getPosition(angles) {
  return legForwardKinematics(angles.map((angle) => degToRad(angle)));
}

function getDistance(updatedAngles) {
  const position = getPosition(updatedAngles);
  return targetPosition.distanceTo(position);
}

function generateMutations() {
  let arr = [];
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (let k = -1; k <= 1; k++) {
        arr.push([i * Math.random(), j * Math.random(), k * Math.random()]);
      }
    }
  }
  return arr;
}

// Todo: optimize 5 angles (two legs at once)

function optimize() {
  const mutations = generateMutations();

  const bestMutation = mutations.reduce(
    (best, mutation) => {
      const updatedAngles = angles.map((angle, i) => angle + mutation[i]);

      const satisfiesConstraints = updatedAngles.every((angle, i) => {
        return angle >= minAngles[i] && angle <= maxAngles[i];
      });

      const distance = getDistance(updatedAngles);

      if (distance < best.distance && satisfiesConstraints) {
        return {
          distance,
          mutation,
        };
      }

      return best;
    },
    { distance: Infinity }
  );

  angles = angles.map((angle, i) => angle + bestMutation.mutation[i]);
}

let error = getDistance(angles);
let i = 0;

const MAX_ERROR = 0.1;
const MAX_ITERATIONS = 25;

while (error > MAX_ERROR && i < MAX_ITERATIONS) {
  optimize();
  error = getDistance(angles);
  i++;
}

// console.log("targetPosition", targetPosition);

const solvedPosition = getPosition(angles);
console.log("solvedPosition", solvedPosition);
console.log("solution", angles, error, error < MAX_ERROR, i);

export default function App() {
  const mount = useRef(null);

  const frontHipAngle = 10;
  const backHipAngle = 10;
  const frontLeftAngles = [0, 0];
  const frontRightAngles = [0, 0];
  const backLeftAngles = [0, 0];
  const backRightAngles = [0, 0];

  useEffect(() => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
    });

    mount.current.appendChild(renderer.domElement);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0 });
    const edgesMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 });

    function createEdges(geometry) {
      const edgesGeometry = new THREE.EdgesGeometry(geometry);
      return new THREE.LineSegments(edgesGeometry, edgesMaterial);
    }

    function createBody(position) {
      const geometry = new THREE.BoxGeometry(8, 0, 4);
      const mesh = new THREE.Mesh(geometry, material);
      const edges = createEdges(geometry);
      const group = new THREE.Group();

      group.add(mesh);
      group.add(edges);
      group.position.set(position.x, position.y, position.z);
      scene.add(group);
    }

    function createArm(length) {
      const cylinderGeometry = new THREE.CylinderGeometry(0.5, 0.5, 0, 12);
      const cylinder = new createEdges(cylinderGeometry);
      const lineGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(length, 0, 0)]);
      const line = new THREE.Line(lineGeometry, edgesMaterial);

      const group = new THREE.Group();

      group.add(cylinder);
      group.add(line);

      return group;
    }

    function createHip(position, opts = { flipX: false }) {
      const group = createArm(1);
      group.position.set(position.x, position.y, position.z);
      group.rotateX(degToRad(90));
      group.rotateZ(degToRad(90));
      if (opts.flipX) group.scale.x = -1;
      scene.add(group);
    }

    function createUpperLeg(position) {
      const group = createArm(3);
      group.position.set(position.x, position.y, position.z);
      group.rotateY(degToRad(90));
      group.rotateZ(degToRad(-90));
      scene.add(group);
    }

    function createLowerLeg(position) {
      const group = createArm(3);
      group.position.set(position.x, position.y, position.z);
      group.rotateY(degToRad(90));
      group.rotateZ(degToRad(-90));
      scene.add(group);
    }

    // TODO:
    // return groups (const hips = [], const upperLegs = []), don't change position / rotation at all
    // use translate + rotate to position everything based on vars above.
    // add ForwardKinematics function/class that takes angles and returns new positions for one leg

    createBody(new THREE.Vector3(0, 0, 0));

    createHip(new THREE.Vector3(-4, 0, 2)); // Front left
    createHip(new THREE.Vector3(-4, 0, -2), { flipX: true }); // Front right
    createHip(new THREE.Vector3(4, 0, 2)); // Back left
    createHip(new THREE.Vector3(4, 0, -2), { flipX: true }); // Back right

    createUpperLeg(new THREE.Vector3(-4, 0, 3)); // Front left
    createUpperLeg(new THREE.Vector3(-4, 0, -3), { flipX: true }); // Front right
    createUpperLeg(new THREE.Vector3(4, 0, 3)); // Back left
    createUpperLeg(new THREE.Vector3(4, 0, -3), { flipX: true }); // Back right

    createLowerLeg(new THREE.Vector3(-4, -3, 3)); // Front left
    createLowerLeg(new THREE.Vector3(-4, -3, -3), { flipX: true }); // Front right
    createLowerLeg(new THREE.Vector3(4, -3, 3)); // Back left
    createLowerLeg(new THREE.Vector3(4, -3, -3), { flipX: true }); // Back right

    // Adjusting the camera position to look at the model from an angle
    camera.position.z = 7;
    camera.position.x = 6;
    camera.position.y = 5;

    controls.enablePan = false;
    controls.update();

    const animate = function () {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      mount.current.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mount} style={{ width: "100%", height: "100vh" }} />;
}
