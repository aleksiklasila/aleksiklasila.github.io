# Writes models/memory_attention.onnx: the memory attention of SAM 2.1 for a
# fixed number of memory photos (track.ts). The published export
# (diffusionstudio/sam2.1-small-video-onnx-fp16) is fixed at seven, and that
# attention took 72 % of the tracking time; two, the photo the model was
# asked in and the previous one, follow objects as well once six tracks vote
# (2026-12-20, mean overlap with 24 masks checked by hand 0.975 against
# 0.976). fp16 inside, float32 inputs and outputs, as in the other graphs.
#
# The weights are those of the published graph, so the file holds only where
# they lie in it (ONNX external data): 0.3 instead of 20 MB in this
# repository. models.ts downloads the published file.
#
#   python tools/export-memory-attention.py [photos=2] [out]
#
# Needs torch, onnx, onnxruntime, huggingface_hub and transformers (5.27).
import sys

import numpy as np
import onnx
import onnxruntime
import torch
from huggingface_hub import hf_hub_download
from onnx import TensorProto, helper, numpy_helper
from transformers import Sam2VideoModel

photos = int(sys.argv[1]) if len(sys.argv) > 1 else 2
out = sys.argv[2] if len(sys.argv) > 2 else 'models/memory_attention.onnx'
TOKENS, POINTERS = 4096, 64
model = Sam2VideoModel.from_pretrained('facebook/sam2.1-hiera-small', dtype=torch.float32, attn_implementation='eager').eval()


class Graph(torch.nn.Module):
    def __init__(self, half):
        super().__init__()
        self.attention = model.memory_attention
        self.half = half

    def forward(self, current_vision_features, current_vision_position_embeddings, memory, memory_pos):
        inputs = [current_vision_features, current_vision_position_embeddings, memory, memory_pos]
        if self.half:
            inputs = [v.half() for v in inputs]
        y = self.attention(current_vision_features=inputs[0], memory=inputs[2], current_vision_position_embeddings=inputs[1],
                           memory_posision_embeddings=inputs[3], num_object_pointer_tokens=POINTERS)
        # [4096, 1, 256] as an image.
        return y.float().reshape(TOKENS, 1, 256).permute(1, 2, 0).reshape(1, 256, 64, 64)


rows = photos * TOKENS + POINTERS
torch.manual_seed(0)
example = (torch.randn(TOKENS, 1, 256), torch.randn(TOKENS, 1, 256), torch.randn(rows, 1, 64), torch.randn(rows, 1, 64))
with torch.no_grad():
    expected = Graph(False)(*example)
    model.half()
    # Rotary angles need their full precision.
    model.memory_attention.rotary_emb.float()
    torch.onnx.export(Graph(True), example, out, opset_version=17, dynamo=False,
                      input_names=['current_vision_features', 'current_vision_position_embeddings', 'memory', 'memory_pos'],
                      output_names=['conditioned_feats'])
# The exporter writes the position tables once for every use: share them.
graph = onnx.load(out)
shared, alias, kept = {}, {}, []
for node in graph.graph.node:
    for i, name in enumerate(node.input):
        node.input[i] = alias.get(name, name)
    if node.op_type == 'Constant' and node.attribute[0].HasField('t'):
        t = node.attribute[0].t
        first = shared.setdefault((t.data_type, tuple(t.dims), t.raw_data), node.output[0])
        if first != node.output[0]:
            alias[node.output[0]] = first
            continue
    kept.append(node)
del graph.graph.node[:]
graph.graph.node.extend(kept)

# Weights come from the published file, where most are stored transposed.
NAME = 'memory_attention.onnx'
published = hf_hub_download('diffusionstudio/sam2.1-small-video-onnx-fp16', 'onnx/' + NAME, revision='927ecec6e6ae2727d0af7720eefdb07f2efe4689')
with open(published, 'rb') as f:
    data = f.read()
first = []
for t in graph.graph.initializer:
    if len(t.raw_data) < 1024:
        continue
    value, at = numpy_helper.to_array(t), data.find(t.raw_data)
    if at < 0:
        value = value.T
        at = data.find(value.tobytes())
        if at < 0:
            raise SystemExit('not in the published file: ' + t.name)
        first.append(helper.make_node('Transpose', [t.name + '_t'], [t.name], perm=[1, 0]))
        t.name += '_t'
        t.dims[:] = value.shape
    size = len(t.raw_data)
    t.ClearField('raw_data')
    t.data_location = TensorProto.EXTERNAL
    for key, v in (('location', NAME), ('offset', at), ('length', size)):
        t.external_data.add(key=key, value=str(v))
# The rotary tables repeat: one half by column, the other by row.
rest = []
for node in graph.graph.node:
    t = node.attribute[0].t if node.op_type == 'Constant' and node.attribute[0].HasField('t') else None
    if t is None or len(t.raw_data) < 1 << 20:
        rest.append(node)
        continue
    table, name = numpy_helper.to_array(t).reshape(64, 64, 256), node.output[0]
    columns, rows_ = table[:1, :, :128], table[:, :1, 128:]
    whole = np.concatenate([np.broadcast_to(columns, (64, 64, 128)), np.broadcast_to(rows_, (64, 64, 128))], 2)
    if not np.array_equal(whole, table):
        raise SystemExit('unexpected rotary table')
    graph.graph.initializer.extend([
        numpy_helper.from_array(columns.copy(), name + '_c'), numpy_helper.from_array(rows_.copy(), name + '_r'),
        numpy_helper.from_array(np.array([64, 64, 128]), name + '_s'), numpy_helper.from_array(np.array([1, TOKENS, 256]), name + '_w')])
    first += [helper.make_node('Expand', [name + '_c', name + '_s'], [name + '_ce']), helper.make_node('Expand', [name + '_r', name + '_s'], [name + '_re']),
              helper.make_node('Concat', [name + '_ce', name + '_re'], [name + '_a'], axis=2), helper.make_node('Reshape', [name + '_a', name + '_w'], [name])]
del graph.graph.node[:]
graph.graph.node.extend(first + rest)
onnx.save(graph, out)
options = onnxruntime.SessionOptions()
options.add_external_initializers_from_files_in_memory([NAME], [data], [len(data)])
session = onnxruntime.InferenceSession(graph.SerializeToString(), options, providers=['CPUExecutionProvider'])
names = [i.name for i in session.get_inputs()]
got = torch.from_numpy(session.run(None, {n: v.numpy() for n, v in zip(names, example)})[0])
print('nodes', len(graph.graph.node), 'bytes', graph.ByteSize(), 'largest difference', float((got - expected).abs().max()), 'of', float(expected.abs().max()))
