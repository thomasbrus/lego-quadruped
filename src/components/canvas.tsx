import { Grid, OrbitControls, Stage } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { useStore } from "@/store";
import { Radio, RadioGroup } from "@heroui/react";
import clsx from "clsx";
import { Robot } from "./robot";

export function CanvasPanel({ className }: { className?: string }) {
  const { renderMode, setRenderMode } = useStore();

  return (
    <div className={clsx("overflow-hidden", className)}>
      <div className="mx-3 mt-3 flex gap-3 justify-end">
        <RadioGroup
          label="Render mode"
          orientation="horizontal"
          value={renderMode}
          onChange={(e) => setRenderMode(e.target.value as "skeleton" | "model")}
          className="flex-row gap-3 items-center"
        >
          <Radio value="model">Model</Radio>
          <Radio value="skeleton">Skeleton</Radio>
        </RadioGroup>
      </div>

      <Canvas camera={{ position: [40, 30, 30] }}>
        <Suspense>
          <Stage adjustCamera={false} center={{ disable: true }} shadows={false}>
            <Robot />
            <Grid cellColor="white" cellSize={1} sectionSize={5} sectionColor="black" infiniteGrid fadeStrength={2} fadeDistance={120} />
          </Stage>
          <hemisphereLight intensity={1} color="white" />
          <OrbitControls minDistance={17} maxDistance={75} dampingFactor={0.25} target={[0, 17 / 2, 0]} />
        </Suspense>
      </Canvas>
    </div>
  );
}
