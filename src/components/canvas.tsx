import { Grid, OrbitControls, Stage } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import clsx from "clsx";
import { Robot } from "./robot";
import { DoubleSide } from "three";
import { SupportPlane } from "./support-plane";

export function CanvasPanel({ className }: { className?: string }) {
  return (
    <div className={clsx("overflow-hidden", className)}>
      <Canvas camera={{ position: [20, 25, 40] }}>
        <Suspense>
          <Stage adjustCamera={false} center={{ disable: true }} intensity={2} environment="sunset">
            <Robot>
              <SupportPlane />
            </Robot>

            <Grid
              cellColor="white"
              cellSize={13 / 3}
              sectionSize={13}
              sectionColor="black"
              infiniteGrid
              fadeStrength={2}
              fadeDistance={120}
              side={DoubleSide}
            />
            <hemisphereLight intensity={1} color="white" />
          </Stage>
          <OrbitControls minDistance={17} maxDistance={75} dampingFactor={0.25} target={[0, 17 / 2, 0]} />
        </Suspense>
      </Canvas>
    </div>
  );
}
