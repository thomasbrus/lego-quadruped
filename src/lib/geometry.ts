import { Vector2 } from "three";

export class CircleIntersectionError extends Error {}

export function circleIntersection(center1: Vector2, radius1: number, center2: Vector2, radius2: number): Vector2 {
  const epsilon = 0.00000001; // Mitigate floating point precision issues
  const d = Math.round(center1.distanceTo(center2) / epsilon) * epsilon;

  if (d > radius1 + radius2) {
    throw new CircleIntersectionError(`Circles are too far apart: ${d} > ${radius1} + ${radius2}`);
  }
  if (d < Math.abs(radius1 - radius2)) {
    throw new CircleIntersectionError(`Circle is inside the other: ${d} < ${radius1} - ${radius2}`);
  }
  if (d === 0 && radius1 === radius2) {
    throw new CircleIntersectionError(`Circles are the same: ${d} == 0 and ${radius1} == ${radius2}`);
  }

  const a = (radius1 ** 2 - radius2 ** 2 + d ** 2) / (2 * d);
  const h = Math.sqrt(radius1 ** 2 - a ** 2);

  const direction = new Vector2().subVectors(center2, center1).normalize();
  const perpendicular = new Vector2(-direction.y, direction.x);

  const centerIntersection = new Vector2().copy(center1).add(direction.clone().multiplyScalar(a));

  // We want the top intersection, so we add the perpendicular vector
  return new Vector2().copy(centerIntersection).add(perpendicular.clone().multiplyScalar(h));
}
