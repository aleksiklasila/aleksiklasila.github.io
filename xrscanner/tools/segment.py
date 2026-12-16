"""Generate per-photo U²-NetP probabilities for a local replay experiment."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import zipfile
import zlib

import cv2
import numpy as np


# rembg v0.0.0 release, u2netp.onnx. Load only the tested weights.
CHECKSUM = "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8"


def predict(net, jpeg):
    image = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Unreadable photo")
    rgb = cv2.resize(image, (320, 320))[:, :, ::-1].astype(np.float32)
    rgb /= max(1, rgb.max())
    rgb = (rgb - [.485, .456, .406]) / [.229, .224, .225]
    net.setInput(rgb.transpose(2, 0, 1)[None].astype(np.float32))
    probability = net.forward("1959")[0, 0]
    return np.rint(probability.clip(0, 1) * 255).astype(np.uint8)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("recording", type=Path)
    parser.add_argument("model", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    weights = args.model.read_bytes()
    if hashlib.sha256(weights).hexdigest() != CHECKSUM:
        parser.error("Expected the rembg U²-NetP ONNX model")
    cv2.setNumThreads(4)
    net = cv2.dnn.readNetFromONNX(np.frombuffer(weights, np.uint8))
    masks = {}
    with args.recording.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    with zipfile.ZipFile(args.recording) as archive:
        for i, line in enumerate(archive.open("frames.jsonl")):
            path = json.loads(line).get("imagePath")
            if path:
                mask = predict(net, archive.read(path))
                masks[i] = base64.b64encode(zlib.compress(mask.tobytes())).decode("ascii")
    if not masks:
        parser.error("This recording has no paired photos")
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(dict(sha256=digest, model="u2netp", masks=masks), out)


if __name__ == "__main__":
    main()
