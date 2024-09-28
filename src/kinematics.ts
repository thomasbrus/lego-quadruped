const frontHipAngle = 10;
const backHipAngle = 10;
const frontLeftAngles = [0, 0];
const frontRightAngles = [0, 0];
const backLeftAngles = [0, 0];
const backRightAngles = [0, 0];

interface JointAngles {
  shoulderAngle;
  thighAngle: number;
  lowerLegAngle: number;
}

interface JointPositions {
  upperLeg: number;
  lowerLeg: number;
}

function ForwardKinematics(jointAngles: JointAngles): JointPositions {
  return { upperLeg: 0, lowerLeg: 0 };
}
