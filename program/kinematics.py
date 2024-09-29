from pybricks.tools import vector, Matrix
from umath import radians
from urandom import random
from geometry import vector_length, rotation_matrix_x, rotation_matrix_y, translation_matrix


def leg_forward_kinematics(angles):
    angles = [radians(angle) for angle in angles]

    # Initial transformation matrix
    transformation_matrix = Matrix([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]])

    # Transformation 1: Rotate around X and then translate along Y
    transformation_matrix *= rotation_matrix_x(angles[0]) * translation_matrix(0, -5, 0)

    # Transformation 2: Rotate around Y and then translate along Z
    transformation_matrix *= rotation_matrix_y(angles[1]) * translation_matrix(0, 0, -7)

    # Transformation 3: Rotate around Y again and then translate along Z
    transformation_matrix *= rotation_matrix_y(angles[2]) * translation_matrix(0, 0, -9)

    x = transformation_matrix[0, 3]
    y = transformation_matrix[1, 3]
    z = transformation_matrix[2, 3]

    return vector(x, y, z)


MAX_ERROR = 0.1
MAX_ITERATIONS = 250


def leg_inverse_kinematics(initial_angles, target_position):
    angles = initial_angles
    error = calculate_error(leg_forward_kinematics(angles), target_position)
    iterations = 0

    while error > MAX_ERROR and iterations < MAX_ITERATIONS:
        angles = optimize_angles(target_position, angles)
        error = calculate_error(leg_forward_kinematics(angles), target_position)
        iterations += 1

    solved = error < MAX_ERROR

    return (angles, solved, error, iterations)


def optimize_angles(target_position, angles):
    mutations = generate_mutations(scale=1 + calculate_error(leg_forward_kinematics(angles), target_position))
    best_mutation = find_best_mutation(mutations, angles, target_position)

    return [angle + best_mutation[i] for i, angle in enumerate(angles)]


def generate_mutations(scale=1):
    mutations = []

    for _ in range(24):
        mutations.append([(-1 + 2 * random()) * scale, -1 + 2 * random() * scale, -1 + 2 * random() * scale])

    return mutations


def find_best_mutation(mutations, angles, target_position):
    best_distance = float("inf")
    best_mutation = None

    for mutation in mutations:
        updated_angles = [angle + mutation[i] for i, angle in enumerate(angles)]
        distance = calculate_error(leg_forward_kinematics(updated_angles), target_position)

        if distance < best_distance:
            best_distance = distance
            best_mutation = mutation

    return best_mutation


def calculate_error(position, target_position):
    return vector_length(target_position - position)
