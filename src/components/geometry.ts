import { Vector2 } from "three";

export function bottomCircleIntersection(center1: Vector2, radius1: number, center2: Vector2, radius2: number): Vector2 {
  const d = center1.distanceTo(center2);

  if (d > radius1 + radius2) {
    throw new Error(`Circles are too far apart: ${d} > ${radius1} + ${radius2}`);
  }
  if (d < Math.abs(radius1 - radius2)) {
    throw new Error(`Circle is inside the other: ${d} < ${radius1} - ${radius2}`);
  }
  if (d === 0 && radius1 === radius2) {
    throw new Error(`Circles are the same: ${d} == 0 and ${radius1} == ${radius2}`);
  }

  const a = (radius1 ** 2 - radius2 ** 2 + d ** 2) / (2 * d);
  const h = Math.sqrt(radius1 ** 2 - a ** 2);

  const direction = new Vector2().subVectors(center2, center1).normalize();
  const perpendicular = new Vector2(-direction.y, direction.x);

  const centerIntersection = new Vector2().copy(center1).add(direction.clone().multiplyScalar(a));

  // We want the bottom intersection, so we subtract the perpendicular vector
  const bottomIntersection = new Vector2().copy(centerIntersection).sub(perpendicular.clone().multiplyScalar(h));

  if (d === radius1 + radius2 || d === Math.abs(radius1 - radius2)) {
    return bottomIntersection;
  }

  return bottomIntersection;
}
