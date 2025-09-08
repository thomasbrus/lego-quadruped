import { Matrix4, Quaternion, Vector3 } from "three";

export class Frame {
  axis: Vector3;
  angle: number;
  offset: Vector3;

  constructor({ axis, angle, offset }: { axis: Vector3; angle?: number; offset: Vector3 }) {
    this.axis = axis;
    this.angle = angle || 0;
    this.offset = offset;
  }

  get xOffset(): Vector3 {
    return new Vector3(this.offset.x, 0, 0);
  }

  get yOffset(): Vector3 {
    return new Vector3(0, this.offset.y, 0);
  }

  get zOffset(): Vector3 {
    return new Vector3(0, 0, this.offset.z);
  }

  withAxis(axis: Vector3): Frame {
    return new Frame({ axis, angle: this.angle, offset: this.offset });
  }

  withRelativeAngle(relativeAngle: number): Frame {
    return new Frame({ axis: this.axis, angle: this.angle + relativeAngle, offset: this.offset });
  }

  withOffset(offset: Vector3): Frame {
    return new Frame({ axis: this.axis, angle: this.angle, offset });
  }

  toQuaternion(): Quaternion {
    return new Quaternion().setFromAxisAngle(this.axis, this.angle);
  }

  toMatrix(): Matrix4 {
    const quaternion = this.toQuaternion();
    const translationMatrix = new Matrix4().makeTranslation(this.offset.x, this.offset.y, this.offset.z);
    return new Matrix4().makeRotationFromQuaternion(quaternion).multiply(translationMatrix);
  }
}
