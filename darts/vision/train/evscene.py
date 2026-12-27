import sys; F=sys.argv[1:]; sys.argv=['x']; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import torch,json,gnet,trainfull as T; torch.set_num_threads(1)
for f in F:
    n=gnet.load(f) if f.endswith('.onnx') else gnet.GNet()
    if f.endswith('.pt'): b=gnet.load(T.W+'base/vision/darts.onnx'); b.load_state_dict(torch.load(f,weights_only=True)); n=b
    for s in ('te-scene','te'): print(f,s,json.dumps(T.evaluate(n,T.W+f'full/{s}.pkl',400),indent=0),flush=True)
