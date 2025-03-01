import { useAnglesStore } from "@/store";
import { commonColors } from "@heroui/react";
import { Group, Object3DEventMap, Quaternion, Vector3 } from "three";
import { degToRad } from "three/src/math/MathUtils.js";

export type GroupRef = React.Ref<Group<Object3DEventMap> | null>;

interface BoneProps {
  name?: string;
  type: JointProps["type"];
  position?: JointProps["position"];
  rotation?: JointProps["rotation"];
  children?: React.ReactNode;
  ref?: GroupRef;
}

const Bone = function Bone({ type, name, position = [0, 0, 0], rotation = [0, 0, 0], children, ref }: BoneProps) {
  return (
    <group name={name} ref={ref}>
      <Link name={name} vector={new Vector3(...position)} />
      <Joint type={type} name={name} position={position} rotation={rotation}>
        {children}
      </Joint>
    </group>
  );
};

interface LinkProps {
  name?: string;
  vector: Vector3;
}

function Link({ name, vector }: LinkProps) {
  const direction = new Vector3().subVectors(vector, new Vector3(0, 0, 0));
  const length = direction.length();
  const midpoint = new Vector3().addVectors(new Vector3(0, 0, 0), vector).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize());

  return (
    <mesh name={name && `${name}-link`} position={midpoint} quaternion={quaternion}>
      <cylinderGeometry args={[0.1, 0.2, length, 32]} />
      <meshStandardMaterial color={commonColors.white} />
    </mesh>
  );
}

interface JointProps {
  type: "ball" | "locked" | "gear" | "hinge" | "final";
  name?: string;
  position: [number, number, number];
  rotation: [number, number, number];
  children?: React.ReactNode;
}

function Joint({ type, name, position, rotation, children }: JointProps) {
  const color = {
    ball: commonColors.red[500],
    locked: commonColors.zinc[500],
    gear: commonColors.green[500],
    hinge: commonColors.blue[500],
    final: commonColors.yellow[500],
  }[type];

  return (
    <mesh userData={{ isJoint: true, type }} name={name && `${name}-joint`} position={position} rotation={rotation}>
      <sphereGeometry args={[0.5, 32, 32]} />
      <meshStandardMaterial color={color} />
      {children}
    </mesh>
  );
}

interface BodyProps {
  direction: "front" | "back";
  children?: React.ReactNode;
}

function Body({ direction, children }: BodyProps) {
  const x = { front: 13, back: -13 }[direction];

  return (
    <Bone type="locked" name={`body-${direction}`} position={[x, 0, 0]}>
      {children}
    </Bone>
  );
}

interface ShoulderProps {
  side: "left" | "right";
  angle: number;
  children?: React.ReactNode;
}

function Shoulder({ side, angle, children }: ShoulderProps) {
  const z1 = { left: -10, right: 10 }[side];
  const z2 = { left: -3, right: 3 }[side];

  return (
    <Bone type="gear" name={`shoulder-${side}`} position={[0, 0, z1]} rotation={[0, 0, angle]}>
      <Bone type="locked" position={[0, 0, z2]}>
        <Bone type="locked" position={[0, -6, 0]} rotation={[0, 0, angle]}>
          {children}
        </Bone>
      </Bone>
    </Bone>
  );
}

interface LegProps {
  leftHipAngle: number;
  rightHipAngle: number;
}

function Leg({ leftHipAngle, rightHipAngle }: LegProps) {
  return (
    <>
      <Hip side="left" angle={leftHipAngle}>
        <Knee side="left">
          <Ankle side="left" />
        </Knee>
      </Hip>
      <Hip side="right" angle={rightHipAngle}>
        <Knee side="right">
          <Ankle side="right" />
        </Knee>
      </Hip>
    </>
  );
}

interface HipProps {
  side: "left" | "right";
  angle: number;
  children?: React.ReactNode;
}

function Hip({ side, angle, children }: HipProps) {
  const z = { left: -2, right: 2 }[side];
  const sign = { left: 1, right: -1 }[side];
  const initialAngle = degToRad(0);

  return (
    <Bone type="gear" name={`hip-${side}`} position={[0, 0, z]} rotation={[sign * (initialAngle + angle), 0, 0]}>
      {children}
    </Bone>
  );
}

interface KneeProps {
  side: "left" | "right";
  angle?: number;
  children?: React.ReactNode;
}

function Knee({ side, angle = 0, children }: KneeProps) {
  // TODO: Derive knee angle automatically from hip angles
  const sign = { left: 1, right: -1 }[side];

  return (
    <Bone type="hinge" name={`knee-${side}`} position={[0, -4, 0]} rotation={[sign * degToRad(angle), 0, 0]}>
      {children}
    </Bone>
  );
}

type AnkleOrientation = "left" | "right";

function Ankle({ side }: { side: AnkleOrientation }) {
  return (
    <Bone type="locked" position={[0, -5, 0]}>
      <Bone type="final" name={`ankle-${side}`} position={[0, -2, { left: 2, right: -2 }[side]]}>
        <Bone type="final" position={[0, 0, { left: 2, right: -2 }[side]]} />
      </Bone>
    </Bone>
  );
}

export function Skeleton({ ref }: { ref?: GroupRef }) {
  const { shoulder, frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg } = useAnglesStore();

  return (
    <Bone type="ball" name="body" ref={ref}>
      <Body direction="front">
        <Shoulder side="left" angle={shoulder.frontLeft}>
          <Leg leftHipAngle={frontLeftLeg.leftHipAngle} rightHipAngle={frontLeftLeg.rightHipAngle} />
        </Shoulder>
        <Shoulder side="right" angle={shoulder.frontRight}>
          <Leg leftHipAngle={frontRightLeg.leftHipAngle} rightHipAngle={frontRightLeg.rightHipAngle} />
        </Shoulder>
      </Body>
      <Body direction="back">
        <Shoulder side="left" angle={shoulder.backLeft}>
          <Leg leftHipAngle={backLeftLeg.leftHipAngle} rightHipAngle={backLeftLeg.rightHipAngle} />
        </Shoulder>
        <Shoulder side="right" angle={shoulder.backRight}>
          <Leg leftHipAngle={backRightLeg.leftHipAngle} rightHipAngle={backRightLeg.rightHipAngle} />
        </Shoulder>
      </Body>
    </Bone>
  );
}
