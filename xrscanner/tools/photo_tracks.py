"""Extract sparse depth references from a local XR Scanner photo ZIP.

Only the camera matrices and JPEGs participate in triangulation. The replay
tool evaluates both the input depth and mesh on the resulting rays.
"""
import argparse
import hashlib
import json
import zipfile
from itertools import combinations

import cv2
import numpy as np


def camera(archive, row, detector):
    image = cv2.imdecode(np.frombuffer(archive.read(row["imagePath"]), np.uint8), 0)
    if image is None:
        raise ValueError(f"Unreadable photo for frame {row['id']}")
    h, w = image.shape
    projection = np.asarray(row["projection"]).reshape(4, 4).T
    pose = np.asarray(row["pose"]).reshape(4, 4).T
    clip = projection @ np.linalg.inv(pose)
    # Homogeneous top-left pixel coordinates. The divisor is axial depth.
    matrix = np.stack([w * .5 * (clip[0] + clip[3]),
                       h * .5 * (clip[3] - clip[1]), clip[3]])
    keys, desc = detector.detectAndCompute(image, None)
    points = np.array([k.pt for k in keys]).reshape(-1, 2) + .5
    return dict(id=row["id"], width=w, height=h, matrix=matrix,
                points=points, desc=desc, origin=pose[:3, 3])


def match(a, b):
    if a is None or b is None or len(b) < 2:
        return {}
    return {i.queryIdx: i.trainIdx for i, j in cv2.BFMatcher().knnMatch(a, b, k=2)
            if i.distance < .75 * j.distance}


def triangulate(cameras, ab, bc, ac, far):
    # Require the same correspondence around all three sides of the cycle.
    triples = [(i, j, bc[j]) for i, j in ab.items() if j in bc and ac.get(i) == bc[j]]
    if not triples:
        return
    matrices = np.stack([c["matrix"] for c in cameras])
    uv = np.stack([c["points"][ids] for c, ids in zip(cameras, np.asarray(triples).T)], axis=1)
    # Solve the six homogeneous projection equations for each 3D point.
    equations = matrices[:, :2] - uv[:, :, :, None] * matrices[:, 2:, :]
    xyz = np.linalg.svd(equations.reshape(-1, 6, 4), full_matrices=False)[2][:, -1]
    with np.errstate(divide="ignore", invalid="ignore"):
        xyz = xyz / xyz[:, 3:]
        projected = (xyz @ matrices.reshape(-1, 4).T).reshape(-1, 3, 3)
        depth = projected[:, :, 2]
        residual = projected[:, :, :2] / depth[:, :, None] - uv
        error = np.max(np.linalg.norm(residual, axis=2), axis=1)
        rays = xyz[:, None, :3] - np.stack([c["origin"] for c in cameras])
        rays /= np.linalg.norm(rays, axis=2, keepdims=True)
        cosine = np.sum(rays[:, 0] * rays[:, 2], axis=1)
    # Reject weak baselines, points behind any camera, and poor reprojections.
    for k in range(len(triples)):
        if (error[k] < 1.25 and cosine[k] < np.cos(np.radians(6))
                and depth[k].min() > 0 and .3 <= depth[k, 1] <= far):
            yield [*uv[k, 1], depth[k, 1], cosine[k], error[k]]


def extract(archive):
    far = json.loads(archive.read("manifest.json"))["info"]["options"]["maxDepth"]
    rows = [r for r in map(json.loads, archive.read("frames.jsonl").splitlines()) if r.get("imagePath")]
    detector = cv2.SIFT_create(nfeatures=800, contrastThreshold=.015)
    frames, matches = {}, {}
    for i in range(len(rows)):
        # Bound memory to the current photo and three on either side.
        frames.pop(i - 4, None)
        matches = {pair: v for pair, v in matches.items() if pair[0] in frames}
        for j in range(max(0, i - 3), min(i + 4, len(rows))):
            if j not in frames:
                frames[j] = camera(archive, rows[j], detector)
        for a, b in combinations(frames, 2):
            if (a, b) not in matches:
                matches[a, b] = match(frames[a]["desc"], frames[b]["desc"])
        best = {}
        for a in range(max(0, i - 3), i):
            for b in range(i + 1, min(i + 4, len(rows))):
                group = [frames[a], frames[i], frames[b]]
                for point in triangulate(group, matches[a, i], matches[i, b], matches[a, b], far):
                    key = tuple(int(q) for q in point[:2])
                    if key not in best or point[3] < best[key][3]:
                        best[key] = point
        if best:
            yield dict(id=frames[i]["id"], width=frames[i]["width"], height=frames[i]["height"],
                       samples=[p[:3] for p in best.values()])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip")
    parser.add_argument("output")
    args = parser.parse_args()
    with open(args.zip, "rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    with zipfile.ZipFile(args.zip) as archive:
        tracks = list(extract(archive))
    if not tracks:
        parser.error("No usable three-photo matches. Check images, camera motion and scene detail.")
    with open(args.output, "x", encoding="utf-8") as out:
        json.dump(dict(sha256=digest, frames=tracks), out, allow_nan=False)
    print(f"{sum(len(t['samples']) for t in tracks)} samples across {len(tracks)} photos")
