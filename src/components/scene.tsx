import { Canvas } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";

export function Scene() {
  return (
    <Canvas camera={{ position: [3, 2, 3] }}>
      <mesh rotation={[0, 0, 0]}>
        <boxGeometry args={[2, 2, 2]} />
        <meshPhongMaterial />
      </mesh>
      <ambientLight intensity={0.1} />
      <directionalLight position={[3, 4, 5]} color="red" />
      <CameraControls />
    </Canvas>
  );
}
