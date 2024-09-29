from pybricks.pupdevices import Motor
from pybricks.parameters import Direction


# A function or method that just does nothing.
def do_nothing(*args, **kwargs):
    return 0


# A class that does nothing and allows any method calls.
class NoneMotor:
    def __getattr__(self, name):
        return do_nothing


# Helper function that creates a Motor-like object, but
# suppresses exceptions about motors not being connected.
def MaybeMotor(port, direction=Direction.CLOCKWISE):
    try:
        # Give a normal motor object if such device is connected.
        return Motor(port, direction)
    except OSError:
        return NoneMotor()
