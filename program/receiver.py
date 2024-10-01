from pybricks.hubs import TechnicHub
from pybricks.tools import wait

observe_channel = 1
hub = TechnicHub(observe_channels=[observe_channel])
last_received_data = None

while True:
    received_data = hub.ble.observe(observe_channel)

    if received_data is None:
        print(f"No data received")
    elif received_data != last_received_data:
        print(f"Received data: {received_data}")
        last_received_data = received_data

    wait(10)
