import { useStore } from "@/store";
import { commonColors } from "@heroui/react";
import { Quaternion, Vector3 } from "three";
import { robotCollisionGroups } from "./world";
import { CylinderCollider } from "@react-three/rapier";

export interface LinkProps {
  type: "fixed" | "axle";
  position: [number, number, number];
  children?: React.ReactNode;
}

export function Link({ type, position, children }: LinkProps) {
  const { renderMode, simulationType } = useStore();
  const vector = new Vector3(...position);
  const length = vector.length();
  const midpoint = new Vector3().addVectors(new Vector3(0, 0, 0), vector).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vector.clone().normalize());
  const color = { fixed: commonColors.zinc[500], axle: commonColors.yellow[500] }[type];

  return (
    <group>
      <mesh position={midpoint} quaternion={quaternion}>
        {renderMode == "skeleton" && <cylinderGeometry args={[0.1, 0.2, length, 32]} />}
        {renderMode == "skeleton" && <meshStandardMaterial color={color} />}
        {simulationType == "dynamic" && <CylinderCollider args={[length / 2, 0.2]} collisionGroups={robotCollisionGroups} />}
      </mesh>
      <group position={position}>{children}</group>
    </group>
  );
}
