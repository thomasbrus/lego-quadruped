from pybricks.parameters import Port, Direction
from pybricks.pupdevices import Motor


class HipMotor:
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


class HipActuatorMotor(HipMotor):
    def rpm(self):
        return 156

    def gears(self):
        return [[24, 8]]

    def range(self):
        return 90

    async def calibrate(self):
        await self.motor.run_until_stalled(speed=self.percentage_to_speed(100), duty_limit=30)


class HipAbductionMotor(HipMotor):
    def rpm(self):
        return 198

    def gears(self):
        return [[12, 36], [20, 28]]

    def range(self):
        return 45

    async def calibrate(self):
        await self.motor.run_until_stalled(speed=-self.percentage_to_speed(100), duty_limit=30)
