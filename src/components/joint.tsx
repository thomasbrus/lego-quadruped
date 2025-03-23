import { useStore } from "@/store";
import { commonColors } from "@heroui/react";
import { BallCollider } from "@react-three/rapier";
import { Quaternion } from "three";
import { robotCollisionGroups } from "./world";

export interface JointProps {
  type: "start" | "fixed" | "motor" | "revolute" | "end";
  position?: [number, number, number];
  quaternion?: Quaternion;
  children?: React.ReactNode;
}

export function Joint({ type, position, quaternion, children }: JointProps) {
  const { renderMode, simulationType } = useStore();

  const color = {
    start: commonColors.red[500],
    fixed: commonColors.zinc[500],
    motor: commonColors.green[500],
    revolute: commonColors.blue[500],
    end: commonColors.yellow[500],
  }[type];

  return (
    <mesh position={position} quaternion={quaternion}>
      {renderMode == "skeleton" && <sphereGeometry args={[0.5, 32, 32]} />}
      {renderMode == "skeleton" && <meshStandardMaterial color={color} />}
      {simulationType == "dynamic" && <BallCollider args={[0.5]} collisionGroups={robotCollisionGroups} />}
      {children}
    </mesh>
  );
}
