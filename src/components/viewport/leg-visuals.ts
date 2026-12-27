import * as THREE from "three";

import {
  buildAssemblySubmodelInstance,
  getSubmodelAnchor,
  type RobotAssembly,
  type Vec3Tuple,
} from "@/assembly";
import {
  eulerDegToMat3,
  type EulerDeg,
  type LegId,
  type RobotConfig,
  type SolvedLegState,
  type Vec3,
} from "@/robot";
import { getSubmodelById } from "@/submodels";

const UP_Y = new THREE.Vector3(0, 1, 0);
const DEG_TO_RAD = Math.PI / 180;

/** Converts robot Z-up coordinates (studs) to Three.js Y-up coordinates. */
export function toThreeVec3(
  v: Vec3,
  target = new THREE.Vector3()
): THREE.Vector3 {
  return target.set(v.x, v.z, -v.y);
}

/** Converts robot Z-up Euler degrees to a Three.js Y-up quaternion. */
export function toThreeQuaternion(
  euler: EulerDeg,
  target = new THREE.Quaternion()
): THREE.Quaternion {
  const r = eulerDegToMat3(euler);
  const m = new THREE.Matrix4().set(
    r[0],
    r[2],
    -r[1],
    0,
    r[6],
    r[8],
    -r[7],
    0,
    -r[3],
    -r[5],
    r[4],
    0,
    0,
    0,
    0,
    1
  );
  return target.setFromRotationMatrix(m);
}

/** Aligns a Y-axis cylinder/box mesh between two 3D points. */
function placeSegment(
  mesh: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3
) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  if (len > 1e-6) {
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(UP_Y, dir.normalize());
  }
}

function createAnchoredSubmodelGroup(
  submodelId: string,
  pivotName: string,
  instanceName: string,
  rotationDeg?: Vec3Tuple,
  anchorName?: string
): THREE.Group {
  const pivotGroup = new THREE.Group();
  pivotGroup.name = pivotName;
  const mesh = buildAssemblySubmodelInstance(submodelId, instanceName);
  if (rotationDeg) {
    mesh.rotation.set(
      rotationDeg[0] * DEG_TO_RAD,
      rotationDeg[1] * DEG_TO_RAD,
      rotationDeg[2] * DEG_TO_RAD
    );
  }
  if (anchorName) {
    const def = getSubmodelById(submodelId);
    if (def) {
      const anchor = getSubmodelAnchor(def, anchorName);
      const anchorOffset = new THREE.Vector3(
        anchor.position[0],
        anchor.position[1],
        anchor.position[2]
      ).applyEuler(mesh.rotation);
      mesh.position.copy(anchorOffset.negate());
    }
  }
  pivotGroup.add(mesh);
  return pivotGroup;
}

export interface LegVisuals {
  /** Mounted inside `bodyGroup`, rotates around local +X by `hipRollDeg`. */
  hipRollGroup: THREE.Group;
  rearSliderGroup: THREE.Group;
  frontSliderGroup: THREE.Group;
  sliderGuideGroup?: THREE.Group;
  rearLinkGroup?: THREE.Group;
  frontLinkGroup?: THREE.Group;
  footGroup?: THREE.Group;
  /** World-space contact marker, target ghost, and optional fallback geometry. */
  linkageGroup: THREE.Group;
  centerPivot?: THREE.Mesh;
  rearLink?: THREE.Mesh;
  frontLink?: THREE.Mesh;
  coupler?: THREE.Mesh;
  slidingBeam?: THREE.Mesh;
  pinRear?: THREE.Mesh;
  pinFront?: THREE.Mesh;
  pinCouplerRear?: THREE.Mesh;
  pinCouplerFront?: THREE.Mesh;
  tire?: THREE.Mesh;
  contactRing: THREE.Mesh;
  targetGhost: THREE.Mesh;
  linkMaterial?: THREE.MeshStandardMaterial;
  couplerMaterial?: THREE.MeshStandardMaterial;
}

export function createLegVisuals(
  id: LegId,
  config: RobotConfig,
  assembly: RobotAssembly,
  parentBodyGroup: THREE.Group
): LegVisuals {
  const mount = config.mounts[id];
  const legSpec = assembly.leg;

  const mountGroup = new THREE.Group();
  mountGroup.name = `leg-mount-${id}`;
  toThreeVec3(mount.position, mountGroup.position);
  toThreeQuaternion(mount.orientation, mountGroup.quaternion);
  parentBodyGroup.add(mountGroup);

  const hipRollGroup = new THREE.Group();
  hipRollGroup.name = `leg-hip-roll-${id}`;
  mountGroup.add(hipRollGroup);

  const hipMesh = buildAssemblySubmodelInstance(
    legSpec.hipSubmodelId,
    `hip-${id}`
  );
  hipRollGroup.add(hipMesh);

  const rearSliderGroup = buildAssemblySubmodelInstance(
    legSpec.sliderSubmodelId,
    `rear-slider-${id}`
  );
  if (legSpec.rearSliderRotationDeg) {
    rearSliderGroup.rotation.set(
      legSpec.rearSliderRotationDeg[0] * DEG_TO_RAD,
      legSpec.rearSliderRotationDeg[1] * DEG_TO_RAD,
      legSpec.rearSliderRotationDeg[2] * DEG_TO_RAD
    );
  }
  hipRollGroup.add(rearSliderGroup);

  const frontSliderGroup = buildAssemblySubmodelInstance(
    legSpec.sliderSubmodelId,
    `front-slider-${id}`
  );
  if (legSpec.frontSliderRotationDeg) {
    frontSliderGroup.rotation.set(
      legSpec.frontSliderRotationDeg[0] * DEG_TO_RAD,
      legSpec.frontSliderRotationDeg[1] * DEG_TO_RAD,
      legSpec.frontSliderRotationDeg[2] * DEG_TO_RAD
    );
  }
  hipRollGroup.add(frontSliderGroup);

  let sliderGuideGroup: THREE.Group | undefined;
  if (legSpec.sliderGuideSubmodelId) {
    sliderGuideGroup = createAnchoredSubmodelGroup(
      legSpec.sliderGuideSubmodelId,
      `slider-guide-pivot-${id}`,
      `slider-guide-${id}`,
      legSpec.sliderGuideRotationDeg,
      legSpec.sliderGuidePivotAnchor
    );
    hipRollGroup.add(sliderGuideGroup);
  }

  let rearLinkGroup: THREE.Group | undefined;
  if (legSpec.rearLinkSubmodelId) {
    rearLinkGroup = buildAssemblySubmodelInstance(
      legSpec.rearLinkSubmodelId,
      `rear-link-${id}`
    );
    hipRollGroup.add(rearLinkGroup);
  }

  let frontLinkGroup: THREE.Group | undefined;
  if (legSpec.frontLinkSubmodelId) {
    frontLinkGroup = buildAssemblySubmodelInstance(
      legSpec.frontLinkSubmodelId,
      `front-link-${id}`
    );
    hipRollGroup.add(frontLinkGroup);
  }

  let footGroup: THREE.Group | undefined;
  if (legSpec.footSubmodelId) {
    footGroup = createAnchoredSubmodelGroup(
      legSpec.footSubmodelId,
      `foot-pivot-${id}`,
      `foot-${id}`,
      legSpec.footRotationDeg,
      legSpec.footCouplerAnchor
    );
    hipRollGroup.add(footGroup);
  }

  const linkageGroup = new THREE.Group();
  linkageGroup.name = `leg-linkage-${id}`;
  const { leg } = config;

  let centerPivot: THREE.Mesh | undefined;
  if (!sliderGuideGroup) {
    centerPivot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.3, 14),
      new THREE.MeshStandardMaterial({
        color: 0x4b5563,
        roughness: 0.45,
        metalness: 0.5,
      })
    );
    linkageGroup.add(centerPivot);
  }

  let rearLink: THREE.Mesh | undefined;
  let frontLink: THREE.Mesh | undefined;
  let linkMaterial: THREE.MeshStandardMaterial | undefined;
  if (!rearLinkGroup || !frontLinkGroup) {
    linkMaterial = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.4,
      metalness: 0.25,
    });
    const linkGeom = new THREE.BoxGeometry(0.65, 1, 0.55);
    if (!rearLinkGroup) {
      rearLink = new THREE.Mesh(linkGeom, linkMaterial);
      linkageGroup.add(rearLink);
    }
    if (!frontLinkGroup) {
      frontLink = new THREE.Mesh(linkGeom, linkMaterial);
      linkageGroup.add(frontLink);
    }
  }

  let coupler: THREE.Mesh | undefined;
  let slidingBeam: THREE.Mesh | undefined;
  let tire: THREE.Mesh | undefined;
  let couplerMaterial: THREE.MeshStandardMaterial | undefined;
  if (!footGroup) {
    couplerMaterial = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.4,
      metalness: 0.3,
    });
    coupler = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1, 0.85),
      couplerMaterial
    );
    slidingBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 1, 10),
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.35,
        metalness: 0.6,
      })
    );
    tire = new THREE.Mesh(
      new THREE.CylinderGeometry(
        leg.tireRadius,
        leg.tireRadius,
        leg.tireWidth,
        24
      ),
      new THREE.MeshStandardMaterial({
        color: 0x1f232a,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    linkageGroup.add(coupler, slidingBeam, tire);
  }

  let pinRear: THREE.Mesh | undefined;
  let pinFront: THREE.Mesh | undefined;
  let pinCouplerRear: THREE.Mesh | undefined;
  let pinCouplerFront: THREE.Mesh | undefined;
  if (!rearLinkGroup || !frontLinkGroup || !footGroup) {
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.6,
      metalness: 0.2,
    });
    const pinGeom = new THREE.SphereGeometry(0.42, 12, 12);
    pinRear = new THREE.Mesh(pinGeom, pinMat);
    pinFront = new THREE.Mesh(pinGeom, pinMat);
    pinCouplerRear = new THREE.Mesh(pinGeom, pinMat);
    pinCouplerFront = new THREE.Mesh(pinGeom, pinMat);
    linkageGroup.add(pinRear, pinFront, pinCouplerRear, pinCouplerFront);
  }

  const contactRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.85, 20),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  contactRing.rotation.x = -Math.PI / 2;
  linkageGroup.add(contactRing);

  const targetGhost = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 14, 14),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      wireframe: true,
    })
  );
  targetGhost.visible = false;
  linkageGroup.add(targetGhost);

  return {
    hipRollGroup,
    rearSliderGroup,
    frontSliderGroup,
    sliderGuideGroup,
    rearLinkGroup,
    frontLinkGroup,
    footGroup,
    linkageGroup,
    centerPivot,
    rearLink,
    frontLink,
    coupler,
    slidingBeam,
    pinRear,
    pinFront,
    pinCouplerRear,
    pinCouplerFront,
    tire,
    contactRing,
    targetGhost,
    linkMaterial,
    couplerMaterial,
  };
}

export function updateLegVisuals(
  visuals: LegVisuals,
  leg: SolvedLegState,
  assembly: RobotAssembly,
  centerPivotVerticalOffset: number
): void {
  const legSpec = assembly.leg;
  const p = leg.pointsWorld;

  visuals.hipRollGroup.rotation.x = leg.joints.hipRollDeg * DEG_TO_RAD;
  visuals.rearSliderGroup.position.set(
    leg.joints.rearSlider,
    0,
    -legSpec.railLateralOffset
  );
  visuals.frontSliderGroup.position.set(
    leg.joints.frontSlider,
    0,
    -legSpec.railLateralOffset
  );

  const phi = p.beamTiltDeg * DEG_TO_RAD;
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const vRail = legSpec.railVerticalOffset;
  const vPivot = centerPivotVerticalOffset;
  const zPlane = -legSpec.railLateralOffset;
  const rCoupler = Math.hypot(
    p.couplerCenter.x - p.centerPivot.x,
    p.couplerCenter.y - p.centerPivot.y,
    p.couplerCenter.z - p.centerPivot.z
  );
  const cu = rCoupler * sinP;
  const cv = vPivot - rCoupler * cosP;
  const halfCoupler = legSpec.couplerWidth / 2;
  const au = cu - halfCoupler * cosP;
  const av = cv - halfCoupler * sinP;
  const bu = cu + halfCoupler * cosP;
  const bv = cv + halfCoupler * sinP;

  if (visuals.sliderGuideGroup) {
    visuals.sliderGuideGroup.position.set(0, vPivot, zPlane);
    visuals.sliderGuideGroup.rotation.z = phi;
  }

  if (visuals.rearLinkGroup) {
    visuals.rearLinkGroup.position.set(
      (au + leg.joints.rearSlider) / 2,
      (av + vRail) / 2,
      zPlane
    );
    visuals.rearLinkGroup.rotation.z = Math.atan2(
      vRail - av,
      leg.joints.rearSlider - au
    );
  }

  if (visuals.frontLinkGroup) {
    visuals.frontLinkGroup.position.set(
      (bu + leg.joints.frontSlider) / 2,
      (bv + vRail) / 2,
      zPlane
    );
    visuals.frontLinkGroup.rotation.z = Math.atan2(
      vRail - bv,
      leg.joints.frontSlider - bu
    );
  }

  if (visuals.footGroup) {
    visuals.footGroup.position.set(cu, cv, zPlane);
    visuals.footGroup.rotation.z = phi;
  }

  if (
    visuals.centerPivot ||
    visuals.rearLink ||
    visuals.frontLink ||
    visuals.coupler ||
    visuals.slidingBeam ||
    visuals.tire ||
    visuals.pinRear
  ) {
    const railRear = toThreeVec3(p.railRearEnd);
    const railFront = toThreeVec3(p.railFrontEnd);
    const pivot = toThreeVec3(p.centerPivot);
    const rearS = toThreeVec3(p.rearSlider);
    const frontS = toThreeVec3(p.frontSlider);
    const cRear = toThreeVec3(p.couplerRearPin);
    const cFront = toThreeVec3(p.couplerFrontPin);
    const beamTop = toThreeVec3(p.beamTop);
    const tirePos = toThreeVec3(p.tireCenter);

    const railDir = new THREE.Vector3()
      .subVectors(railFront, railRear)
      .normalize();
    const beamDir = new THREE.Vector3().subVectors(tirePos, pivot).normalize();
    const lateralAxis = new THREE.Vector3()
      .crossVectors(railDir, beamDir)
      .normalize();
    const lateralQuat =
      lateralAxis.lengthSq() > 1e-6
        ? new THREE.Quaternion().setFromUnitVectors(UP_Y, lateralAxis)
        : new THREE.Quaternion();

    if (visuals.centerPivot) {
      visuals.centerPivot.position.copy(pivot);
      visuals.centerPivot.quaternion.copy(lateralQuat);
    }
    if (visuals.rearLink) placeSegment(visuals.rearLink, rearS, cRear);
    if (visuals.frontLink) placeSegment(visuals.frontLink, frontS, cFront);
    if (visuals.coupler) placeSegment(visuals.coupler, cRear, cFront);
    if (visuals.slidingBeam)
      placeSegment(visuals.slidingBeam, beamTop, tirePos);
    if (visuals.pinRear) visuals.pinRear.position.copy(rearS);
    if (visuals.pinFront) visuals.pinFront.position.copy(frontS);
    if (visuals.pinCouplerRear) visuals.pinCouplerRear.position.copy(cRear);
    if (visuals.pinCouplerFront) visuals.pinCouplerFront.position.copy(cFront);
    if (visuals.tire) {
      visuals.tire.position.copy(tirePos);
      visuals.tire.quaternion.copy(lateralQuat);
    }
  }

  const contact = toThreeVec3(p.contactPoint);
  visuals.contactRing.position.set(contact.x, 0.04, contact.z);

  if (!leg.reachable) {
    visuals.linkMaterial?.color.setHex(0xf87171);
    visuals.couplerMaterial?.color.setHex(0xef4444);
    visuals.targetGhost.visible = true;
    toThreeVec3(leg.targetFootWorld, visuals.targetGhost.position);
  } else {
    visuals.linkMaterial?.color.setHex(0xe5e7eb);
    visuals.couplerMaterial?.color.setHex(0xd1d5db);
    visuals.targetGhost.visible = false;
  }
}
