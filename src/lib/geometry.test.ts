import { expect, test, describe } from "vitest";
import { circleIntersection, CircleIntersectionError } from "@/lib/geometry";
import { Vector2 } from "three";

describe("circleIntersection", () => {
  test("throws an error if circles are too far apart", () => {
    expect(() => circleIntersection(new Vector2(0, 0), 1, new Vector2(3, 0), 1)).toThrow(
      new CircleIntersectionError("Circles are too far apart: 3 > 1 + 1")
    );
  });

  test("throws an error if one circle is inside the other", () => {
    expect(() => circleIntersection(new Vector2(0, 0), 1, new Vector2(0, 0), 2)).toThrow(
      new CircleIntersectionError("Circle is inside the other: 0 < 1 - 2")
    );
  });

  test("throws an error if circles are the same", () => {
    expect(() => circleIntersection(new Vector2(0, 0), 1, new Vector2(0, 0), 1)).toThrow(
      new CircleIntersectionError("Circles are the same: 0 == 0 and 1 == 1")
    );
  });

  test("returns the bottom most intersection point", () => {
    const intersection = circleIntersection(new Vector2(0, 0), 4, new Vector2(4, 0), 4);
    expect(intersection.x).toEqual(2);
    expect(intersection.y).toBeCloseTo(-3.46);
  });

  test("returns the left most intersection point", () => {
    const intersection = circleIntersection(new Vector2(0, 0), 4, new Vector2(0, -4), 4);
    expect(intersection.x).toBeCloseTo(-3.46);
    expect(intersection.y).toEqual(-2);
  });
});
