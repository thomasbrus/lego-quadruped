import {
  ankleAxes,
  hipAnchors,
  hipAxes,
  kneeAnchors,
  kneeAxes,
  shoulderAnchors,
  shoulderAxis,
  zeroAnchor,
  hipRange,
  shoulderRange,
  ankleAnchors,
} from "@/lib/kinematics/config";
import { hipAngleFromPercentage, shoulderAngleFromPercentage } from "@/lib/kinematics/utils";
import { useStore } from "@/store";
import { useFrame, useLoader } from "@react-three/fiber";
import { RapierRigidBody, RigidBody, useFixedJoint, useRevoluteJoint } from "@react-three/rapier";
import { createRef, RefObject, useMemo, useRef } from "react";
import { Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/Addons.js";
import { degToRad } from "three/src/math/MathUtils.js";
import { interactionGroups } from "@react-three/rapier";
import { commonColors } from "@heroui/react";
import { BallCollider, CylinderCollider } from "@react-three/rapier";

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
    <mesh position={midpoint} quaternion={quaternion}>
      {!model && <cylinderGeometry args={[0.1, 0.2, length, 32]} />}
      {!model && <meshStandardMaterial color={color} />}
      {physics && <CylinderCollider args={[length / 2, 0.2]} collisionGroups={robotCollisionGroups} />}
      <group position={[0, length / 2, 0]}>{children}</group>
    </mesh>
  );
}

function Body() {
  return (
    <Joint type="start">
      <Link type="fixed" position={[shoulderAnchors[0].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, shoulderAnchors[0].z]} />
          <Link type="fixed" position={[0, 0, shoulderAnchors[1].z]} />
        </Joint>
      </Link>
      <Link type="fixed" position={[shoulderAnchors[2].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, shoulderAnchors[2].z]} />
          <Link type="fixed" position={[0, 0, shoulderAnchors[3].z]} />
        </Joint>
      </Link>
      <group position={[-7, -5.5, 7.75]} rotation={[0, degToRad(90), 0]}>
        <Model url="/models/quadruped_body.gltf" />
      </group>
    </Joint>
  );
}

function Shoulder({ children }: { children?: React.ReactNode }) {
  return (
    <Joint type="motor">
      <Link type="fixed" position={[0, hipAnchors[0].y, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, hipAnchors[0].z]} />
          <Link type="fixed" position={[0, 0, hipAnchors[1].z]} />
        </Joint>
        {children}
      </Link>
    </Joint>
  );
}

function LeftShoulder() {
  return (
    <Shoulder>
      <group position={[-0.5, 1.5, 0.5]} rotation={[0, degToRad(90), degToRad(180)]}>
        <Model url="/models/quadruped_shoulder.gltf" />
      </group>
    </Shoulder>
  );
}

function RightShoulder() {
  return (
    <Shoulder>
      <group position={[0.5, 1.5, -0.5]} rotation={[0, degToRad(-90), degToRad(180)]}>
        <Model url="/models/quadruped_shoulder.gltf" />
      </group>
    </Shoulder>
  );
}

function Hip() {
  return (
    <Joint type="motor">
      <Link type="axle" position={[kneeAnchors[0].x, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, kneeAnchors[0].z]}>
            <group position={[-1.6, -5.5, 2.5]} rotation={[degToRad(-90), 0, degToRad(-90)]}>
              <Model url="/models/quadruped_hip.gltf" />
            </group>
          </Link>
        </Joint>
      </Link>
    </Joint>
  );
}

function Knee() {
  return (
    <Joint type="revolute">
      <Link type="fixed" position={[ankleAnchors[0].x, 0, 0]}>
        <Joint type="revolute">
          <Link type="fixed" position={[-ankleAnchors[0].y - ankleAnchors[0].z, 0, 0]}>
            <Link type="fixed" position={[0, ankleAnchors[0].z, ankleAnchors[0].z]}>
              <Link type="fixed" position={[0, Math.sqrt(ankleAnchors[0].z), Math.sqrt(ankleAnchors[0].z)]} />
            </Link>
          </Link>
        </Joint>
      </Link>
      <group position={[-4.5, -7.5, -1.5]} rotation={[degToRad(0), degToRad(90), degToRad(0)]}>
        <Model url="/models/quadruped_knee.gltf" />
      </group>
    </Joint>
  );
}

function Ankle() {
  return (
    <Joint type="end">
      <Link type="axle" position={[2, 0, 0]}>
        <Joint type="end" />
      </Link>
      <group position={[1.9, -0.5, -2]} rotation={[degToRad(0), degToRad(90), degToRad(0)]}>
        <Model url="/models/quadruped_ankle.gltf" />
      </group>
    </Joint>
  );
}

function Model({ url }: { url: string }) {
  const { scene } = useLoader(GLTFLoader, url);
  const copiedScene = useMemo(() => scene.clone(), [scene]);
  const { model } = useStore();

  return model && <primitive object={copiedScene} scale={0.05} />;
}

function useLimits(jointRef: ReturnType<typeof useRevoluteJoint>, min: number, max: number) {
  return useFrame(() => {
    jointRef.current?.setLimits(min, max);
  });
}

function useMotorPosition(jointRef: ReturnType<typeof useRevoluteJoint>, targetPos: number) {
  return useFrame(() => {
    jointRef.current?.configureMotorPosition(targetPos, 2000, 1000);
  });
}

export function PhysicsRobot({ children }: { children?: React.ReactNode }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const shoulderRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 4 }, () => createRef()));
  const hipRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 8 }, () => createRef()));
  const kneeRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 8 }, () => createRef()));
  const ankleRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 4 }, () => createRef()));

  const shoulderAnkleAnchor = new Vector3(0, -9, 0);

  const { pose } = useStore();
  const { shoulderAngles, frontHipAngles, backHipAngles } = pose;
  const hipAngles = [...frontHipAngles, ...backHipAngles];

  shoulderRefs.current.map((shoulderRef, i) => {
    const jointRef = useRevoluteJoint(bodyRef, shoulderRef, [shoulderAnchors[i], zeroAnchor, shoulderAxis]);
    useLimits(jointRef, -degToRad(shoulderRange) / 2, degToRad(shoulderRange) / 2);
    useMotorPosition(jointRef, shoulderAngleFromPercentage(shoulderAngles[i]));
  });

  hipRefs.current.map((hipRef, i) => {
    const jointRef = useRevoluteJoint(shoulderRefs.current[Math.floor(i / 2)], hipRef, [hipAnchors[i % 2], zeroAnchor, hipAxes[i % 2]]);
    useLimits(jointRef, 0, hipRange);
    useMotorPosition(jointRef, degToRad(45) + hipAngleFromPercentage(hipAngles[i]));
  });

  kneeRefs.current.map((kneeRef, i) => {
    const jointRef = useRevoluteJoint(hipRefs.current[i], kneeRef, [kneeAnchors[i % 2], zeroAnchor, kneeAxes[i % 2]]);
    useLimits(jointRef, degToRad(-90), degToRad(90));
  });

  ankleRefs.current.map((ankleRef, i) => {
    const k1 = i * 2;
    const k2 = i * 2 + 1;

    const kneeRef1 = kneeRefs.current[k1];
    const kneeRef2 = kneeRefs.current[k2];
    const kneeAnkleAnchors = [new Vector3(1, -7, 2), new Vector3(-3, -7, -2)];

    useRevoluteJoint(kneeRef1, ankleRef, [kneeAnkleAnchors[0], zeroAnchor, ankleAxes[0]]);
    useFixedJoint(kneeRef2, ankleRef, [kneeAnkleAnchors[1], [0, 0, 0, 1], zeroAnchor, [0, 0, 0, 1]]);
  });

  return (
    <group>
      <RigidBody name="body" collisionGroups={robotCollisionGroups} ref={bodyRef} density={4}>
        <Body />
        {children}
      </RigidBody>

      {shoulderRefs.current.map((shoulderRef, i) => (
        <RigidBody
          name="shoulder"
          key={i}
          collisionGroups={robotCollisionGroups}
          ref={shoulderRef}
          position={shoulderAnchors[i]}
          quaternion={new Quaternion().setFromAxisAngle(shoulderAxis, shoulderAngleFromPercentage(shoulderAngles[i]))}
          density={2}
        >
          {i % 2 === 0 ? <LeftShoulder /> : <RightShoulder />}
        </RigidBody>
      ))}

      {hipRefs.current.map((hipRef, i) => (
        <RigidBody
          name="hip"
          key={i}
          collisionGroups={robotCollisionGroups}
          ref={hipRef}
          position={shoulderAnchors[Math.floor(i / 2)].clone().add(hipAnchors[i % 2])}
          canSleep={false}
        >
          <group quaternion={new Quaternion().setFromUnitVectors(hipAxes[0].clone(), hipAxes[i % 2].clone().normalize())}>
            <Hip />
          </group>
        </RigidBody>
      ))}

      {kneeRefs.current.map((kneeRef, i) => (
        <RigidBody
          name="knee"
          key={i}
          collisionGroups={robotCollisionGroups}
          ref={kneeRef}
          position={shoulderAnchors[Math.floor(i / 2)]
            .clone()
            .add(hipAnchors[i % 2])
            .add(kneeAnchors[i % 2])}
          canSleep={false}
        >
          <group quaternion={new Quaternion().setFromUnitVectors(kneeAxes[0].clone(), kneeAxes[i % 2].clone().normalize())}>
            <Knee />
          </group>
        </RigidBody>
      ))}

      {/* Ankles are positioned relative to the shoulder */}
      {ankleRefs.current.map((ankleRef, i) => (
        <RigidBody
          name="ankle"
          key={i}
          collisionGroups={robotCollisionGroups}
          ref={ankleRef}
          position={shoulderAnchors[i].clone().add(shoulderAnkleAnchor)}
          canSleep={false}
        >
          <Ankle />
        </RigidBody>
      ))}
    </group>
  );
}
