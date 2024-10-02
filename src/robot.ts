import { on } from "events";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawUtils } from "three/examples/jsm/utils/LDrawUtils.js";

const loader = new LDrawLoader();

export async function loadRobot() {
  const [lowerLeg] = await Promise.all([loadLowerLeg()]);

  console.log({ lowerLeg });
}

const makeOnLoad = (resolve) => (group) => {
  group = LDrawUtils.mergeObject(group);
  resolve(group);
};

function onProgress(xhr) {
  console.log((xhr.loaded / xhr.total) * 100 + "% loaded");
}

function onError(err) {
  console.error(err);
}

async function loadLowerLeg() {
  return new Promise((resolve) => {
    loader.load("models/lower_leg.mpd", makeOnLoad(resolve), onProgress, onError);
  });
}
