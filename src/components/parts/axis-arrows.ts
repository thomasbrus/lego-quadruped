import * as THREE from "three";

const UP_Y = new THREE.Vector3(0, 1, 0);

interface AxisConfig {
  name: string;
  label: string;
  direction: THREE.Vector3;
  color: number;
  cssColor: string;
  halfExtent: number;
}

function createAxisLabelSprite(
  label: string,
  cssColor: string,
  scale: number
): THREE.Sprite | null {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, 64, 64);
  ctx.font = "700 42px Inter, system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(20, 21, 24, 0.9)";
  ctx.strokeText(label, 32, 34);
  ctx.fillStyle = cssColor;
  ctx.fillText(label, 32, 34);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export interface AxisArrowMetrics {
  overhang: number;
  unit: number;
  labelScale: number;
  labelOffset: number;
}

export function getAxisArrowMetrics(boundingRadius: number): AxisArrowMetrics {
  const overhang = Math.max(0.25, Math.min(5.0, boundingRadius * 0.25));
  const unit = Math.max(0.011, Math.min(0.18, boundingRadius * 0.011));
  const labelScale = Math.max(0.1, Math.min(3.2, boundingRadius * 0.1));
  const labelOffset = labelScale * 0.65;
  return { overhang, unit, labelScale, labelOffset };
}

/**
 * Builds Z-up X (red, forward), Y (green, left), and Z (blue, up) 3D arrows
 * with floating tip labels, sized proportionally to the target object's
 * Three.js bounding dimensions.
 */
export function createAxisArrowsGroup(
  size: THREE.Vector3,
  boundingRadius: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = "axis-arrows";

  const { overhang, unit, labelScale, labelOffset } =
    getAxisArrowMetrics(boundingRadius);
  const shaftRadius = unit;
  const headRadius = unit * 2.8;
  const headLength = unit * 6.5;

  const axes: AxisConfig[] = [
    {
      name: "axis-x",
      label: "X",
      direction: new THREE.Vector3(1, 0, 0),
      color: 0xf87171,
      cssColor: "#f87171",
      halfExtent: size.x / 2,
    },
    {
      name: "axis-y",
      label: "Y",
      direction: new THREE.Vector3(0, 0, -1),
      color: 0x4ade80,
      cssColor: "#4ade80",
      halfExtent: size.z / 2,
    },
    {
      name: "axis-z",
      label: "Z",
      direction: new THREE.Vector3(0, 1, 0),
      color: 0x60a5fa,
      cssColor: "#60a5fa",
      halfExtent: size.y / 2,
    },
  ];

  for (const axis of axes) {
    const totalLength = axis.halfExtent + overhang;
    const shaftLength = Math.max(totalLength - headLength, 0.05);

    const arrowGroup = new THREE.Group();
    arrowGroup.name = axis.name;

    const material = new THREE.MeshBasicMaterial({ color: axis.color });

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLength, 12),
      material
    );
    shaft.position.y = shaftLength / 2;
    arrowGroup.add(shaft);

    const head = new THREE.Mesh(
      new THREE.ConeGeometry(headRadius, headLength, 16),
      material.clone()
    );
    head.position.y = shaftLength + headLength / 2;
    arrowGroup.add(head);

    arrowGroup.quaternion.setFromUnitVectors(UP_Y, axis.direction);
    group.add(arrowGroup);

    const sprite = createAxisLabelSprite(axis.label, axis.cssColor, labelScale);
    if (sprite) {
      sprite.position
        .copy(axis.direction)
        .multiplyScalar(shaftLength + headLength + labelOffset);
      group.add(sprite);
    }
  }

  return group;
}
