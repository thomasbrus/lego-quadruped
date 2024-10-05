import "./index.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { applyHipTransform, applyLowerLegTransform, applyUpperLegTransform, loadRobot, resetTransform } from "./robot";
import { GUI } from "dat.gui";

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

let hipAngles = [0, 0];
let upperLegAngles = [0, 0, 0, 0];
let lowerLegAngles = [0, 0, 0, 0];

const gui = new GUI();

const frontLeftFolder = gui.addFolder("Front left");
frontLeftFolder.add(hipAngles, 0, -30, 30);
frontLeftFolder.add(upperLegAngles, 0, -90, 90);
frontLeftFolder.add(lowerLegAngles, 0, -90, 0);
frontLeftFolder.open();

const frontRightFolder = gui.addFolder("Front right");
frontRightFolder.add(hipAngles, 0, -30, 30);
frontRightFolder.add(upperLegAngles, 1, -90, 90);
frontRightFolder.add(lowerLegAngles, 1, -90, 0);
frontRightFolder.open();

const backLeftFolder = gui.addFolder("Back left");
backLeftFolder.add(hipAngles, 1, -30, 30);
backLeftFolder.add(upperLegAngles, 2, -90, 90);
backLeftFolder.add(lowerLegAngles, 2, -90, 0);
backLeftFolder.open();

const backRightFolder = gui.addFolder("Back right");
backRightFolder.add(hipAngles, 1, -30, 30);
backRightFolder.add(upperLegAngles, 3, -90, 90);
backRightFolder.add(lowerLegAngles, 3, -90, 0);
backRightFolder.open();

const actions = {
  Reset: function () {
    for (const f in gui.__folders) {
      gui.__folders[f].__controllers.forEach((c) => c.setValue(0));
    }
  },
};

gui.add(actions, "Reset");

window.addEventListener("resize", () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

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
