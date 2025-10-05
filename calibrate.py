# pybricksdev run ble calibrate.py
from pybricks.hubs import PrimeHub
from pybricks.parameters import Port, Color
from pybricks.tools import wait, multitask, run_task
from motors import HipActuatorMotor, HipAbductionMotor


hub = PrimeHub()

# - O -
# F - E
# D - C
# B - A

front_left_hip_actuator_motor = HipActuatorMotor(Port.F)
front_right_hip_actuator_motor = HipActuatorMotor(Port.E)

left_hip_abduction_motor = HipAbductionMotor(Port.D)
right_hip_abduction_motor = HipAbductionMotor(Port.C)

back_left_hip_actuator_motor = HipActuatorMotor(Port.B)
back_right_hip_actuator_motor = HipActuatorMotor(Port.A)


def motors():
    return [
        front_left_hip_actuator_motor,
        front_right_hip_actuator_motor,
        left_hip_abduction_motor,
        right_hip_abduction_motor,
        back_left_hip_actuator_motor,
        back_right_hip_actuator_motor,
    ]


def angle_percentages():
    return [
        front_left_hip_actuator_motor.angle_percentage(),
        front_right_hip_actuator_motor.angle_percentage(),
        left_hip_abduction_motor.angle_percentage(),
        right_hip_abduction_motor.angle_percentage(),
        back_left_hip_actuator_motor.angle_percentage(),
        back_right_hip_actuator_motor.angle_percentage(),
    ]


def write_angle_percentages_to_storage():
    write = bytes([int(round(angle_percentage, 0)) + 100 for angle_percentage in angle_percentages()])
    print(f"Writing angles to storage: {list(write)}")
    hub.system.storage(0, write=write)


def read_angle_percentages_from_storage():
    data = hub.system.storage(0, read=6)

    if data:
        return [value - 100 for value in list(data)]
    else:
        return None


async def calibrate(force=False):
    print("Calibrating motors...")
    hub.light.on(Color.RED)

    if (storage_angle_percenatages := read_angle_percentages_from_storage()) and not force:
        print("Resetting motor angles from storage.")
        for motor, angle_percentage in zip(motors(), storage_angle_percenatages):
            motor.reset_angle(angle_percentage)
    else:
        print("Performing full calibration...")
        hub.light.on(Color.ORANGE)
        await multitask(*[motor.calibrate(100) for motor in motors()])
        [motor.reset_angle(100) for motor in motors()]

    print("Done calibrating motors.")
    hub.light.on(Color.GREEN)

    await wait(500)


async def main():
    print("Starting main program...")
    hub.light.on(Color.RED)

    print("Centering hip abduction motors...")
    await multitask(
        left_hip_abduction_motor.run_target(speed_percentage=100, target_angle_percentage=0),
        right_hip_abduction_motor.run_target(speed_percentage=100, target_angle_percentage=0),
    )

    if front_left_hip_actuator_motor.angle_percentage() > 0:
        print("Extending hip actuator motors...")

        await multitask(
            front_left_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=-90),
            front_right_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=-90),
            back_left_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=-90),
            back_right_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=-90),
        )
    else:
        print("Retracting hip actuator motors...")

        await multitask(
            front_left_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=90),
            front_right_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=90),
            back_left_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=90),
            back_right_hip_actuator_motor.run_target(speed_percentage=100, target_angle_percentage=90),
        )

    print("Done with main program.")
    hub.light.on(Color.GREEN)

    await wait(500)


try:
    run_task(calibrate(False))
    run_task(main())
finally:
    write_angle_percentages_to_storage()
