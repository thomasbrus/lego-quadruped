# pybricksdev run ble program.py
from pybricks.hubs import InventorHub
from pybricks.parameters import Port, Button, Direction, Axis, Color
from pybricks.pupdevices import Motor
from pybricks.tools import wait, multitask, run_task

HIP_ABDUCTION_GEARS = [[12, 20], [8, 60]]
HIP_FLEXION_GEARS = [12, 60]
KNEE_FLEXION_GEARS = [[8, 24], [12, 60]]

hub = InventorHub()

left_hip_abduction_motor = Motor(Port.D, gears=HIP_ABDUCTION_GEARS, positive_direction=Direction.COUNTERCLOCKWISE)
left_hip_flexion_motor = Motor(Port.E, gears=HIP_FLEXION_GEARS, positive_direction=Direction.COUNTERCLOCKWISE)
left_knee_flexion_motor = Motor(Port.F, gears=KNEE_FLEXION_GEARS)

right_hip_abduction_motor = Motor(Port.A, gears=HIP_ABDUCTION_GEARS)
right_hip_flexion_motor = Motor(Port.B, gears=HIP_FLEXION_GEARS)
right_knee_flexion_motor = Motor(Port.C, gears=KNEE_FLEXION_GEARS, positive_direction=Direction.COUNTERCLOCKWISE)


def rpm_to_dps(rpm):
    return rpm * 6


HIP_ABDUCTION_RPM = rpm_to_dps(198)
HIP_FLEXION_RPM = rpm_to_dps(156)
KNEE_FLEXION_RPM = rpm_to_dps(138)


def percentage_to_speed(percentage, max_speed):
    return percentage / 100 * max_speed


HIP_ABDUCTION_RANGE = 45
HIP_FLEXION_RANGE = 90
KNEE_FLEXION_RANGE = 180


def hip_abduction_angle_from_percentage(percentage):
    return percentage / 100 * (HIP_ABDUCTION_RANGE / 2)


def hip_flexion_angle_from_percentage(percentage):
    return percentage / 100 * (HIP_FLEXION_RANGE / 2)


def knee_flexion_angle_from_percentage(percentage):
    return percentage / 100 * (KNEE_FLEXION_RANGE / 2)


async def calibrate_hip_abduction_motor(motor: Motor):
    await motor.run_until_stalled(speed=-percentage_to_speed(100, HIP_ABDUCTION_RPM), duty_limit=25)
    motor.reset_angle(-64)


async def calibrate_hip_flexion_motor(motor: Motor):
    await motor.run_until_stalled(speed=-percentage_to_speed(100, HIP_FLEXION_RPM), duty_limit=25)
    motor.reset_angle(-45 - 5)


async def calibrate_knee_flexion_motor(motor: Motor):
    await motor.run_until_stalled(speed=-percentage_to_speed(100, KNEE_FLEXION_RPM), duty_limit=50)
    motor.reset_angle(-90 - 20)


async def center_hip_abduction_motor(motor: Motor):
    await motor.run_target(speed=percentage_to_speed(100, HIP_ABDUCTION_RPM), target_angle=0)


async def center_hip_flexion_motor(motor: Motor):
    await motor.run_target(speed=percentage_to_speed(100, HIP_FLEXION_RPM), target_angle=0)


async def center_knee_flexion_motor(motor: Motor):
    await motor.run_target(speed=percentage_to_speed(100, KNEE_FLEXION_RPM), target_angle=0)


async def set_hip_abduction_motor_percentage(motor: Motor, percentage):
    target_angle = hip_abduction_angle_from_percentage(percentage)
    await motor.run_target(speed=percentage_to_speed(100, HIP_ABDUCTION_RPM), target_angle=target_angle)


async def set_hip_flexion_motor_percentage(motor: Motor, percentage):
    target_angle = hip_flexion_angle_from_percentage(percentage)
    await motor.run_target(speed=percentage_to_speed(100, HIP_FLEXION_RPM), target_angle=target_angle)


async def set_knee_flexion_motor_percentage(motor: Motor, percentage):
    target_angle = knee_flexion_angle_from_percentage(percentage)
    await motor.run_target(speed=percentage_to_speed(100, KNEE_FLEXION_RPM), target_angle=target_angle)


async def set_left_leg_pose(hip_abduction_percentage, hip_flexion_percentage, knee_flexion_percentage):
    # TODO: Implement me
    pass


def setup_motors():
    left_hip_abduction_motor.reset_angle(0)
    left_hip_flexion_motor.reset_angle(0)
    left_knee_flexion_motor.reset_angle(0)
    right_hip_abduction_motor.reset_angle(0)
    right_hip_flexion_motor.reset_angle(0)
    right_knee_flexion_motor.reset_angle(0)


async def teardown_motors():
    await multitask(
        set_hip_abduction_motor_percentage(left_hip_abduction_motor, 0),
        set_hip_abduction_motor_percentage(right_hip_abduction_motor, 0),
        set_hip_flexion_motor_percentage(left_hip_flexion_motor, 0),
        set_hip_flexion_motor_percentage(right_hip_flexion_motor, 0),
        set_knee_flexion_motor_percentage(left_knee_flexion_motor, 0),
        set_knee_flexion_motor_percentage(right_knee_flexion_motor, 0),
    )


async def calibration():
    await multitask(
        calibrate_hip_flexion_motor(left_hip_flexion_motor),
        calibrate_hip_flexion_motor(right_hip_flexion_motor),
        calibrate_knee_flexion_motor(left_knee_flexion_motor),
        calibrate_knee_flexion_motor(right_knee_flexion_motor),
    )

    await multitask(
        center_hip_flexion_motor(left_hip_flexion_motor),
        center_hip_flexion_motor(right_hip_flexion_motor),
        center_knee_flexion_motor(left_knee_flexion_motor),
        center_knee_flexion_motor(right_knee_flexion_motor),
    )

    await multitask(calibrate_hip_abduction_motor(left_hip_abduction_motor), calibrate_hip_abduction_motor(right_hip_abduction_motor))
    await multitask(center_hip_abduction_motor(left_hip_abduction_motor), center_hip_abduction_motor(right_hip_abduction_motor))


async def demo(calibrate=False):
    setup_motors()

    if calibrate:
        await calibration()

    await set_hip_flexion_motor_percentage(left_hip_flexion_motor, -100)
    await wait(1000)
    await multitask(
        set_hip_flexion_motor_percentage(left_hip_flexion_motor, 0), set_knee_flexion_motor_percentage(left_knee_flexion_motor, -100)
    )
    await wait(1000)


def loop():
    while True:
        pass


try:
    run_task(demo(calibrate=False))
    loop()
except SystemExit:
    run_task(teardown_motors())
