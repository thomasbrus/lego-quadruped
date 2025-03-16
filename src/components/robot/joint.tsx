import { useStore } from "@/store";
import { commonColors } from "@heroui/react";
import { Quaternion, Vector3 } from "three";

interface JointProps {
  type: "start" | "fixed" | "motor" | "revolute" | "end";
  position?: Vector3;
  quaternion?: Quaternion;
  children?: React.ReactNode;
}

export function Joint({ type, position, quaternion, children }: JointProps) {
  const { model } = useStore();

  const color = {
    start: commonColors.red[500],
    fixed: commonColors.zinc[500],
    motor: commonColors.green[500],
    revolute: commonColors.blue[500],
    end: commonColors.yellow[500],
  }[type];

  return (
    <mesh position={position} quaternion={quaternion}>
      {!model && <sphereGeometry args={[0.5, 32, 32]} />}
      {!model && <meshStandardMaterial color={color} />}
      {children}
    </mesh>
  );
}
