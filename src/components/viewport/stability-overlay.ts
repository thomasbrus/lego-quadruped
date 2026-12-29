import * as THREE from "three";

import {
  LEG_IDS,
  type LegId,
  type RobotPoseSolution,
  type StabilityAnalysis,
  type StabilityStatus,
} from "@/robot";

const GROUND_FILL_Y = 0.04;
const GROUND_LINE_Y = 0.06;
const GROUND_MARKER_Y = 0.07;
const MAX_HULL_VERTICES = 4;

const STATUS_COLORS: Record<StabilityStatus, number> = {
  stable: 0x22c55e,
  marginal: 0xf59e0b,
  unstable: 0xef4444,
};

const STANCE_FOOT_COLOR = 0x38bdf8;
const SWING_FOOT_COLOR = 0xf59e0b;

interface FootOverlayVisual {
  readonly stanceDisc: THREE.Mesh;
  readonly swingRing: THREE.Mesh;
  readonly dropLine: THREE.Line;
}

export class StabilityOverlay {
  public readonly group: THREE.Group;

  private readonly polygonFill: THREE.Mesh;
  private readonly polygonFillMaterial: THREE.MeshBasicMaterial;
  private readonly polygonOutline: THREE.LineLoop;
  private readonly polygonOutlineMaterial: THREE.LineBasicMaterial;
  private readonly comSphere: THREE.Mesh;
  private readonly comSphereMaterial: THREE.MeshBasicMaterial;
  private readonly comGroundDisc: THREE.Mesh;
  private readonly comGroundDiscMaterial: THREE.MeshBasicMaterial;
  private readonly comGroundRing: THREE.Mesh;
  private readonly comGroundRingMaterial: THREE.MeshBasicMaterial;
  private readonly plumbLine: THREE.Line;
  private readonly plumbLineMaterial: THREE.LineBasicMaterial;
  private readonly marginLine: THREE.Line;
  private readonly marginLineMaterial: THREE.LineBasicMaterial;
  private readonly feet: Record<LegId, FootOverlayVisual>;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = "stability-overlay";

    // Support polygon filled mesh (fan triangulation for up to 4 vertices = 2 triangles)
    const fillGeom = new THREE.BufferGeometry();
    fillGeom.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(6 * 3), 3)
    );
    this.polygonFillMaterial = new THREE.MeshBasicMaterial({
      color: STATUS_COLORS.stable,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.polygonFill = new THREE.Mesh(fillGeom, this.polygonFillMaterial);
    this.polygonFill.renderOrder = 1;
    this.group.add(this.polygonFill);

    // Support polygon outline
    const outlineGeom = new THREE.BufferGeometry();
    outlineGeom.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(MAX_HULL_VERTICES * 3), 3)
    );
    this.polygonOutlineMaterial = new THREE.LineBasicMaterial({
      color: STATUS_COLORS.stable,
      transparent: true,
      opacity: 0.85,
    });
    this.polygonOutline = new THREE.LineLoop(
      outlineGeom,
      this.polygonOutlineMaterial
    );
    this.polygonOutline.renderOrder = 2;
    this.group.add(this.polygonOutline);

    // 3D CoM marker (rendered on top so it's readable inside the chassis)
    this.comSphereMaterial = new THREE.MeshBasicMaterial({
      color: STATUS_COLORS.stable,
      depthTest: false,
      transparent: true,
      opacity: 0.95,
    });
    this.comSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 20, 16),
      this.comSphereMaterial
    );
    this.comSphere.renderOrder = 10;
    this.group.add(this.comSphere);

    // Vertical plumb line from 3D CoM to ground projection
    const plumbGeom = new THREE.BufferGeometry();
    plumbGeom.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(6), 3)
    );
    this.plumbLineMaterial = new THREE.LineBasicMaterial({
      color: STATUS_COLORS.stable,
      transparent: true,
      opacity: 0.75,
    });
    this.plumbLine = new THREE.Line(plumbGeom, this.plumbLineMaterial);
    this.plumbLine.renderOrder = 4;
    this.group.add(this.plumbLine);

    // Ground CoM projection disc + outer ring
    this.comGroundDiscMaterial = new THREE.MeshBasicMaterial({
      color: STATUS_COLORS.stable,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.comGroundDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 24),
      this.comGroundDiscMaterial
    );
    this.comGroundDisc.rotation.x = -Math.PI / 2;
    this.comGroundDisc.renderOrder = 5;
    this.group.add(this.comGroundDisc);

    this.comGroundRingMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.comGroundRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 24),
      this.comGroundRingMaterial
    );
    this.comGroundRing.rotation.x = -Math.PI / 2;
    this.comGroundRing.renderOrder = 5;
    this.group.add(this.comGroundRing);

    // Nearest-edge margin indicator line
    const marginGeom = new THREE.BufferGeometry();
    marginGeom.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(6), 3)
    );
    this.marginLineMaterial = new THREE.LineBasicMaterial({
      color: STATUS_COLORS.stable,
      transparent: true,
      opacity: 0.55,
    });
    this.marginLine = new THREE.Line(marginGeom, this.marginLineMaterial);
    this.marginLine.renderOrder = 3;
    this.group.add(this.marginLine);

    // Per-foot contact indicators
    this.feet = {} as Record<LegId, FootOverlayVisual>;
    for (const id of LEG_IDS) {
      const stanceDisc = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.45, 24),
        new THREE.MeshBasicMaterial({
          color: STANCE_FOOT_COLOR,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      stanceDisc.rotation.x = -Math.PI / 2;
      stanceDisc.renderOrder = 4;
      this.group.add(stanceDisc);

      const swingRing = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.45, 24),
        new THREE.MeshBasicMaterial({
          color: SWING_FOOT_COLOR,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        })
      );
      swingRing.rotation.x = -Math.PI / 2;
      swingRing.renderOrder = 4;
      this.group.add(swingRing);

      const dropGeom = new THREE.BufferGeometry();
      dropGeom.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(6), 3)
      );
      const dropLine = new THREE.Line(
        dropGeom,
        new THREE.LineBasicMaterial({
          color: SWING_FOOT_COLOR,
          transparent: true,
          opacity: 0.75,
        })
      );
      dropLine.renderOrder = 4;
      this.group.add(dropLine);

      this.feet[id] = { stanceDisc, swingRing, dropLine };
    }
  }

  public setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  public update(solution: RobotPoseSolution, analysis: StabilityAnalysis) {
    const color = STATUS_COLORS[analysis.status];
    this.polygonFillMaterial.color.setHex(color);
    this.polygonOutlineMaterial.color.setHex(color);
    this.comSphereMaterial.color.setHex(color);
    this.comGroundDiscMaterial.color.setHex(color);
    this.plumbLineMaterial.color.setHex(color);
    this.marginLineMaterial.color.setHex(color);

    // Update support polygon outline & fill
    const hull = analysis.supportPolygon;
    if (hull.length >= 2) {
      const outlineAttr = this.polygonOutline.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;
      for (let i = 0; i < hull.length; i++) {
        const p = hull[i]!;
        outlineAttr.setXYZ(i, p.x, GROUND_LINE_Y, -p.y);
      }
      this.polygonOutline.geometry.setDrawRange(0, hull.length);
      outlineAttr.needsUpdate = true;
      this.polygonOutline.visible = true;
    } else {
      this.polygonOutline.visible = false;
    }

    if (hull.length >= 3) {
      const fillAttr = this.polygonFill.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;
      const p0 = hull[0]!;
      let vertIdx = 0;
      for (let i = 1; i < hull.length - 1; i++) {
        const p1 = hull[i]!;
        const p2 = hull[i + 1]!;
        fillAttr.setXYZ(vertIdx++, p0.x, GROUND_FILL_Y, -p0.y);
        fillAttr.setXYZ(vertIdx++, p1.x, GROUND_FILL_Y, -p1.y);
        fillAttr.setXYZ(vertIdx++, p2.x, GROUND_FILL_Y, -p2.y);
      }
      this.polygonFill.geometry.setDrawRange(0, vertIdx);
      fillAttr.needsUpdate = true;
      this.polygonFill.visible = true;
    } else {
      this.polygonFill.visible = false;
    }

    // Update CoM 3D sphere, plumb line, and ground reticle
    const { comWorld, comProjection, nearestEdgePoint } = analysis;
    this.comSphere.position.set(comWorld.x, comWorld.z, -comWorld.y);
    this.comGroundDisc.position.set(
      comProjection.x,
      GROUND_MARKER_Y,
      -comProjection.y
    );
    this.comGroundRing.position.set(
      comProjection.x,
      GROUND_MARKER_Y,
      -comProjection.y
    );

    const plumbAttr = this.plumbLine.geometry.getAttribute(
      "position"
    ) as THREE.BufferAttribute;
    plumbAttr.setXYZ(0, comWorld.x, comWorld.z, -comWorld.y);
    plumbAttr.setXYZ(1, comProjection.x, GROUND_MARKER_Y, -comProjection.y);
    plumbAttr.needsUpdate = true;

    if (nearestEdgePoint) {
      const marginAttr = this.marginLine.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;
      marginAttr.setXYZ(0, comProjection.x, GROUND_LINE_Y, -comProjection.y);
      marginAttr.setXYZ(
        1,
        nearestEdgePoint.x,
        GROUND_LINE_Y,
        -nearestEdgePoint.y
      );
      marginAttr.needsUpdate = true;
      this.marginLine.visible = true;
    } else {
      this.marginLine.visible = false;
    }

    // Update foot contact discs and swing drop-lines
    for (const id of LEG_IDS) {
      const contact = solution.legs[id].pointsWorld.contactPoint;
      const grounded = analysis.groundedFeet[id];
      const visual = this.feet[id];

      visual.stanceDisc.visible = grounded;
      visual.swingRing.visible = !grounded;
      visual.dropLine.visible = !grounded;

      if (grounded) {
        visual.stanceDisc.position.set(contact.x, GROUND_MARKER_Y, -contact.y);
      } else {
        visual.swingRing.position.set(contact.x, GROUND_MARKER_Y, -contact.y);
        const dropAttr = visual.dropLine.geometry.getAttribute(
          "position"
        ) as THREE.BufferAttribute;
        dropAttr.setXYZ(
          0,
          contact.x,
          Math.max(GROUND_MARKER_Y, contact.z),
          -contact.y
        );
        dropAttr.setXYZ(1, contact.x, GROUND_MARKER_Y, -contact.y);
        dropAttr.needsUpdate = true;
      }
    }
  }
}
