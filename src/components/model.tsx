import { useStore } from "@/store";
import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { GLTFLoader } from "three/examples/jsm/Addons.js";

export function Model({ url }: { url: string }) {
  const { scene } = useLoader(GLTFLoader, url);
  const copiedScene = useMemo(() => scene.clone(), [scene]);
  const { renderMode } = useStore();
  return renderMode == "model" && <primitive object={copiedScene} scale={0.05} />;
}
