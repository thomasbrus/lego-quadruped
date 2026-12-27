import * as THREE from "three";
import { describe, expect, it } from "vitest";

import {
  PARTS_CATALOG,
  createGear12TGroup,
  createGear20TGroup,
  createLargeAngularMotorGroup,
} from "@/parts";

describe("parts schematic models", () => {
  it("lists all three initial parts in the catalog", () => {
    expect(PARTS_CATALOG.map((p) => p.partNumber)).toEqual([
      "69779",
      "69778",
      "88017",
    ]);
  });

  it("models the 20-tooth gear (69779) to standard ~2.7 studs outer diameter and 1 stud thickness", () => {
    const group = createGear20TGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeGreaterThan(2.6);
    expect(size.x).toBeLessThan(2.85);
    expect(size.y).toBeGreaterThan(2.6);
    expect(size.y).toBeLessThan(2.85);
    expect(size.z).toBeCloseTo(1.0, 2);
  });

  it("models the 12-tooth gear (69778) to standard ~1.7 studs outer diameter and 1 stud thickness", () => {
    const group = createGear12TGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeGreaterThan(1.6);
    expect(size.x).toBeLessThan(1.85);
    expect(size.y).toBeGreaterThan(1.6);
    expect(size.y).toBeLessThan(1.85);
    expect(size.z).toBeCloseTo(1.0, 2);
  });

  it("models the Large Angular Motor (88017) as a 9 x 4 x 5 stud box + cylinder envelope", () => {
    const group = createLargeAngularMotorGroup();
    const size = new THREE.Box3()
      .setFromObject(group)
      .getSize(new THREE.Vector3());

    expect(size.x).toBeCloseTo(9.0, 2);
    expect(size.y).toBeCloseTo(4.0, 2);
    expect(size.z).toBeCloseTo(5.0, 2);
  });
});
