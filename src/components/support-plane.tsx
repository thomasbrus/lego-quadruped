import { Line } from "@react-three/drei";
import { useStore } from "@/store";
import { commonColors } from "@heroui/react";
import { forwardKinematics } from "@/lib/kinematics/forward";
import { solveBodyRotation } from "@/lib/kinematics/support";
import { Matrix4 } from "three";

export function SupportPlane() {
  const { pose } = useStore();

  const epsilon = 0.25;
  const endEffectors = forwardKinematics(pose);

  const bodyRotation = solveBodyRotation(pose);
  const inverseRotationMatrix = new Matrix4().makeRotationFromEuler(bodyRotation).invert();

  const worldEndEffectors = endEffectors.map((point) => point.clone().applyMatrix4(inverseRotationMatrix));
  const lowestY = Math.min(...worldEndEffectors.map((point) => point.y));

  const supportingEndEffectors = [0, 1, 3, 2]
    .filter((index) => Math.abs(worldEndEffectors[index].y - lowestY) <= epsilon)
    .map((index) => endEffectors[index]);

  if (supportingEndEffectors.length > 2) supportingEndEffectors.push(supportingEndEffectors[0]);

  return <Line points={supportingEndEffectors} color={commonColors.yellow[700]} lineWidth={2} dashed />;
}
