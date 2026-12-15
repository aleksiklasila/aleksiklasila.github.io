"""Optional photo validator tests. Run with python -m unittest discover -s tests."""
import unittest

import numpy as np

from tools.photo_tracks import triangulate


def camera(x, y_error=0):
    # A stationary feature at (0, 0, -2) seen by translated WebXR cameras.
    return dict(matrix=np.array([[200, 0, -64, -200*x],
                                 [0, -200, -48, 0],
                                 [0, 0, -1, 0]]),
                origin=np.array([x, 0, 0]),
                points=np.array([[64 - 100*x, 48 + y_error]]))


class PhotoChecks(unittest.TestCase):
    def samples(self, step=.2, error=0, closing_id=0):
        group = [camera(-step), camera(0, error), camera(step)]
        return list(triangulate(group, {0: 0}, {0: 0}, {0: closing_id}, 3))

    def test_reference_depth_without_sensor_input(self):
        point, = self.samples()
        np.testing.assert_allclose(point[:3], [64, 48, 2], atol=1e-8)

    def test_reject_weak_baseline_outlier_and_incomplete_cycle(self):
        self.assertEqual(self.samples(step=.01), [])
        self.assertEqual(self.samples(error=8), [])
        self.assertEqual(self.samples(closing_id=1), [])
