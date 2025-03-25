import { Euler, Quaternion, Vector3 } from "three";
import { hipAnchors, hipAxes, kneeAnchors, shoulderAnchors, shoulderAxis, ankleAnchors } from "@/lib/kinematics/config";
import { hipAngleFromPercentage, shoulderAngleFromPercentage } from "@/lib/kinematics/utils";
import { useStore } from "@/store";
import { degToRad } from "three/src/math/MathUtils.js";
import { shoulderAnklePosition, shoulderKneePosition } from "@/lib/kinematics/forward";
import { Joint } from "./joint";
import { Link } from "./link";
import { Model } from "./model";
import { LimbPose } from "@/lib/poses/limb-pose";
import { Pose } from "@/lib/poses/pose";
import { solveBodyPosition } from "@/lib/kinematics/position";
import { solveBodyRotation, solveBodyTranslation } from "@/lib/kinematics/ground";

function Body() {
  const { pose } = useStore();
  const limbPoses = pose.limbPoses;

  return (
    <Joint type="start">
      <Link type="fixed" position={[shoulderAnchors[0].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, shoulderAnchors[0].z]}>
            <Limb limbPose={limbPoses[0]} ShoulderComponent={LeftShoulder} />
          </Link>
          <Link type="fixed" position={[0, 0, shoulderAnchors[1].z]}>
            <Limb limbPose={limbPoses[1]} ShoulderComponent={RightShoulder} />
          </Link>
        </Joint>
      </Link>
      <Link type="fixed" position={[shoulderAnchors[2].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, shoulderAnchors[2].z]}>
            <Limb limbPose={limbPoses[2]} ShoulderComponent={LeftShoulder} />
          </Link>
          <Link type="fixed" position={[0, 0, shoulderAnchors[3].z]}>
            <Limb limbPose={limbPoses[3]} ShoulderComponent={RightShoulder} />
          </Link>
        </Joint>
      </Link>
      <group position={[-7, -5.5, 7.75]} rotation={[0, degToRad(90), 0]}>
        <Model url="/models/quadruped_body.gltf" />
      </group>
    </Joint>
  );
}

function Limb({ ShoulderComponent, limbPose }: { ShoulderComponent: typeof LeftShoulder | typeof RightShoulder; limbPose: LimbPose }) {
  return (
    <ShoulderComponent angle={shoulderAngleFromPercentage(limbPose.shoulderAngle)}>
      <group position={hipAnchors[0]}>
        <LeftHip angle={hipAngleFromPercentage(limbPose.leftHipAngle)} />
      </group>
      <group position={hipAnchors[1]}>
        <RightHip angle={hipAngleFromPercentage(limbPose.rightHipAngle)} />
      </group>
      <group position={shoulderKneePosition(0, limbPose.leftHipAngle)}>
        <LeftKnee anklePosition={shoulderAnklePosition(limbPose).sub(shoulderKneePosition(0, limbPose.leftHipAngle))} />
      </group>
      <group position={shoulderKneePosition(1, limbPose.rightHipAngle)}>
        <RightKnee anklePosition={shoulderAnklePosition(limbPose).sub(shoulderKneePosition(1, limbPose.rightHipAngle))} />
      </group>
      <group position={shoulderAnklePosition(limbPose)}>
        <Ankle />
      </group>
    </ShoulderComponent>
  );
}

function Shoulder({
  angle,
  model,
  children,
}: {
  angle: number;
  model: { position: Vector3; rotation: Euler };
  children?: React.ReactNode;
}) {
  const quaternion = new Quaternion().setFromAxisAngle(shoulderAxis, angle);

  return (
    <Joint type="motor" quaternion={quaternion}>
      <Link type="fixed" position={[0, hipAnchors[0].y, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, hipAnchors[0].z]} />
          <Link type="fixed" position={[0, 0, hipAnchors[1].z]} />
        </Joint>
      </Link>
      <group position={model.position} rotation={model.rotation}>
        <Model url="/models/quadruped_shoulder.gltf" />
      </group>
      {children}
    </Joint>
  );
}

function LeftShoulder({ angle, children }: { angle: number; children?: React.ReactNode }) {
  return (
    <Shoulder angle={angle} model={{ position: new Vector3(0.5, -6.5, 0.5), rotation: new Euler(degToRad(0), degToRad(-90), degToRad(0)) }}>
      {children}
    </Shoulder>
  );
}

function RightShoulder({ angle, children }: { angle: number; children?: React.ReactNode }) {
  return (
    <Shoulder
      angle={angle}
      model={{ position: new Vector3(-0.5, -6.5, -0.5), rotation: new Euler(degToRad(0), degToRad(90), degToRad(0)) }}
    >
      {children}
    </Shoulder>
  );
}

function Hip({
  axis,
  angle,
  kneeAnchor,
  model,
  children,
}: {
  axis: Vector3;
  angle: number;
  kneeAnchor: Vector3;
  model: { position: Vector3; rotation: Euler };
  children?: React.ReactNode;
}) {
  const quaternion = new Quaternion().setFromAxisAngle(axis, degToRad(45) + angle);

  return (
    <Joint type="motor" quaternion={quaternion}>
      <Link type="axle" position={[kneeAnchor.x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, kneeAnchor.z]} />
        </Joint>
      </Link>
      <group position={model.position} rotation={model.rotation}>
        <Model url="/models/quadruped_hip.gltf" />
      </group>
      {children}
    </Joint>
  );
}

function LeftHip({ angle }: { angle: number }) {
  return (
    <Hip
      axis={hipAxes[0]}
      angle={angle}
      kneeAnchor={kneeAnchors[0]}
      model={{ position: new Vector3(-4.5, -1.5, 1.5), rotation: new Euler(degToRad(0), degToRad(180), degToRad(0)) }}
    />
  );
}

function RightHip({ angle }: { angle: number }) {
  return (
    <Hip
      axis={hipAxes[1]}
      angle={angle}
      kneeAnchor={kneeAnchors[1]}
      model={{ position: new Vector3(4.5, -1.5, -1.5), rotation: new Euler() }}
    />
  );
}

function Knee({
  ankleAnchor,
  anklePosition,
  model,
}: {
  ankleAnchor: Vector3;
  anklePosition: Vector3;
  model: { position: Vector3; rotation: Euler };
}) {
  return (
    <Joint type="revolute">
      <Link type="fixed" position={[ankleAnchor.x, 0, 0]}>
        <Joint type="revolute">
          <Link type="fixed" position={anklePosition.toArray()} />
        </Joint>
      </Link>
      <group position={model.position} rotation={model.rotation}>
        <KneeModel />
      </group>
    </Joint>
  );
}

function KneeModel() {
  return (
    <group position={[0, -2.45, 2.5]} rotation={[degToRad(0), degToRad(0), degToRad(0)]}>
      <Model url="/models/quadruped_knee.gltf" />
    </group>
  );
}

function LeftKnee({ anklePosition }: { anklePosition: Vector3 }) {
  const ankleAnchor = ankleAnchors[0];
  const angle = Math.atan2(-anklePosition.y, anklePosition.z);
  const anchorAngle = Math.atan2(ankleAnchor.z, -ankleAnchor.y);

  return (
    <Knee
      ankleAnchor={ankleAnchor}
      anklePosition={anklePosition.sub(new Vector3(ankleAnchor.x, 0, 0))}
      model={{ position: new Vector3(1.5, 0, 0), rotation: new Euler(angle + anchorAngle, 0, 0) }}
    />
  );
}
function RightKnee({ anklePosition }: { anklePosition: Vector3 }) {
  const ankleAnchor = ankleAnchors[1];
  const angle = Math.atan2(anklePosition.y, -anklePosition.z);
  const anchorAngle = Math.atan2(ankleAnchor.z, -ankleAnchor.y);

  return (
    <Knee
      ankleAnchor={ankleAnchor}
      anklePosition={anklePosition.sub(new Vector3(ankleAnchor.x, 0, 0))}
      model={{ position: new Vector3(-1.5, 0, 0), rotation: new Euler(angle + anchorAngle, degToRad(180), 0) }}
    />
  );
}

function Ankle() {
  return (
    <Joint type="end" position={[-1, 0, 0]}>
      <Link type="axle" position={[2, 0, 0]}>
        <Joint type="end" />
      </Link>
    </Joint>
  );
}

function KinematicRobot({ children }: { children?: React.ReactNode }) {
  const { pose } = useStore();

  return (
    <group position={solveBodyPosition(Pose.center())}>
      <group quaternion={new Quaternion().setFromEuler(solveBodyRotation(pose)).invert()}>
        <group position={solveBodyTranslation(pose)}>
          <Body />
          {children}
        </group>
      </group>
    </group>
  );

  // return (
  //   <group position={solveBodyPosition(Pose.center()).add(solveBodyTranslation(pose))}>
  //     <group quaternion={new Quaternion().setFromEuler(solveBodyRotation(pose)).invert()}>
  //       <Body />
  //       {children}
  //     </group>
  //   </group>
  // );
}

export function Robot({ children }: { children?: React.ReactNode }) {
  return <KinematicRobot>{children}</KinematicRobot>;
}
