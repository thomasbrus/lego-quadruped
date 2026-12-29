import * as THREE from "three";

const GRID_PLANE_SIZE = 600;
const BASE_FADE_INNER = 28;
const BASE_FADE_OUTER = 72;
const MINOR_MAX_ALPHA = 0.55;
const MAJOR_ALPHA = 0.85;

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec2 uFadeCenter;
  uniform float uFadeInner;
  uniform float uFadeOuter;
  uniform vec3 uMinorColor;
  uniform vec3 uMajorColor;
  uniform float uMinorAlpha;
  uniform float uMajorAlpha;

  varying vec3 vWorldPos;

  float gridLine(vec2 coord, float spacing, float lineWidth) {
    vec2 p = coord / spacing;
    vec2 deriv = fwidth(p);
    vec2 grid = abs(fract(p - 0.5) - 0.5) / max(deriv, vec2(1e-5));
    float line = min(grid.x, grid.y);
    float aa = 1.0 - min(line / lineWidth, 1.0);
    float moireFade = 1.0 - smoothstep(0.25, 0.5, max(deriv.x, deriv.y));
    return aa * moireFade;
  }

  void main() {
    float minor = gridLine(vWorldPos.xz, 1.0, 1.2) * uMinorAlpha;
    float major = gridLine(vWorldPos.xz, 5.0, 1.5) * uMajorAlpha;
    float intensity = max(minor, major);

    float dist = length(vWorldPos.xz - uFadeCenter);
    float radialFade = 1.0 - smoothstep(uFadeInner, uFadeOuter, dist);
    float alpha = intensity * radialFade;

    if (alpha <= 0.001) discard;

    float majorWeight = clamp(major / max(intensity, 1e-5), 0.0, 1.0);
    vec3 color = mix(uMinorColor, uMajorColor, majorWeight);
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class InfiniteGrid {
  public readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly uniforms: {
    uFadeCenter: { value: THREE.Vector2 };
    uFadeInner: { value: number };
    uFadeOuter: { value: number };
    uMinorColor: { value: THREE.Color };
    uMajorColor: { value: THREE.Color };
    uMinorAlpha: { value: number };
    uMajorAlpha: { value: number };
  };

  constructor() {
    this.uniforms = {
      uFadeCenter: { value: new THREE.Vector2(0, 0) },
      uFadeInner: { value: BASE_FADE_INNER },
      uFadeOuter: { value: BASE_FADE_OUTER },
      uMinorColor: { value: new THREE.Color(0x2f3542) },
      uMajorColor: { value: new THREE.Color(0x4a5266) },
      uMinorAlpha: { value: MINOR_MAX_ALPHA },
      uMajorAlpha: { value: MAJOR_ALPHA },
    };

    const geometry = new THREE.PlaneGeometry(GRID_PLANE_SIZE, GRID_PLANE_SIZE);
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  public update(targetX: number, targetZ: number, zoom: number): void {
    this.mesh.position.x = targetX;
    this.mesh.position.z = targetZ;
    this.uniforms.uFadeCenter.value.set(targetX, targetZ);

    const fadeScale = 1 / THREE.MathUtils.clamp(zoom, 0.4, 2);
    this.uniforms.uFadeInner.value = BASE_FADE_INNER * fadeScale;
    this.uniforms.uFadeOuter.value = BASE_FADE_OUTER * fadeScale;

    const minorVisibility = THREE.MathUtils.smoothstep(zoom, 0.45, 0.85);
    this.uniforms.uMinorAlpha.value = MINOR_MAX_ALPHA * minorVisibility;
  }
}
