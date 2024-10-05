import "./index.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { applyHipTransform, applyLowerLegTransform, applyUpperLegTransform, loadRobot, resetTransform } from "./robot";

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 2000);
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
const controls = new OrbitControls(camera, renderer.domElement);
const root = document.getElementById("root")!;

root.appendChild(renderer.domElement);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);

const ambientLight = new THREE.AmbientLight(0xffffff, 15);
scene.add(ambientLight);

// Directional light (simulates sunlight)
const directionalLight = new THREE.DirectionalLight(0xffffff, 15);
directionalLight.position.set(1000, 1000, 1000);
scene.add(directionalLight);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(scene).texture;

camera.position.set(200, 200, 750);

controls.enablePan = true;
controls.target.set(0, -100, 0);
controls.update();

const [_torso, hips, upperLegs, lowerLegs] = await loadRobot(scene, () => {
  renderer.render(scene, camera);
});

window.addEventListener("resize", () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

let theta0 = 0;
let theta1 = 0;
let theta2 = 0;

function updateLoop() {
  theta0 += 0.6;
  theta1 += 0.4;
  theta2 += 0.6;

  hips.forEach(resetTransform);
  hips.forEach((hip, index) => applyHipTransform(hip, index, [theta0]));

  upperLegs.forEach(resetTransform);
  upperLegs.forEach((upperLeg, index) => applyUpperLegTransform(upperLeg, index, [theta0, theta1]));

  lowerLegs.forEach(resetTransform);
  lowerLegs.forEach((lowerLeg, index) => applyLowerLegTransform(lowerLeg, index, [theta0, theta1, theta2]));

  requestAnimationFrame(updateLoop);
  renderer.render(scene, camera);
}

updateLoop();
