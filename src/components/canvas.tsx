import { OrbitControls, Stage } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { useStore } from "@/store";
import { Checkbox, commonColors } from "@heroui/react";
import { World } from "./world";
import { Robot } from "./robot";
import { degToRad } from "three/src/math/MathUtils.js";
import clsx from "clsx";
import { limbForwardKinematics } from "@/lib/kinematics/forward";

export function CanvasPanel({ className }: { className?: string }) {
  const { debug, paused } = useStore();

  return (
    <div className={clsx("overflow-hidden", className)}>
      <div className="mx-3 mt-3 flex gap-3 justify-end">
        <PausedCheckbox />
        <DebugCheckbox />
      </div>

      <Canvas camera={{ position: [40, 30, 30] }}>
        <Suspense>
          <Stage adjustCamera={false} center={{ disable: true }} shadows={false}>
            <World debug={debug} paused={paused} key={`world-${debug.toString()}-${paused.toString()}`}>
              <group position={[0, 17, 0]} rotation={[degToRad(0), 0, degToRad(0)]}>
                <Robot>
                  <EndEffector limbIndex={0} />
                  <EndEffector limbIndex={1} />
                  <EndEffector limbIndex={2} />
                  <EndEffector limbIndex={3} />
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
  const { pose } = useStore();
  const limbConfiguration = pose.limbPoses[limbIndex];
  const position = limbForwardKinematics(limbIndex, limbConfiguration);

  return (
    <mesh position={position}>
      <sphereGeometry args={[0.5]} />
      <meshStandardMaterial color={commonColors.red["500"]} />
    </mesh>
  );
}

function PausedCheckbox() {
  const { paused, setPaused } = useStore();
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setPaused(event.target.checked);
  };

  return (
    <Checkbox color="primary" isSelected={paused} onChange={handleChange}>
      Paused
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
