import { Quaternion } from "three";
import { useStore } from "@/store";
import { Joint } from "./joint";
import { Link } from "./link";
import { solveBodyRotation } from "@/lib/kinematics/support";
import { hipAbductionFrames, hipFlexionFrames, kneeFlexionFrames, legFrames } from "@/lib/kinematics/config";
import { hipAbductionAngleFromPercentage, hipFlexionAngleFromPercentage, kneeFlexionAngleFromPercentage } from "@/lib/kinematics/utils";
import { endEffectorsCenter, forwardKinematics } from "@/lib/kinematics/forward";

function Body() {
  return (
    <Joint type="start">
      <Link type="fixed" offset={legFrames[0].xOffset}>
        <Joint type="fixed">
          <Link type="fixed" offset={legFrames[0].zOffset}>
            <Leg index={0} />
          </Link>
          <Link type="fixed" offset={legFrames[1].zOffset}>
            <Leg index={1} />
          </Link>
        </Joint>
      </Link>
      <Link type="fixed" offset={legFrames[2].xOffset}>
        <Joint type="fixed">
          <Link type="fixed" offset={legFrames[2].zOffset}>
            <Leg index={2} />
          </Link>
          <Link type="fixed" offset={legFrames[3].zOffset}>
            <Leg index={3} />
          </Link>
        </Joint>
      </Link>
    </Joint>
  );
}

function Leg({ index }: { index: number }) {
  return (
    <HipAbduction index={index}>
      <HipFlexion index={index}>
        <KneeFlexion index={index}>
          <Foot />
        </KneeFlexion>
      </HipFlexion>
    </HipAbduction>
  );
}

function HipAbduction({ index, children }: { index: number; children?: React.ReactNode }) {
  const hipAbductionFrame = hipAbductionFrames[index];
  const legPose = useStore((state) => state.pose.legPoses[index]);
  const angle = hipAbductionAngleFromPercentage(legPose.hipAbductionAngle);

  return (
    <Joint type="motor" quaternion={hipAbductionFrame.withRelativeAngle(angle).toQuaternion()}>
      <Link type="fixed" offset={hipAbductionFrame.yOffset}>
        <Link type="fixed" offset={hipAbductionFrame.xOffset}>
          {children}
        </Link>
      </Link>
    </Joint>
  );
}

function HipFlexion({ index, children }: { index: number; children?: React.ReactNode }) {
  const hipFlexionFrame = hipFlexionFrames[index];
  const legPose = useStore((state) => state.pose.legPoses[index]);
  const angle = hipFlexionAngleFromPercentage(legPose.hipFlexionAngle);

  return (
    <Joint type="motor" quaternion={hipFlexionFrame.withRelativeAngle(angle).toQuaternion()}>
      <Link type="fixed" offset={hipFlexionFrame.offset}>
        {children}
      </Link>
    </Joint>
  );
}

function KneeFlexion({ index, children }: { index: number; children?: React.ReactNode }) {
  const kneeFlexionFrame = kneeFlexionFrames[index];
  const legPose = useStore((state) => state.pose.legPoses[index]);
  const angle = kneeFlexionAngleFromPercentage(legPose.kneeFlexionAngle);

  return (
    <Joint type="motor" quaternion={kneeFlexionFrame.withRelativeAngle(angle).toQuaternion()}>
      <Link type="fixed" offset={kneeFlexionFrame.offset}>
        {children}
      </Link>
    </Joint>
  );
}

function Foot() {
  return <Joint type="end" />;
}

function KinematicRobot({ children }: { children?: React.ReactNode }) {
  const { pose } = useStore();
  const center = endEffectorsCenter(forwardKinematics(pose));

  return (
    <group>
      <group quaternion={new Quaternion().setFromEuler(solveBodyRotation(pose)).invert()}>
        <group position={center.negate()}>
          <Body />
          {children}
        </group>
      </group>
    </group>
  );
}

export function Robot({ children }: { children?: React.ReactNode }) {
  return <KinematicRobot>{children}</KinematicRobot>;
}
