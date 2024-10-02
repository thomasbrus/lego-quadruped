import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";

const loader = new LDrawLoader();

export async function loadRobot() {
  const [lowerLeg] = await Promise.all([loadLowerLeg()]);

  console.log({ lowerLeg });
}

function onProgress(xhr) {
  console.log((xhr.loaded / xhr.total) * 100 + "% loaded");
}

async function loadLowerLeg() {
  const group = await loader.loadAsync("models/lower_leg.mpd", onProgress);
  return LDrawUtils.mergeObject(group);
}
