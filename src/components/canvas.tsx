import { OrbitControls, Stage } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { useStore } from "@/store";
import { Checkbox } from "@heroui/react";
import { World } from "./world";
import { Robot } from "./robot";

export function CanvasPanel({ className }: { className?: string }) {
  const { debug } = useStore();

  return (
    <div className={className}>
      <div className="mx-3 mt-3 flex gap-2 justify-end">
        <DebugCheckbox />
      </div>

      <Canvas camera={{ position: [50, 20, 0] }}>
        <Suspense>
          <Stage adjustCamera={false} center={{ disable: true }} shadows={false}>
            <World debug={debug} key={`world-${debug.toString()}`}>
              <Robot />
            </World>
          </Stage>
          <hemisphereLight intensity={1} color="white" />
          <OrbitControls minDistance={17} maxDistance={75} dampingFactor={0.25} target={[0, 17 / 2, 0]} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function DebugCheckbox({ className }: { className?: string }) {
  const { debug, setDebug } = useStore();
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setDebug(event.target.checked);
  };

  return (
    <Checkbox className={className} color="primary" isSelected={debug} onChange={handleChange}>
      Debug
    </Checkbox>
  );
}
