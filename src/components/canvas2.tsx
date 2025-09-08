import { Grid, Line, OrbitControls, Stage } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { useStore } from "@/store2";
import { commonColors } from "@heroui/react";
import clsx from "clsx";
import { Robot } from "./robot2";
import { DoubleSide } from "three";
import { forwardKinematics } from "@/lib/kinematics/forward2";

export function CanvasPanel({ className }: { className?: string }) {
  const { pose } = useStore();
  const endEffectors = forwardKinematics(pose);

  return (
    <div className={clsx("overflow-hidden", className)}>
      <Canvas camera={{ position: [40, 30, 30] }}>
        <Suspense>
          <Stage
            adjustCamera={false}
            center={{ disable: true }}
            intensity={2}
            environment="sunset"
            shadows={{
              type: "contact",
              offset: -7,
            }}
          >
            <Robot>
              <Line
                points={[endEffectors[0], endEffectors[1], endEffectors[3], endEffectors[2], endEffectors[0]]}
                color={commonColors.yellow[700]}
                lineWidth={2}
                dashed
              />
            </Robot>

            <Grid
              cellColor="white"
              cellSize={26 / 8}
              sectionSize={26 / 2}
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
