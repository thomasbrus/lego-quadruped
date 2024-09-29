# $ pybricksdev run ble calibrate.py
from pybricks.hubs import TechnicHub
from pybricks.parameters import Port, Button, Color
from motors import MaybeMotor, NoneMotor
from pybricks.iodevices import XboxController

hub = TechnicHub()
hub.light.on(Color.RED)

controller = XboxController()

hub.light.off()
controller.rumble(50)


def set_corresponding_light(index):
    if index == 0:
        hub.light.on(Color.GREEN)
    elif index == 1:
        hub.light.on(Color.RED)
    elif index == 2:
        hub.light.on(Color.BLUE)
    elif index == 3:
        hub.light.on(Color.YELLOW)


motor_a = MaybeMotor(Port.A)
motor_b = MaybeMotor(Port.B)
motor_c = MaybeMotor(Port.C)
motor_d = MaybeMotor(Port.D)
motors = [motor_a, motor_b, motor_c, motor_d]

index = 0

while index < len(motors) and isinstance(motors[index], NoneMotor):
    index += 1

set_corresponding_light(index)

while True:
    pressed_buttons = controller.buttons.pressed()

    if Button.GUIDE in pressed_buttons:
        for motor in motors:
            motor.reset_angle(0)
        hub.system.shutdown()
        break

    left, right = controller.triggers()
    motors[index].dc(right - left)

    if Button.A in pressed_buttons:
        index = 0
        set_corresponding_light(index)

    if Button.B in pressed_buttons:
        index = 1
        set_corresponding_light(index)

    if Button.X in pressed_buttons:
        index = 2
        set_corresponding_light(index)

    if Button.Y in pressed_buttons:
        index = 3
        set_corresponding_light(index)
