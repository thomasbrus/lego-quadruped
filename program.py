# pybricksdev run ble program.py
from pybricks.hubs import InventorHub
from pybricks.parameters import Port, Button, Direction, Axis, Color
from pybricks.pupdevices import Motor
from pybricks.tools import wait, multitask, run_task


hub = InventorHub()


class LegMotor:
    def __init__(self, port: Port, positive_direction=Direction.CLOCKWISE):
        self.motor = Motor(port, positive_direction=positive_direction, gears=self.gears())
        self.motor.reset_angle(0)

    def rpm(self):
        pass

    def gears(self):
        pass

    def ratio(self):
        ratio = 1.0
        for train in self.gears:
            ratio *= train[-1] / train[0]
        return ratio

    def range(self):
        pass

    def rpm_to_dps(self):
        return self.rpm() * 6

    def percentage_to_speed(self, percentage):
        return percentage / 100 * self.rpm_to_dps()

    def angle_from_percentage(self, percentage):
        return percentage / 100 * (self.range() / 2)

    async def calibrate(self):
        pass

    async def center(self):
        await self.motor.run_target(speed=self.percentage_to_speed(100), target_angle=0)

    async def run_target(self, speed, target_angle):
        print(f"Running motor to {self.angle_from_percentage(target_angle)} at speed {self.percentage_to_speed(speed)}")
        await self.motor.run_target(speed=self.percentage_to_speed(speed), target_angle=self.angle_from_percentage(target_angle))


class HipAbductionMotor(LegMotor):
    def rpm(self):
        return 198

    def gears(self):
        return [[12, 20], [8, 60]]

    def range(self):
        return 45

    async def calibrate(self):
        await self.motor.run_until_stalled(speed=-self.percentage_to_speed(100), duty_limit=25)
        self.motor.reset_angle(-64)


class HipFlexionMotor(LegMotor):
    def rpm(self):
        return 156

    def gears(self):
        return [[12, 60]]

    def range(self):
        return 90

    async def calibrate(self):
        await self.motor.run_until_stalled(speed=-self.percentage_to_speed(100), duty_limit=25)
        self.motor.reset_angle(-45 - 5)


class KneeFlexionMotor(LegMotor):
    def rpm(self):
        return 138

    def gears(self):
        return [[8, 24], [12, 60]]

    def range(self):
        return 180

    async def calibrate(self):
        await self.motor.run_until_stalled(speed=self.percentage_to_speed(100), duty_limit=50)
        self.motor.reset_angle(90 + 20)


class LegPose:
    def __init__(self, hip_abduction_percentage, hip_flexion_percentage, knee_flexion_percentage):
        self.hip_abduction_percentage = hip_abduction_percentage
        self.hip_flexion_percentage = hip_flexion_percentage
        self.knee_flexion_percentage = knee_flexion_percentage


class Pose:
    def __init__(self, leg_poses):
        self.leg_poses = leg_poses


left_hip_abduction_motor = HipAbductionMotor(Port.D, positive_direction=Direction.COUNTERCLOCKWISE)
left_hip_flexion_motor = HipFlexionMotor(Port.E, positive_direction=Direction.COUNTERCLOCKWISE)
left_knee_flexion_motor = KneeFlexionMotor(Port.F)

right_hip_abduction_motor = HipAbductionMotor(Port.A)
right_hip_flexion_motor = HipFlexionMotor(Port.B)
right_knee_flexion_motor = KneeFlexionMotor(Port.C, positive_direction=Direction.COUNTERCLOCKWISE)

left_leg_pose = LegPose(left_hip_abduction_motor, left_hip_flexion_motor, left_knee_flexion_motor)
right_leg_pose = LegPose(right_hip_abduction_motor, right_hip_flexion_motor, right_knee_flexion_motor)


async def teardown():
    await multitask(
        left_hip_abduction_motor.center(),
        right_hip_abduction_motor.center(),
        left_hip_flexion_motor.center(),
        right_hip_flexion_motor.center(),
        left_knee_flexion_motor.center(),
        right_knee_flexion_motor.center(),
    )


async def calibration():
    await multitask(
        left_hip_flexion_motor.calibrate(),
        left_knee_flexion_motor.calibrate(),
        right_hip_flexion_motor.calibrate(),
        right_knee_flexion_motor.calibrate(),
    )

    await multitask(left_hip_abduction_motor.calibrate(), right_hip_abduction_motor.calibrate())

    await multitask(
        left_hip_abduction_motor.center(),
        left_hip_flexion_motor.center(),
        left_knee_flexion_motor.center(),
        right_hip_abduction_motor.center(),
        right_hip_flexion_motor.center(),
        right_knee_flexion_motor.center(),
    )


async def demo(calibrate=False):
    if calibrate:
        await calibration()

    await multitask(
        left_hip_flexion_motor.run_target(speed=100, target_angle=-100),
        right_hip_flexion_motor.run_target(speed=100, target_angle=-100),
    )

    await wait(2000)

    await multitask(
        left_hip_flexion_motor.run_target(speed=4.5, target_angle=8),
        left_knee_flexion_motor.run_target(speed=100, target_angle=-100),
        right_hip_flexion_motor.run_target(speed=4.5, target_angle=8),
        right_knee_flexion_motor.run_target(speed=100, target_angle=-100),
    )

    await wait(2000)

    await multitask(
        left_hip_flexion_motor.run_target(speed=4.5, target_angle=-100),
        left_knee_flexion_motor.run_target(speed=100, target_angle=0),
        right_hip_flexion_motor.run_target(speed=4.5, target_angle=-100),
        right_knee_flexion_motor.run_target(speed=100, target_angle=0),
    )

    while True:
        await wait(10)


try:
    run_task(demo(calibrate=False))
except SystemExit:
    run_task(teardown())
finally:
    run_task(teardown())
