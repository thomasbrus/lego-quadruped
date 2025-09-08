import { Pose } from "@/lib/poses/pose2";
import { Vector3 } from "three";
import { forwardKinematics } from "./forward2";

export function solveBodyPosition(pose: Pose): Vector3 {
  return new Vector3().sub(findCenter(forwardKinematics(pose)));
}

function findCenter(points: Vector3[]): Vector3 {
  return points.reduce((acc, point) => acc.add(point), new Vector3()).divideScalar(points.length);
}
