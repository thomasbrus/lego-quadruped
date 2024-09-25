import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { degToRad } from "three/src/math/MathUtils.js";

export default function App() {
  const mount = useRef(null);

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

    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.1 });
    const edgesMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 }); // Making the edges thicker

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

    const createHips = (position, flipX = false) => {
      const geometry = new THREE.CylinderGeometry(1, 1, 0, 12);
      const mesh = new THREE.Mesh(geometry, material);
      const edges = createEdges(geometry);
      const group = new THREE.Group();

      const lineGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(2, 0, 0)]);
      const line = new THREE.Line(lineGeometry, edgesMaterial);
      group.add(line);

      group.add(mesh);
      group.add(edges);
      group.position.set(position.x, position.y, position.z);
      group.rotateX(degToRad(90));
      group.rotateZ(degToRad(90));
      if (flipX) group.scale.x = -1;
      scene.add(group);
    };

    // Creating the body
    createBody(new THREE.Vector3(0, 0, 0));

    // Creating and adding the legs to the scene
    createHips(new THREE.Vector3(-4, 0, -2), true); // Front right
    createHips(new THREE.Vector3(-4, 0, 2)); // Front Left
    createHips(new THREE.Vector3(4, 0, -2), true); // Back right
    createHips(new THREE.Vector3(4, 0, 2)); // Back Left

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
