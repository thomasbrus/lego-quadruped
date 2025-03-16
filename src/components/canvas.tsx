import { OrbitControls, Stage } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { useStore } from "@/store";
import { Checkbox } from "@heroui/react";
import clsx from "clsx";
import { degToRad } from "three/src/math/MathUtils.js";
import { PhysicsRobot } from "./robot/physics";
import { World } from "./world";
import { KinematicsRobot } from "./robot/kinematics";
import { solveBodyRotation } from "@/lib/kinematics/rotation";
import { Quaternion } from "three";
import { solveBodyPosition } from "@/lib/kinematics/position";
import { Pose } from "@/lib/pose";
import { solveBodyTranslation } from "@/lib/kinematics/translation";

export function CanvasPanel({ className }: { className?: string }) {
  const { physics, setPhysics, model, setModel, pose } = useStore();

  return (
    <div className={clsx("overflow-hidden", className)}>
      <div className="mx-3 mt-3 flex gap-3 justify-end">
        <Checkbox color="primary" disableAnimation isSelected={physics} onChange={(e) => setPhysics(e.target.checked)}>
          Physics
        </Checkbox>
        <Checkbox color="primary" disableAnimation isSelected={model} onChange={(e) => setModel(e.target.checked)}>
          Model
        </Checkbox>
      </div>

      <Canvas camera={{ position: [40, 30, 30] }}>
        <Suspense>
          <Stage adjustCamera={false} center={{ disable: true }} shadows={false}>
            <group position={solveBodyTranslation(pose)}>
              <group quaternion={new Quaternion().setFromEuler(solveBodyRotation(pose)).invert()}>
                <group position={solveBodyPosition(Pose.center())}>{!physics && <KinematicsRobot />}</group>
              </group>
            </group>
            <World debug={physics} paused={!physics} key={`world-${physics.toString()}-${model.toString()}`}>
              <group position={[0, 17, 0]} rotation={[degToRad(0), 0, degToRad(0)]}>
                {physics && <PhysicsRobot />}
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
