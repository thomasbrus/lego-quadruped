import { commonColors } from "@heroui/react";
import { useFrame } from "@react-three/fiber";
import { interactionGroups, RapierRigidBody, RigidBody, useRevoluteJoint } from "@react-three/rapier";
import { createRef, RefObject, useRef } from "react";
import { Group, Object3DEventMap, Quaternion, Vector3 } from "three";
import { degToRad } from "three/src/math/MathUtils.js";

export type GroupRef = React.Ref<Group<Object3DEventMap> | null>;

interface LinkProps {
  type: "fixed" | "axle";
  name?: string;
  position: [number, number, number];
  children?: React.ReactNode;
}

function Link({ type, name, position, children }: LinkProps) {
  const vector = new Vector3(...position);
  const length = vector.length();
  const midpoint = new Vector3().addVectors(new Vector3(0, 0, 0), vector).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vector.clone().normalize());
  const color = { fixed: commonColors.zinc[500], axle: commonColors.yellow[500] }[type];

  return (
    <mesh name={name && `${name}-link`} position={midpoint} quaternion={quaternion}>
      <cylinderGeometry args={[0.1, 0.2, length, 32]} />
      <meshStandardMaterial color={color} />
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
  const color = {
    start: commonColors.red[500],
    fixed: commonColors.zinc[500],
    gear: commonColors.green[500],
    revolute: commonColors.blue[500],
    end: commonColors.yellow[500],
  }[type];

  return (
    <mesh userData={{ isJoint: true, type }} name={name && `${name}-joint`}>
      <sphereGeometry args={[0.5, 32, 32]} />
      <meshStandardMaterial color={color} />
      {children}
    </mesh>
  );
}

const negativeXAxis = new Vector3(-1, 0, 0);
const positiveXAxis = new Vector3(1, 0, 0);

const negativeZAxis = new Vector3(0, 0, -1);
const positiveZAxis = new Vector3(0, 0, 1);

const zeroAnchor = new Vector3(0, 0, 0);

const shoulderAnchors = [new Vector3(13, 0, -10), new Vector3(13, 0, 10), new Vector3(-13, 0, -10), new Vector3(-13, 0, 10)];
const shoulderAxes = [negativeZAxis, positiveZAxis, negativeZAxis, positiveZAxis];

const hipAnchors = [new Vector3(0, -6, -5), new Vector3(0, -6, -1), new Vector3(0, -6, 1), new Vector3(0, -6, 5)];
const hipAxes = [negativeXAxis, positiveXAxis];

const kneeAnchors = [new Vector3(-2, 0, -4), new Vector3(2, 0, 4)];
const kneeAxes = [positiveXAxis, negativeXAxis];

const ankleAnchors = [new Vector3(0, -11, -3), new Vector3(0, -11, 3)];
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
    </Joint>
  );
}

function Shoulder() {
  return (
    <Joint type="gear">
      <Link type="axle" position={[0, 0, -3]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, -6]}>
            <Joint type="fixed">
              <Link type="fixed" position={[0, 0, -2]} />
              <Link type="fixed" position={[0, 0, 2]} />
            </Joint>
          </Link>
        </Joint>
      </Link>
    </Joint>
  );
}

function Hip() {
  return (
    <Joint type="gear">
      <Link type="axle" position={[-2, 0, 0]}>
        <Joint type="fixed">
          <Link type="fixed" position={[0, 0, -4]} />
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
              <Link type="fixed" position={[0, 2, 2]} />
            </Link>
          </Link>
        </Joint>
      </Link>
    </Joint>
  );
}

function Ankle() {
  return (
    <Joint type="end">
      <Link type="axle" position={[2, 0, 0]}>
        <Joint type="end" />
      </Link>
    </Joint>
  );
}

function useLimits(jointRef: ReturnType<typeof useRevoluteJoint>, min: number, max: number) {
  return useFrame(() => {
    jointRef.current?.setLimits(min, max);
  });
}

export function Skeleton() {
  const collisionGroups = interactionGroups(1, 0);
  const bodyRef = useRef<RapierRigidBody>(null);
  const shoulderRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 4 }, () => createRef()));
  const hipRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 8 }, () => createRef()));
  const kneeRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 8 }, () => createRef()));
  const ankleRefs = useRef<RefObject<RapierRigidBody>[]>(Array.from({ length: 4 }, () => createRef()));

  shoulderRefs.current.map((shoulderRef, i) => {
    const shoulderRange = degToRad(360 * (12 / 60));
    const jointRef = useRevoluteJoint(bodyRef, shoulderRef, [shoulderAnchors[i], zeroAnchor, shoulderAxes[i]]);
    useLimits(jointRef, -shoulderRange / 2, shoulderRange / 2);
  });

  hipRefs.current.map((hipRef, i) => {
    const jointRef = useRevoluteJoint(shoulderRefs.current[Math.floor(i / 2)], hipRef, [hipAnchors[i % 4], zeroAnchor, hipAxes[i % 2]]);
    useLimits(jointRef, degToRad(0), degToRad(90));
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
    const kneeAnkleAcnhors = [new Vector3(1, -7, 2), new Vector3(-3, -7, -2)];

    useRevoluteJoint(kneeRef1, ankleRef, [kneeAnkleAcnhors[0], zeroAnchor, ankleAxes[0]]);
    useRevoluteJoint(kneeRef2, ankleRef, [kneeAnkleAcnhors[1], zeroAnchor, ankleAxes[1]]);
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
