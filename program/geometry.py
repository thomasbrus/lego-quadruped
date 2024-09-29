from pybricks.tools import Matrix, vector
from umath import sin, cos


def vector_length(vector):
    return (vector[0] ** 2 + vector[1] ** 2 + vector[2] ** 2) ** 0.5


def rotation_matrix_x(angle):
    """Returns a 4x4 rotation matrix for rotation around the X-axis."""
    return Matrix([[1, 0, 0, 0], [0, cos(angle), -sin(angle), 0], [0, sin(angle), cos(angle), 0], [0, 0, 0, 1]])


def rotation_matrix_y(angle):
    """Returns a 4x4 rotation matrix for rotation around the Y-axis."""
    return Matrix([[cos(angle), 0, sin(angle), 0], [0, 1, 0, 0], [-sin(angle), 0, cos(angle), 0], [0, 0, 0, 1]])


def translation_matrix(x, y, z):
    """Returns a 4x4 translation matrix."""
    return Matrix([[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, z], [0, 0, 0, 1]])
