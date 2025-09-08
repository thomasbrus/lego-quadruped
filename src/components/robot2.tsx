import { Euler, Quaternion, Vector3 } from "three";
import { useStore } from "@/store2";
import { degToRad } from "three/src/math/MathUtils.js";
import { Joint } from "./joint";
import { Link } from "./link";
import { solveBodyRotation } from "@/lib/kinematics/ground2";
import { endEffectorsCenter, forwardKinematics } from "@/lib/kinematics/forward2";
import { hipAbductionFrames, hipFlexionFrames, kneeFlexionFrames, legFrames } from "@/lib/kinematics/config2";
import { hipAbductionAngleFromPercentage, hipFlexionAngleFromPercentage, kneeFlexionAngleFromPercentage } from "@/lib/kinematics/utils2";

function Body() {
  return (
    <Joint type="start">
      <Link type="fixed" offset={legFrames[0].xOffset}>
        <Joint type="fixed">
          <Link type="fixed" offset={legFrames[0].zOffset}>
            {/* <Limb limbPose={limbPoses[0]} ShoulderComponent={LeftShoulder} /> */}
            <Leg index={0} />
          </Link>
          <Link type="fixed" offset={legFrames[1].zOffset}>
            {/* <Limb limbPose={limbPoses[1]} ShoulderComponent={RightShoulder} /> */}
            <Leg index={1} />
          </Link>
        </Joint>
      </Link>
      <Link type="fixed" offset={legFrames[2].xOffset}>
        <Joint type="fixed">
          <Link type="fixed" offset={legFrames[2].zOffset}>
            {/* <Limb limbPose={limbPoses[2]} ShoulderComponent={LeftShoulder} /> */}
            <Leg index={2} />
          </Link>
          <Link type="fixed" offset={legFrames[3].zOffset}>
            {/* <Limb limbPose={limbPoses[3]} ShoulderComponent={RightShoulder} /> */}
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
      <Link type="fixed" offset={hipAbductionFrame.offset}>
        {children}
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

// function Limb({ ShoulderComponent, limbPose }: { ShoulderComponent: typeof LeftShoulder | typeof RightShoulder; limbPose: LimbPose }) {
//   return (
//     <ShoulderComponent angle={shoulderAngleFromPercentage(limbPose.shoulderAngle)}>
//       <group position={hipAnchors[0]}>
//         <LeftHip angle={hipAngleFromPercentage(limbPose.leftHipAngle)} />
//       </group>
//       <group position={hipAnchors[1]}>
//         <RightHip angle={hipAngleFromPercentage(limbPose.rightHipAngle)} />
//       </group>
//       <group position={shoulderKneePosition(0, limbPose.leftHipAngle)}>
//         <LeftKnee anklePosition={shoulderAnklePosition(limbPose).sub(shoulderKneePosition(0, limbPose.leftHipAngle))} />
//       </group>
//       <group position={shoulderKneePosition(1, limbPose.rightHipAngle)}>
//         <RightKnee anklePosition={shoulderAnklePosition(limbPose).sub(shoulderKneePosition(1, limbPose.rightHipAngle))} />
//       </group>
//       <group position={shoulderAnklePosition(limbPose)}>
//         <Ankle />
//       </group>
//     </ShoulderComponent>
//   );
// }

// function Shoulder({
//   angle,

//   children,
// }: {
//   angle: number;
//   model: { position: Vector3; rotation: Euler };
//   children?: React.ReactNode;
// }) {
//   const quaternion = new Quaternion().setFromAxisAngle(shoulderAxis, angle);

//   return (
//     <Joint type="motor" quaternion={quaternion}>
//       <Link type="fixed" position={[0, hipAnchors[0].y, 0]}>
//         <Joint type="fixed">
//           <Link type="fixed" position={[0, 0, hipAnchors[0].z]} />
//           <Link type="fixed" position={[0, 0, hipAnchors[1].z]} />
//         </Joint>
//       </Link>

//       {children}
//     </Joint>
//   );
// }

// function LeftShoulder({ angle, children }: { angle: number; children?: React.ReactNode }) {
//   return (
//     <Shoulder angle={angle} model={{ position: new Vector3(0.5, -6.5, 0.5), rotation: new Euler(degToRad(0), degToRad(-90), degToRad(0)) }}>
//       {children}
//     </Shoulder>
//   );
// }

// function RightShoulder({ angle, children }: { angle: number; children?: React.ReactNode }) {
//   return (
//     <Shoulder
//       angle={angle}
//       model={{ position: new Vector3(-0.5, -6.5, -0.5), rotation: new Euler(degToRad(0), degToRad(90), degToRad(0)) }}
//     >
//       {children}
//     </Shoulder>
//   );
// }

// function Hip({
//   axis,
//   angle,
//   kneeAnchor,
//   children,
// }: {
//   axis: Vector3;
//   angle: number;
//   kneeAnchor: Vector3;

//   children?: React.ReactNode;
// }) {
//   const quaternion = new Quaternion().setFromAxisAngle(axis, degToRad(45) + angle);

//   return (
//     <Joint type="motor" quaternion={quaternion}>
//       <Link type="axle" position={[kneeAnchor.x, 0, 0]}>
//         <Joint type="fixed">
//           <Link type="fixed" position={[0, 0, kneeAnchor.z]} />
//         </Joint>
//       </Link>

//       {children}
//     </Joint>
//   );
// }

// function LeftHip({ angle }: { angle: number }) {
//   return <Hip axis={hipAxes[0]} angle={angle} kneeAnchor={kneeAnchors[0]} />;
// }

// function RightHip({ angle }: { angle: number }) {
//   return <Hip axis={hipAxes[1]} angle={angle} kneeAnchor={kneeAnchors[1]} />;
// }

// function Knee({ ankleAnchor, anklePosition }: { ankleAnchor: Vector3; anklePosition: Vector3 }) {
//   return (
//     <Joint type="revolute">
//       <Link type="fixed" position={[ankleAnchor.x, 0, 0]}>
//         <Joint type="revolute">
//           <Link type="fixed" position={anklePosition.toArray()} />
//         </Joint>
//       </Link>
//     </Joint>
//   );
// }

// function LeftKnee({ anklePosition }: { anklePosition: Vector3 }) {
//   const ankleAnchor = ankleAnchors[0];

//   return <Knee ankleAnchor={ankleAnchor} anklePosition={anklePosition.sub(new Vector3(ankleAnchor.x, 0, 0))} />;
// }
// function RightKnee({ anklePosition }: { anklePosition: Vector3 }) {
//   const ankleAnchor = ankleAnchors[1];

//   return <Knee ankleAnchor={ankleAnchor} anklePosition={anklePosition.sub(new Vector3(ankleAnchor.x, 0, 0))} />;
// }

// function Ankle() {
//   return (
//     <Joint type="end" position={[-1, 0, 0]}>
//       <Link type="axle" position={[2, 0, 0]}>
//         <Joint type="end" />
//       </Link>
//     </Joint>
//   );
// }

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
