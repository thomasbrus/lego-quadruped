import { interactionGroups } from "@react-three/rapier";
import { useStore } from "@/store";
import { commonColors } from "@heroui/react";
import { BallCollider, CylinderCollider } from "@react-three/rapier";
import { Quaternion, Vector3 } from "three";

export const floorCollisionGroups = interactionGroups(0, 1);
export const robotCollisionGroups = interactionGroups(1, 0);

interface JointProps {
  type: "start" | "fixed" | "motor" | "revolute" | "end";
  children?: React.ReactNode;
}

export function Joint({ type, children }: JointProps) {
  const { model, physics } = useStore();

  const color = {
    start: commonColors.red[500],
    fixed: commonColors.zinc[500],
    motor: commonColors.green[500],
    revolute: commonColors.blue[500],
    end: commonColors.yellow[500],
  }[type];

  return (
    <mesh>
      {!model && <sphereGeometry args={[0.5, 32, 32]} />}
      {!model && <meshStandardMaterial color={color} />}
      {type !== "end" && physics && <BallCollider args={[0.5]} collisionGroups={robotCollisionGroups} />}
      {children}
    </mesh>
  );
}

interface LinkProps {
  type: "fixed" | "axle";
  position: [number, number, number];
  children?: React.ReactNode;
}

export function Link({ type, position, children }: LinkProps) {
  const { model, physics } = useStore();
  const vector = new Vector3(...position);
  const length = vector.length();
  const midpoint = new Vector3().addVectors(new Vector3(0, 0, 0), vector).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vector.clone().normalize());
  const color = { fixed: commonColors.zinc[500], axle: commonColors.yellow[500] }[type];

  return (
    <group>
      <mesh position={midpoint} quaternion={quaternion}>
        {!model && <cylinderGeometry args={[0.1, 0.2, length, 32]} />}
        {!model && <meshStandardMaterial color={color} />}
        {physics && <CylinderCollider args={[length / 2, 0.2]} collisionGroups={robotCollisionGroups} />}
        <group position={[0, length / 2, 0]}></group>
      </mesh>
      <group position={position}>{children}</group>
    </group>
  );
}
