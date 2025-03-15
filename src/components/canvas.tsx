import { OrbitControls, Stage } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { useStore } from "@/store";
import { Checkbox, commonColors } from "@heroui/react";
import { World } from "./world";
import { Robot } from "./robot";
import { solvePlanePose, limbForwardKinematics, forwardKinematics } from "./kinematics";
import { degToRad } from "three/src/math/MathUtils.js";
import clsx from "clsx";
import { DoubleSide, Vector3 } from "three";
import { Euler } from "three";

export function CanvasPanel({ className }: { className?: string }) {
  const { debug, gravity } = useStore();

  return (
    <div className={clsx("overflow-hidden", className)}>
      <div className="mx-3 mt-3 flex gap-3 justify-end">
        <GravityCheckbox />
        <DebugCheckbox />
      </div>

      <Canvas camera={{ position: [40, 30, 30] }}>
        <Suspense>
          <Stage adjustCamera={false} center={{ disable: true }} shadows={false}>
            <World debug={debug} gravity={gravity} key={`world-${debug.toString()}-${gravity.toString()}`}>
              <group position={[0, 17, 0]} rotation={[degToRad(3), 0, degToRad(5)]}>
                <Robot>
                  <EndEffector limbIndex={0} />
                  <EndEffector limbIndex={1} />
                  <EndEffector limbIndex={2} />
                  <EndEffector limbIndex={3} />
                  <Plane />
                </Robot>
              </group>
            </World>
          </Stage>
          <hemisphereLight intensity={1} color="white" />
          <OrbitControls minDistance={17} maxDistance={75} dampingFactor={0.25} target={[0, 17 / 2, 0]} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function EndEffector({ limbIndex }: { limbIndex: number }) {
  const { configuration } = useStore();
  const limbConfiguration = configuration.getLimbConfiguration(limbIndex);
  const position = limbForwardKinematics(limbIndex, limbConfiguration);

  return (
    <mesh position={position}>
      <sphereGeometry args={[0.5]} />
      <meshStandardMaterial color="yellow" />
    </mesh>
  );
}

function Plane() {
  const { configuration } = useStore();

  const matrix = solvePlanePose(forwardKinematics(configuration));
  const position = new Vector3().setFromMatrixPosition(matrix);
  const euler = new Euler().setFromRotationMatrix(matrix);

  return (
    <group position={position} rotation={euler}>
      <mesh rotation={[degToRad(90), 0, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color={commonColors.red[200]} side={DoubleSide} />
      </mesh>
    </group>
  );
}

function GravityCheckbox() {
  const { gravity, setGravity } = useStore();
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setGravity(event.target.checked);
  };

  return (
    <Checkbox color="primary" isSelected={gravity} onChange={handleChange}>
      Gravity
    </Checkbox>
  );
}

function DebugCheckbox() {
  const { debug, setDebug } = useStore();
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setDebug(event.target.checked);
  };

  return (
    <Checkbox color="primary" isSelected={debug} onChange={handleChange}>
      Debug
    </Checkbox>
  );
}
