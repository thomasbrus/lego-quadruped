import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";

export default function App() {
  const mount = useRef(null);
  const [cube, setCube] = useState(null);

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

    // Adjusting the geometry to make the cube very wide and not so tall
    const geometry = new THREE.BoxGeometry(8, 0, 4); // Width, Height, Depth
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.1 });
    const cube = new THREE.Mesh(geometry, material);
    setCube(cube);

    // To render the edges of the cube instead of just the fill, we use THREE.EdgesGeometry and THREE.LineSegments
    const edgesGeometry = new THREE.EdgesGeometry(geometry);
    const edgesMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 }); // Making the edges thicker
    const edges = new THREE.LineSegments(edgesGeometry, edgesMaterial);
    scene.add(edges);

    // Adjusting the camera position to look at the cube from an angle
    camera.position.z = 10;
    camera.position.x = 5; // Moving the camera to the right to look at the cube from an angle
    camera.position.y = 5; // Moving the camera up to look at the cube from an angle

    // Adding the cube to the scene to ensure it's visible initially
    scene.add(cube);

    // Ensuring the cube is visible initially by updating the controls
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
