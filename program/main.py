from pybricks.hubs import TechnicHub
from kinematics import leg_forward_kinematics, leg_inverse_kinematics
from umath import radians

hub = TechnicHub()

initial_angles = (0, 0, 0)

target_position = leg_forward_kinematics((0, -15, 40))
solved_angles, solved, error, iterations = leg_inverse_kinematics(initial_angles, target_position)
solved_position = leg_forward_kinematics(solved_angles)

print(f"Target position: {target_position}")
print(f"Solved position: {solved_position}")
print(f"Solved angles: {solved_angles}, solved: {solved}, error: {error}, iterations: {iterations}")

hub.system.shutdown()
