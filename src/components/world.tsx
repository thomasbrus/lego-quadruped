import { Grid } from "@react-three/drei";
import { CuboidCollider, Physics } from "@react-three/rapier";
import { floorCollisionGroups } from "./physics";

function Floor() {
  return (
    <group>
      <Grid cellColor="white" cellSize={1} sectionSize={5} sectionColor="black" infiniteGrid fadeStrength={2} fadeDistance={120} />
      <CuboidCollider collisionGroups={floorCollisionGroups} position={[0, 0, 0]} args={[100, 0, 100]} />
    </group>
  );
}

export function World({ debug, gravity, children }: { debug: boolean; gravity: boolean; children: React.ReactNode }) {
  return (
    <Physics debug={debug} colliders={false} gravity={[0, gravity ? -16 : 0, 0]}>
      {children}
      <Floor />
    </Physics>
  );
}
