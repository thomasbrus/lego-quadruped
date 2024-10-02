import { degToRad } from "three/src/math/MathUtils.js";
import { legForwardKinematics } from "./leg";
import * as THREE from "three";

function stuff() {
  let angles = [0, 0, 0];
  let minAngles = [-5, 0, -90];
  let maxAngles = [5, 90, 0];

  const targetPosition = new THREE.Vector3(0, 0, 0);

  // Todo: calcukate leg forward kinematics for left leg from body center of mass
  // and flip it for right leg along the x (?) axis

  function getPosition(angles) {
    return legForwardKinematics(angles.map((angle) => degToRad(angle)));
  }

  function getDistance(updatedAngles) {
    const position = getPosition(updatedAngles);
    return targetPosition.distanceTo(position);
  }

  function generateMutations() {
    let arr: number[][] = [];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (let k = -1; k <= 1; k++) {
          const v1 = i * Math.random();
          const v2 = j * Math.random();
          const v3 = k * Math.random();

          arr.push([v1, v2, v3]);
        }
      }
    }
    return arr;
  }

  // Todo: optimize 5 angles (two legs at once)

  function optimize() {
    const mutations = generateMutations();

    const bestMutation = mutations.reduce(
      (best, mutation) => {
        const updatedAngles = angles.map((angle, i) => angle + mutation[i]);

        const satisfiesConstraints = updatedAngles.every((angle, i) => {
          return angle >= minAngles[i] && angle <= maxAngles[i];
        });

        const distance = getDistance(updatedAngles);

        if (distance < best.distance && satisfiesConstraints) {
          return {
            distance,
            mutation,
          };
        }

        return best;
      },
      { distance: Infinity, mutation: [0, 0, 0] }
    );

    angles = angles.map((angle, i) => angle + bestMutation.mutation[i]);
  }

  let error = getDistance(angles);
  let i = 0;

  const MAX_ERROR = 0.1;
  const MAX_ITERATIONS = 25;

  while (error > MAX_ERROR && i < MAX_ITERATIONS) {
    optimize();
    error = getDistance(angles);
    i++;
  }

  // console.log("targetPosition", targetPosition);

  const solvedPosition = getPosition(angles);
  console.log("solvedPosition", solvedPosition);
  console.log("solution", angles, error, error < MAX_ERROR, i);
}
