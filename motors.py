from pybricks.parameters import Port, Direction, Stop
from pybricks.pupdevices import Motor


class HipMotor:
    def __init__(self, port: Port, positive_direction=Direction.CLOCKWISE):
        self.motor = Motor(port, positive_direction=positive_direction)

    def rpm(self):
        raise NotImplementedError

    def range(self):
        raise NotImplementedError

    def rpm_to_dps(self):
        return self.rpm() * 6

    def percentage_to_speed(self, percentage):
        return percentage / 100 * self.rpm_to_dps()

    def angle_from_percentage(self, percentage):
        return percentage / 100 * (self.range() / 2)

    def angle_percentage(self):
        return (self.motor.angle() / (self.range() / 2)) * 100

    async def calibrate(self, speed_percentage):
        raise NotImplementedError

    def reset_angle(self, reset_angle_percentage):
        target_angle = self.angle_from_percentage(reset_angle_percentage)
        print(f"Resetting motor angle from {self.motor.angle()} to {target_angle}")
        self.motor.reset_angle(target_angle)

    async def run_target(self, speed_percentage: int, target_angle_percentage: int):
        speed = self.percentage_to_speed(speed_percentage)
        target_angle = self.angle_from_percentage(target_angle_percentage)

        print(f"Running motor from angle {self.motor.angle()} to target angle {target_angle} at speed {speed}")

        await self.motor.run_target(speed=speed, target_angle=target_angle)


class HipActuatorMotor(HipMotor):
    def rpm(self):
        return 156

    def range(self):
        return 15927 / (24 / 8)

    async def calibrate(self, speed_percentage=100):
        await self.motor.run_until_stalled(speed=self.percentage_to_speed(speed_percentage), duty_limit=50, then=Stop.BRAKE)


class HipAbductionMotor(HipMotor):
    def rpm(self):
        return 198

    def range(self):
        return 644 / ((12 / 36) * (20 / 28))

    async def calibrate(self, speed_percentage=100):
        await self.motor.run_until_stalled(speed=self.percentage_to_speed(speed_percentage), duty_limit=25, then=Stop.BRAKE)
