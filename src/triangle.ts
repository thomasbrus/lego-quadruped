type Options = {
  a?: number;
  b?: number;
  c?: number;
  A?: number;
  B?: number;
  C?: number;
};

export class Triangle {
  a?: number;
  b?: number;
  c?: number;
  A?: number;
  B?: number;
  C?: number;

  constructor({ a, b, c, A, B, C }: Options) {
    this.a = a; // side opposite angle A
    this.b = b; // side opposite angle B
    this.c = c; // side opposite angle C
    this.A = A; // angle opposite side a
    this.B = B; // angle opposite side b
    this.C = C; // angle opposite side c
  }

  // Convert degrees to radians
  toRadians(degrees) {
    return degrees * (Math.PI / 180);
  }

  // Convert radians to degrees
  toDegrees(radians) {
    return radians * (180 / Math.PI);
  }

  // Law of Cosines: cos(A) = (b^2 + c^2 - a^2) / (2 * b * c)
  calculateAngleWithCosine(a, b, c) {
    return this.toDegrees(Math.acos((b * b + c * c - a * a) / (2 * b * c)));
  }

  // Law of Cosines: a^2 = b^2 + c^2 - 2bc * cos(A)
  calculateSideWithCosine(A, b, c) {
    return Math.sqrt(b * b + c * c - 2 * b * c * Math.cos(this.toRadians(A)));
  }

  // Law of Sines: a / sin(A) = b / sin(B) = c / sin(C)
  calculateSideWithSine(A, B, b) {
    return (b * Math.sin(this.toRadians(A))) / Math.sin(this.toRadians(B));
  }
}
