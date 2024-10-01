from pybricks.hubs import TechnicHub
from pybricks.tools import wait
from urandom import randint

hub = TechnicHub(broadcast_channel=1)

while True:
    n = randint(0, 100)
    hub.ble.broadcast(f"hello: {n}")
    print(f"Broadcasted data: {n}")

    wait(1000)
