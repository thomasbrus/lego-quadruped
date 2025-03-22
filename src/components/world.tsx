import { Grid } from "@react-three/drei";
import { CuboidCollider, interactionGroups, Physics } from "@react-three/rapier";

export const floorCollisionGroups = interactionGroups(0, 1);
export const robotCollisionGroups = interactionGroups(1, 0);

function Floor() {
  return (
    <group>
      <Grid cellColor="white" cellSize={1} sectionSize={5} sectionColor="black" infiniteGrid fadeStrength={2} fadeDistance={120} />
      <CuboidCollider collisionGroups={floorCollisionGroups} position={[0, 0, 0]} args={[100, 0, 100]} />
    </group>
  );
}

export function World({ debug = false, children }: { debug?: boolean; children: React.ReactNode }) {
  return (
    <Physics debug={debug} colliders={false} gravity={[0, -16, 0]}>
      {children}
      <Floor />
    </Physics>
  );
}
