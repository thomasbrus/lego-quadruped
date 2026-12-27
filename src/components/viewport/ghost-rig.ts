import * as THREE from "three";

const GHOST_DEPTH_RENDER_ORDER = 10;
const GHOST_SURFACE_RENDER_ORDER = 11;
const GHOST_FADE_OUT_SECONDS = 0.28;

export const GHOST_FEASIBLE_COLOR = 0x38bdf8;
export const GHOST_FEASIBLE_RIM_COLOR = 0xbae6fd;
export const GHOST_LIMITED_COLOR = 0xf87171;
export const GHOST_LIMITED_RIM_COLOR = 0xfecaca;

const GHOST_VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = projectionMatrix[3][3] > 0.5
    ? vec3(0.0, 0.0, 1.0)
    : normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const GHOST_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uRimColor;
uniform float uBaseOpacity;
uniform float uRimOpacity;
uniform float uFresnelPower;
uniform float uOpacityScale;

varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vec3 normal = normalize(vNormalView);
  vec3 viewDir = normalize(vViewDir);
  float ndotv = abs(dot(normal, viewDir));
  float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), uFresnelPower);
  float shade = 0.85 + 0.15 * (0.5 + 0.5 * normal.y);
  vec3 color = mix(uColor, uRimColor, fresnel) * shade;
  float alpha = mix(uBaseOpacity, uRimOpacity, fresnel) * uOpacityScale;
  gl_FragColor = vec4(color, alpha);
}
`;

interface GhostSilhouetteUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uColor: THREE.IUniform<THREE.Color>;
  uRimColor: THREE.IUniform<THREE.Color>;
  uBaseOpacity: THREE.IUniform<number>;
  uRimOpacity: THREE.IUniform<number>;
  uFresnelPower: THREE.IUniform<number>;
  uOpacityScale: THREE.IUniform<number>;
}

export function createGhostDepthMaterial(): THREE.MeshBasicMaterial {
  // Runs in the transparent queue after opaque geometry so the ghost never
  // occludes the real robot, while priming depth to eliminate internal overlap.
  return new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    transparent: true,
  });
}

export function createGhostSilhouetteMaterial(): THREE.ShaderMaterial {
  const uniforms: GhostSilhouetteUniforms = {
    uColor: { value: new THREE.Color(GHOST_FEASIBLE_COLOR) },
    uRimColor: { value: new THREE.Color(GHOST_FEASIBLE_RIM_COLOR) },
    uBaseOpacity: { value: 0.15 },
    uRimOpacity: { value: 0.68 },
    uFresnelPower: { value: 2.0 },
    uOpacityScale: { value: 0 },
  };
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: GHOST_VERTEX_SHADER,
    fragmentShader: GHOST_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
  });
}

export function applyGhostMaterials(
  root: THREE.Object3D,
  depthMaterial: THREE.Material,
  surfaceMaterial: THREE.Material
): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshes.push(obj);
    }
  });

  for (const mesh of meshes) {
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else {
      mesh.material.dispose();
    }
    mesh.material = surfaceMaterial;
    mesh.renderOrder = GHOST_SURFACE_RENDER_ORDER;

    const depthMesh = new THREE.Mesh(mesh.geometry, depthMaterial);
    depthMesh.renderOrder = GHOST_DEPTH_RENDER_ORDER;
    mesh.add(depthMesh);
  }
}

export class GhostFadeController {
  private readonly bodyGroup: THREE.Object3D;
  private readonly surfaceMaterial: THREE.ShaderMaterial;
  private opacity = 0;
  private targetOpacity = 0;

  constructor(
    bodyGroup: THREE.Object3D,
    depthMaterial: THREE.Material,
    surfaceMaterial: THREE.ShaderMaterial
  ) {
    this.bodyGroup = bodyGroup;
    this.surfaceMaterial = surfaceMaterial;
    applyGhostMaterials(bodyGroup, depthMaterial, surfaceMaterial);
  }

  public show(feasible: boolean): void {
    this.targetOpacity = 1;
    this.opacity = 1;
    this.bodyGroup.visible = true;
    const uniforms = this.surfaceMaterial.uniforms as GhostSilhouetteUniforms;
    uniforms.uOpacityScale.value = 1;
    uniforms.uColor.value.setHex(
      feasible ? GHOST_FEASIBLE_COLOR : GHOST_LIMITED_COLOR
    );
    uniforms.uRimColor.value.setHex(
      feasible ? GHOST_FEASIBLE_RIM_COLOR : GHOST_LIMITED_RIM_COLOR
    );
  }

  public hide(): void {
    this.targetOpacity = 0;
    if (this.opacity <= 0) {
      this.bodyGroup.visible = false;
    }
  }

  public step(dtSeconds: number): void {
    if (this.targetOpacity !== 0 || this.opacity <= 0) return;
    this.opacity = Math.max(
      0,
      this.opacity - dtSeconds / GHOST_FADE_OUT_SECONDS
    );
    const uniforms = this.surfaceMaterial.uniforms as GhostSilhouetteUniforms;
    uniforms.uOpacityScale.value = this.opacity;
    if (this.opacity === 0) {
      this.bodyGroup.visible = false;
    }
  }
}
