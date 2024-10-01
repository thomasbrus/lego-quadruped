from pybricks.hubs import TechnicHub
from pybricks.pupdevices import Motor
from pybricks.parameters import Port
from pybricks.tools import wait

observe_channel = 1
hub = TechnicHub(observe_channels=[observe_channel], broadcast_channel=2)

motor_a = Motor(Port.A, reset_angle=False, gears=[[12, 20], [1, 24]])
motor_b = Motor(Port.B, reset_angle=False, gears=[[12, 20], [1, 24]])
motor_c = Motor(Port.C, reset_angle=False, gears=[[28, 20], [1, 1], [1, 60]])
motor_d = Motor(Port.D, reset_angle=False, gears=[[28, 20], [1, 1], [1, 60]])

motors = [motor_a, motor_b, motor_c, motor_d]

min_angles = [-10, -10, -90, -90]
max_angles = [90, 90, 0, 0]


def handle_received_data(received_data):
    for i, (target_angle, speed) in enumerate(received_data):
        clamped_angle = clamp_angle(target_angle, min_angles[i], max_angles[i])
        motors[i].run_target(target_angle=clamped_angle, speed=speed, wait=False)


def handle_no_data():
    for motor in motors:
        motor.stop()


def clamp_angle(angle, min_angle, max_angle):
    return max(min(angle, max_angle), min_angle)


while True:
    received_data = hub.ble.observe(observe_channel)

    if received_data is None:
        handle_no_data()
    else:
        handle_received_data(received_data)

    # The total data size is quite limited (26 bytes).
    # True and False take 1 byte each. float takes 5 bytes. int takes 2 to 5 bytes depending on how big the number is.
    # str and bytes take the number of bytes in the object plus one extra byte.
    broadcast_data = [motor.angle() for motor in motors]
    hub.ble.broadcast(broadcast_data)

    wait(10)
