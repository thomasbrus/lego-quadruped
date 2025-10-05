# pybricksdev run ble program.py
from pybricks.hubs import PrimeHub
from pybricks.parameters import Port, Color
from pybricks.tools import wait, multitask, run_task
from motors import HipActuatorMotor, HipAbductionMotor


hub = PrimeHub()

# - O -
# F - E
# D - C
# B - A

back_right_hip_actuator_motor = HipActuatorMotor(Port.A)
back_left_hip_actuator_motor = HipActuatorMotor(Port.B)

right_hip_abduction_motor = HipAbductionMotor(Port.C)
left_hip_abduction_motor = HipAbductionMotor(Port.D)

front_right_hip_actuator_motor = HipActuatorMotor(Port.E)
front_left_hip_actuator_motor = HipActuatorMotor(Port.F)


async def main():
    print("Calibrating motors...")
    hub.light.on(Color.RED)

    await multitask(
        front_left_hip_actuator_motor.calibrate(),
        front_right_hip_actuator_motor.calibrate(),
        back_left_hip_actuator_motor.calibrate(),
        back_right_hip_actuator_motor.calibrate(),
    )

    print("Done calibrating motors")
    hub.light.on(Color.GREEN)

    await wait(500)


run_task(main())
