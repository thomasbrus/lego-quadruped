import "./index.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { loadRobot } from "./loader";
import { applyHipTransform, applyLowerLegTransform, applyUpperLegTransform, resetTransform } from "./transform";
import { Controller } from "./gui";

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

const controller = new Controller();
const { hipAngles, upperLegAngles, lowerLegAngles } = controller.state;

function updateLoop() {
  hips.forEach(resetTransform);
  hips.forEach((hip, index) => applyHipTransform(hip, index, [hipAngles[Math.floor(index / 2)]]));

  upperLegs.forEach(resetTransform);
  upperLegs.forEach((upperLeg, index) =>
    applyUpperLegTransform(upperLeg, index, [hipAngles[Math.floor(index / 2)], upperLegAngles[index]])
  );

  lowerLegs.forEach(resetTransform);
  lowerLegs.forEach((lowerLeg, index) =>
    applyLowerLegTransform(lowerLeg, index, [hipAngles[Math.floor(index / 2)], upperLegAngles[index], lowerLegAngles[index]])
  );

  requestAnimationFrame(updateLoop);
  renderer.render(scene, camera);
}

updateLoop();

window.addEventListener("resize", () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});
