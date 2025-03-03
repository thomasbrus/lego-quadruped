import { useStore } from "@/store";
import { commonColors } from "@heroui/react";
import { useFrame, useLoader } from "@react-three/fiber";
import {
  BallCollider,
  CylinderCollider,
  interactionGroups,
  RapierRigidBody,
  RigidBody,
  useFixedJoint,
  useRevoluteJoint,
} from "@react-three/rapier";
import { createRef, RefObject, useMemo, useRef } from "react";
import { Group, Object3DEventMap, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/Addons.js";
import { degToRad } from "three/src/math/MathUtils.js";

export type GroupRef = React.Ref<Group<Object3DEventMap> | null>;

interface LinkProps {
  type: "fixed" | "axle";
  name?: string;
  position: [number, number, number];
  children?: React.ReactNode;
}

function Link({ type, name, position, children }: LinkProps) {
  const debugPhysics = useStore((state) => state.debugPhysics);
  const vector = new Vector3(...position);
  const length = vector.length();
  const midpoint = new Vector3().addVectors(new Vector3(0, 0, 0), vector).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vector.clone().normalize());
  const color = { fixed: commonColors.zinc[500], axle: commonColors.yellow[500] }[type];

  return (
    <mesh name={name && `${name}-link`} position={midpoint} quaternion={quaternion}>
      {debugPhysics && <cylinderGeometry args={[0.1, 0.2, length, 32]} />}
      {debugPhysics && <meshStandardMaterial color={color} />}
      <CylinderCollider args={[length / 2, 0.2]} collisionGroups={collisionGroups} />
      <group position={[0, length / 2, 0]}>{children}</group>
    </mesh>
  );
}

interface JointProps {
  type: "start" | "fixed" | "gear" | "revolute" | "end";
  name?: string;
  children?: React.ReactNode;
}

function Joint({ type, name, children }: JointProps) {
  const debugPhysics = useStore((state) => state.debugPhysics);

  const color = {
    start: commonColors.red[500],
    fixed: commonColors.zinc[500],
    gear: commonColors.green[500],
    revolute: commonColors.blue[500],
    end: commonColors.yellow[500],
  }[type];

  return (
    <mesh userData={{ isJoint: true, type }} name={name && `${name}-joint`}>
      {debugPhysics && <sphereGeometry args={[0.5, 32, 32]} />}
      {debugPhysics && <meshStandardMaterial color={color} />}
      {type !== "end" && <BallCollider args={[0.5]} collisionGroups={collisionGroups} />}
      {children}
    </mesh>
  );
}

const collisionGroups = interactionGroups(1, 0);

const negativeXAxis = new Vector3(-1, 0, 0);
const positiveXAxis = new Vector3(1, 0, 0);

const negativeZAxis = new Vector3(0, 0, -1);
const positiveZAxis = new Vector3(0, 0, 1);

const zeroAnchor = new Vector3(0, 0, 0);

const shoulderAnchors = [new Vector3(13, 0, -10), new Vector3(13, 0, 10), new Vector3(-13, 0, -10), new Vector3(-13, 0, 10)];
const shoulderAxes = [negativeZAxis, positiveZAxis, negativeZAxis, positiveZAxis];

const hipAnchors = [new Vector3(0, -5, -5), new Vector3(0, -5, -1), new Vector3(0, -5, 1), new Vector3(0, -5, 5)];
const hipAxes = [negativeXAxis, positiveXAxis];

const kneeAnchors = [new Vector3(-2, 0, -4), new Vector3(2, 0, 4)];
const kneeAxes = [positiveXAxis, negativeXAxis];

const ankleAnchors = [new Vector3(0, -9, -3), new Vector3(0, -9, 3)];
const ankleAxes = [positiveXAxis, negativeXAxis];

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

function Shoulder() {
  return (
    <Joint type="gear">
      <Link type="axle" position={[0, 0, -3]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, -5]}>
            <Joint type="fixed">
              <Link type="fixed" position={[0, 0, -2]} />
              <Link type="fixed" position={[0, 0, 2]} />
            </Joint>
            <group position={[0.5, 1.5, -0.5]} rotation={[0, degToRad(-90), degToRad(180)]}>
              <Model url="/models/quadruped_shoulder.gltf" />
            </group>
          </Link>
        </Joint>
      </Link>
    </Joint>
  );
}

function Model({ url }: { url: string }) {
  const { scene } = useLoader(GLTFLoader, url);
  const copiedScene = useMemo(() => scene.clone(), [scene]);
  const debugPhysics = useStore((state) => state.debugPhysics);

  return debugPhysics ? null : <primitive object={copiedScene} scale={0.05} />;
}

function Hip() {
  return (
    <Joint type="gear">
      <Link type="axle" position={[-2, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, -4]}>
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
      <Link type="fixed" position={[1, 0, 0]}>
        <Joint type="revolute">
          <Link type="fixed" position={[5, 0, 0]}>
            <Link type="fixed" position={[0, 2, 2]}>
              <Link type="fixed" position={[0, Math.sqrt(2), Math.sqrt(2)]} />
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

function useLimits(jointRef: ReturnType<typeof useRevoluteJoint>, min: number, max: number) {
  return useFrame(() => {
    jointRef.current?.setLimits(min, max);
  });
}

function useMotorPosition(jointRef: ReturnType<typeof useRevoluteJoint>, targetPos: number) {
  return useFrame(() => {
    jointRef.current?.configureMotorPosition(targetPos, 2000, 250);
  });
}

export function Skeleton() {
  const bodyRef = useRef<RapierRigidBody>(null);
  const shoulderRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 4 }, () => createRef()));
  const hipRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 8 }, () => createRef()));
  const kneeRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 8 }, () => createRef()));
  const ankleRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 4 }, () => createRef()));

  shoulderRefs.current.map((shoulderRef, i) => {
    const shoulderRange = degToRad(360 * (12 / 60));
    const jointRef = useRevoluteJoint(bodyRef, shoulderRef, [shoulderAnchors[i], zeroAnchor, shoulderAxes[i]]);
    useLimits(jointRef, -shoulderRange / 2, shoulderRange / 2);
    useMotorPosition(jointRef, 0);
  });

  hipRefs.current.map((hipRef, i) => {
    const jointRef = useRevoluteJoint(shoulderRefs.current[Math.floor(i / 2)], hipRef, [hipAnchors[i % 4], zeroAnchor, hipAxes[i % 2]]);
    useLimits(jointRef, degToRad(0), degToRad(90));
    useMotorPosition(jointRef, degToRad(45));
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
    <group position={[0, 17, 0]}>
      <RigidBody name="body" collisionGroups={collisionGroups} ref={bodyRef}>
        <Body />
      </RigidBody>

      {shoulderRefs.current.map((shoulderRef, i) => (
        <RigidBody name="shoulder" key={i} collisionGroups={collisionGroups} ref={shoulderRef} position={shoulderAnchors[i]}>
          <group quaternion={new Quaternion().setFromUnitVectors(shoulderAxes[0].clone(), shoulderAxes[i].clone().normalize())}>
            <Shoulder />
          </group>
        </RigidBody>
      ))}

      {hipRefs.current.map((hipRef, i) => (
        <RigidBody
          name="hip"
          key={i}
          collisionGroups={collisionGroups}
          ref={hipRef}
          position={shoulderAnchors[Math.floor(i / 2)].clone().add(hipAnchors[i % 4])}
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
          collisionGroups={collisionGroups}
          ref={kneeRef}
          position={shoulderAnchors[Math.floor(i / 2)]
            .clone()
            .add(hipAnchors[i % 4])
            .add(kneeAnchors[i % 2])}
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
          collisionGroups={collisionGroups}
          ref={ankleRef}
          position={shoulderAnchors[i].clone().add(ankleAnchors[i % 2])}
        >
          <Ankle />
        </RigidBody>
      ))}
    </group>
  );
}
