import { commonColors } from "@heroui/react";
import { interactionGroups, RapierRigidBody, RigidBody, useRevoluteJoint } from "@react-three/rapier";
import { createRef, RefObject, useRef } from "react";
import { Group, Object3DEventMap, Quaternion, Vector3 } from "three";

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

const negativeZAxis = new Vector3(0, 0, -1);
const positiveZAxis = new Vector3(0, 0, 1);
const zeroAnchor = new Vector3(0, 0, 0);
const shoulderAnchors = [new Vector3(13, 0, -10), new Vector3(13, 0, 10), new Vector3(-13, 0, -10), new Vector3(-13, 0, 10)];
const shoulderAxes = [negativeZAxis, positiveZAxis, negativeZAxis, positiveZAxis];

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

// interface LegProps {
//   leftHipAngle: number;
//   rightHipAngle: number;
// }

// function Leg({ leftHipAngle, rightHipAngle }: LegProps) {
//   return (
//     <>
//       <Hip side="left" angle={leftHipAngle}>
//         <Knee side="left">
//           <Ankle side="left" />
//         </Knee>
//       </Hip>
//       <Hip side="right" angle={rightHipAngle}>
//         <Knee side="right">
//           <Ankle side="right" />
//         </Knee>
//       </Hip>
//     </>
//   );
// }

// interface HipProps {
//   side: "left" | "right";
// }

// function Hip({ side }: HipProps) {
//   const dx = { left: 1, right: -1 }[side];

//   return <Bone type="gear" position={[dx, 0, 0]} />;
// }

// interface KneeProps {
//   side: "left" | "right";
//   angle?: number;
//   children?: React.ReactNode;
// }

// function Knee({ side, angle = 0, children }: KneeProps) {
//   // TODO: Derive knee angle automatically from hip angles
//   const sign = { left: 1, right: -1 }[side];

//   return (
//     <Bone type="revolute" name={`knee-${side}`} position={[0, -4, 0]} rotation={[sign * degToRad(angle), 0, 0]}>
//       {children}
//     </Bone>
//   );
// }

// type AnkleOrientation = "left" | "right";

// function Ankle({ side }: { side: AnkleOrientation }) {
//   return (
//     <Bone type="fixed" position={[0, -5, 0]}>
//       <Bone type="end" name={`ankle-${side}`} position={[0, -2, { left: 2, right: -2 }[side]]}>
//         <Bone type="end" position={[0, 0, { left: 2, right: -2 }[side]]} />
//       </Bone>
//     </Bone>
//   );
// }

export function Skeleton() {
  const collisionGroups = interactionGroups(1, 0);
  const bodyRef = useRef<RapierRigidBody>(null);
  const shoulderRefs = useRef<RefObject<RapierRigidBody>[]>(shoulderAnchors.map(() => createRef()));

  shoulderAnchors.map((anchor, i) => {
    useRevoluteJoint(bodyRef, shoulderRefs.current[i], [anchor, zeroAnchor, shoulderAxes[i]]);
  });

  return (
    <group position={[0, 20, 0]}>
      <RigidBody collisionGroups={collisionGroups} ref={bodyRef}>
        <Body />
      </RigidBody>

      {shoulderAnchors.map((anchor, i) => (
        <RigidBody key={i} collisionGroups={collisionGroups} ref={shoulderRefs.current[i]} position={anchor}>
          <group quaternion={new Quaternion().setFromUnitVectors(shoulderAxes[0].clone(), shoulderAxes[i].clone().normalize())}>
            <Shoulder />
          </group>
        </RigidBody>
      ))}
    </group>
  );
}
