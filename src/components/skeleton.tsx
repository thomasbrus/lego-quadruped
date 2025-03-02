import { useAnglesStore } from "@/store";
import { commonColors } from "@heroui/react";
import { useFrame } from "@react-three/fiber";
import { interactionGroups, RapierRigidBody, RigidBody, useRevoluteJoint } from "@react-three/rapier";
import { b } from "framer-motion/client";
import { useRef } from "react";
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
  type: "start" | "fixed" | "gear" | "revolute" | "end";
  name?: string;
  position: [number, number, number];
  rotation: [number, number, number];
  children?: React.ReactNode;
}

function Joint({ type, name, position, rotation, children }: JointProps) {
  const color = {
    start: commonColors.red[500],
    fixed: commonColors.zinc[500],
    gear: commonColors.green[500],
    revolute: commonColors.blue[500],
    end: commonColors.yellow[500],
  }[type];

  return (
    <mesh userData={{ isJoint: true, type }} name={name && `${name}-joint`} position={position} rotation={rotation}>
      <sphereGeometry args={[0.5, 32, 32]} />
      <meshStandardMaterial color={color} />
      {children}
    </mesh>
  );
}

function Body() {
  const dx = 13;

  return (
    <Bone type="start" name="body">
      <Bone type="fixed" name={`body-front`} position={[dx, 0, 0]} />
      <Bone type="fixed" name={`body-back`} position={[-dx, 0, 0]} />
    </Bone>
  );
}

interface ShoulderProps {
  side: "left" | "right";
  children?: React.ReactNode;
}

function Shoulder({ side }: ShoulderProps) {
  const z1 = { left: -10, right: 10 }[side];
  const z2 = { left: -3, right: 3 }[side];

  return (
    <Bone type="gear" name={`shoulder-${side}`} position={[0, 0, z1]}>
      <Bone type="fixed" position={[0, 0, z2]}>
        <Bone type="fixed" position={[0, -6, 0]} />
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
      <Bone type="fixed" position={[sign, 0, 0]}>
        {children}
      </Bone>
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
    <Bone type="revolute" name={`knee-${side}`} position={[0, -4, 0]} rotation={[sign * degToRad(angle), 0, 0]}>
      {children}
    </Bone>
  );
}

type AnkleOrientation = "left" | "right";

function Ankle({ side }: { side: AnkleOrientation }) {
  return (
    <Bone type="fixed" position={[0, -5, 0]}>
      <Bone type="end" name={`ankle-${side}`} position={[0, -2, { left: 2, right: -2 }[side]]}>
        <Bone type="end" position={[0, 0, { left: 2, right: -2 }[side]]} />
      </Bone>
    </Bone>
  );
}

export function Skeleton() {
  const collisionGroups = interactionGroups(1, 0);

  // const { shoulder, frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg } = useAnglesStore();
  const bodyRef = useRef<RapierRigidBody>(null);
  const frontLeftShoulderRef = useRef<RapierRigidBody>(null);
  const frontRightShoulderRef = useRef<RapierRigidBody>(null);
  const backLeftShoulderRef = useRef<RapierRigidBody>(null);
  const backRightShoulderRef = useRef<RapierRigidBody>(null);

  const frontBodyAnchor = new Vector3(13, 0, 0);
  const backBodyAnchor = new Vector3(-13, 0, 0);
  const shoulderAnchor = new Vector3(0, 0, 0);
  const rotationAxis = new Vector3(0, 0, 1);
  const shoulderRange = degToRad(360 * (12 / 60));

  const joint1 = useRevoluteJoint(bodyRef, frontLeftShoulderRef, [frontBodyAnchor, shoulderAnchor, rotationAxis]);
  const joint2 = useRevoluteJoint(bodyRef, frontRightShoulderRef, [frontBodyAnchor, shoulderAnchor, rotationAxis]);

  const joint3 = useRevoluteJoint(bodyRef, backLeftShoulderRef, [backBodyAnchor, shoulderAnchor, rotationAxis]);
  const joint4 = useRevoluteJoint(bodyRef, backRightShoulderRef, [backBodyAnchor, shoulderAnchor, rotationAxis]);

  useFrame(() => {
    joint1.current?.setLimits(-shoulderRange / 2, shoulderRange / 2);
    joint2.current?.setLimits(-shoulderRange / 2, shoulderRange / 2);
    joint3.current?.setLimits(-shoulderRange / 2, shoulderRange / 2);
    joint4.current?.setLimits(-shoulderRange / 2, shoulderRange / 2);
  });

  return (
    <group position={[0, 20, 0]}>
      <RigidBody collisionGroups={collisionGroups} ref={bodyRef}>
        <Body />
      </RigidBody>
      <RigidBody collisionGroups={collisionGroups} ref={frontLeftShoulderRef} position={frontBodyAnchor}>
        <Shoulder side="left" />
      </RigidBody>
      <RigidBody collisionGroups={collisionGroups} ref={frontRightShoulderRef} position={frontBodyAnchor}>
        <Shoulder side="right" />
      </RigidBody>
      <RigidBody collisionGroups={collisionGroups} ref={backLeftShoulderRef} position={backBodyAnchor}>
        <Shoulder side="left" />
      </RigidBody>
      <RigidBody collisionGroups={collisionGroups} ref={backRightShoulderRef} position={backBodyAnchor}>
        <Shoulder side="right" />
      </RigidBody>
    </group>
    // <Bone type="start" name="body">
    //   <Body direction="front">
    //     <Shoulder side="left" angle={shoulder.frontLeft}>
    //       <Leg leftHipAngle={frontLeftLeg.leftHipAngle} rightHipAngle={frontLeftLeg.rightHipAngle} />
    //     </Shoulder>
    //     <Shoulder side="right" angle={shoulder.frontRight}>
    //       <Leg leftHipAngle={frontRightLeg.leftHipAngle} rightHipAngle={frontRightLeg.rightHipAngle} />
    //     </Shoulder>
    //   </Body>
    //   <Body direction="back">
    //     <Shoulder side="left" angle={shoulder.backLeft}>
    //       <Leg leftHipAngle={backLeftLeg.leftHipAngle} rightHipAngle={backLeftLeg.rightHipAngle} />
    //     </Shoulder>
    //     <Shoulder side="right" angle={shoulder.backRight}>
    //       <Leg leftHipAngle={backRightLeg.leftHipAngle} rightHipAngle={backRightLeg.rightHipAngle} />
    //     </Shoulder>
    //   </Body>
    // </Bone>
  );
}
