import torch,sys,numpy as np
m=torch.jit.load(sys.argv[1],map_location='cpu').eval()
# El tamaño de entrada es fijo (154x434 → 11x31 parches), así que este reescalado de posiciones es la identidad
torch.onnx.register_custom_op_symbolic('aten::_upsample_bicubic2d_aa', lambda g, inp, *a: inp, 17)
x=torch.randn(1,3,154,434)
torch.onnx.export(m, (x,), sys.argv[2], input_names=['img'], output_names=['emb','logits'], opset_version=17, dynamo=False)
import onnxruntime as ort
s=ort.InferenceSession(sys.argv[2])
for _ in range(2):
    x=torch.randn(1,3,154,434)
    with torch.no_grad(): a=m(x)
    b=s.run(None,{'img':x.numpy()})
    print('diff emb', float(np.abs(a[0].numpy()-b[0]).max()), 'top', a[1].argmax().item(), b[1].argmax(), b[1].shape)
