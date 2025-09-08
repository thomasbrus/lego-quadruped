import { commonColors } from "@heroui/react";
import { Quaternion, Vector3 } from "three";

export interface LinkProps {
  type: "fixed" | "axle";
  offset: Vector3;
  children?: React.ReactNode;
}

export function Link({ type, offset, children }: LinkProps) {
  const length = offset.length();
  const midpoint = new Vector3().addVectors(new Vector3(0, 0, 0), offset).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), offset.clone().normalize());
  const color = { fixed: commonColors.zinc[500], axle: commonColors.yellow[500] }[type];

  return (
    <group>
      <mesh position={midpoint} quaternion={quaternion}>
        <cylinderGeometry args={[0.1, 0.2, length, 32]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <group position={offset}>{children}</group>
    </group>
  );
}
