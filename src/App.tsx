import React from "react";
import { useEffect, useRef } from "react";
import { initScene, updateLoop } from "./scene";

export default function App() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const { renderer } = initScene(container);
    updateLoop();

    return () => {
      container.current?.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={container} style={{ width: "100%", height: "100vh" }} />;
}
