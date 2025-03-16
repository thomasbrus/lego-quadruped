import { Quaternion } from "three";
import { hipAnchors, hipAxes, kneeAnchors, shoulderAnchors, shoulderAxis, ankleAnchors } from "@/lib/kinematics/config";
import { hipAngleFromPercentage, shoulderAngleFromPercentage } from "@/lib/kinematics/utils";
import { useStore } from "@/store";
import { degToRad } from "three/src/math/MathUtils.js";
import { limbForwardKinematics } from "@/lib/kinematics/forward";
import { Joint } from "./joint";
import { Link } from "./link";
import { Model } from "./model";

function Body({ children }: { children?: (shoulderIndex: number) => React.ReactNode }) {
  return (
    <Joint type="start">
      <Link type="fixed" position={[shoulderAnchors[0].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, shoulderAnchors[0].z]}>
            {children?.(0)}
          </Link>
          <Link type="fixed" position={[0, 0, shoulderAnchors[1].z]}>
            {children?.(1)}
          </Link>
        </Joint>
      </Link>
      <Link type="fixed" position={[shoulderAnchors[2].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, shoulderAnchors[2].z]}>
            {children?.(2)}
          </Link>
          <Link type="fixed" position={[0, 0, shoulderAnchors[3].z]}>
            {children?.(3)}
          </Link>
        </Joint>
      </Link>
      <group position={[-7, -5.5, 7.75]} rotation={[0, degToRad(90), 0]}>
        <Model url="/models/quadruped_body.gltf" />
      </group>
    </Joint>
  );
}

function Shoulder({ index, children }: { index: number; children?: (hipIndex: number) => React.ReactNode }) {
  const { pose } = useStore();
  const limbPose = pose.limbPoses[index];
  const shoulderAngle = shoulderAngleFromPercentage(limbPose.shoulderAngle);
  const quaternion = new Quaternion().setFromAxisAngle(shoulderAxis, shoulderAngle);

  return (
    <Joint type="motor" quaternion={quaternion}>
      <Link type="fixed" position={[0, hipAnchors[0].y, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, hipAnchors[0].z]}>
            {children?.(0)}
          </Link>
          <Link type="fixed" position={[0, 0, hipAnchors[1].z]}>
            {children?.(1)}
          </Link>
        </Joint>
      </Link>
    </Joint>
  );
}

function Hip({ shoulderIndex, index, children }: { shoulderIndex: number; index: number; children?: React.ReactNode }) {
  const { pose } = useStore();
  const limbPose = pose.limbPoses[shoulderIndex];
  const hipAngles = [limbPose.leftHipAngle, limbPose.rightHipAngle];
  const hipAngle = degToRad(45) + hipAngleFromPercentage(hipAngles[index]);
  const quaternion = new Quaternion().setFromAxisAngle(hipAxes[index], hipAngle);

  return (
    <Joint type="motor" quaternion={quaternion}>
      <Link type="axle" position={[kneeAnchors[index].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, kneeAnchors[index].z]}>
            {children}
          </Link>
        </Joint>
      </Link>
    </Joint>
  );
}

function Knee({ shoulderIndex, index }: { shoulderIndex: number; index: number }) {
  // const { pose } = useStore();
  // const limbPose = pose.limbPoses[shoulderIndex];
  // const kneeAngles = solveKneeAngles(shoulderIndex, limbForwardKinematics(shoulderIndex, limbPose));

  return (
    <Joint type="revolute">
      <Link type="fixed" position={[ankleAnchors[index].x, 0, 0]}>
        {/* <Joint type="revolute">
          <Link type="fixed" position={[0, -Math.abs(ankleAnchors[index].y) + Math.abs(ankleAnchors[index].z), 0]}>
            <Link type="fixed" position={[0, -Math.abs(ankleAnchors[index].z), ankleAnchors[index].z]}>
              <Link type="fixed" position={[0, 0, ankleAnchors[index].z]} />
            </Link>
          </Link>
        </Joint> */}
      </Link>
    </Joint>
  );
}

function Ankle({ limbIndex }: { limbIndex: number }) {
  const { pose } = useStore();
  const limbPose = pose.limbPoses[limbIndex];
  const position = limbForwardKinematics(limbIndex, limbPose);

  return (
    <Joint type="end" position={position}>
      <Link type="axle" position={[2, 0, 0]}>
        <Joint type="end" />
      </Link>
    </Joint>
  );
}

export function KinematicsRobot() {
  return (
    <group>
      <Body>
        {(shoulderIndex) => (
          <Shoulder index={shoulderIndex}>
            {(hipIndex) => (
              <Hip shoulderIndex={shoulderIndex} index={hipIndex}>
                <Knee shoulderIndex={shoulderIndex} index={hipIndex} />
              </Hip>
            )}
          </Shoulder>
        )}
      </Body>
      <Ankle limbIndex={0} />
      <Ankle limbIndex={1} />
      <Ankle limbIndex={2} />
      <Ankle limbIndex={3} />
    </group>
  );
}
