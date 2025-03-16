import { Grid } from "@react-three/drei";
import { CuboidCollider, Physics } from "@react-three/rapier";
import { floorCollisionGroups } from "./skeleton";

function Floor() {
  return (
    <group>
      <Grid cellColor="white" cellSize={1} sectionSize={5} sectionColor="black" infiniteGrid fadeStrength={2} fadeDistance={120} />
      <CuboidCollider collisionGroups={floorCollisionGroups} position={[0, 0, 0]} args={[100, 0, 100]} />
    </group>
  );
}

export function World({ debug, paused, children }: { debug: boolean; paused: boolean; children: React.ReactNode }) {
  return (
    <Physics debug={debug && !paused} paused={paused} colliders={false} gravity={[0, -16, 0]}>
      {children}
      <Floor />
    </Physics>
  );
}
