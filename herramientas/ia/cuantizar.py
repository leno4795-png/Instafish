import sys, numpy as np, onnxruntime as ort
from onnxruntime.quantization import quantize_dynamic, QuantType
from onnxruntime.quantization.shape_inference import quant_pre_process
d=sys.argv[1]
quant_pre_process(d+'/peces.onnx', d+'/pre.onnx', skip_symbolic_shape=True)
quantize_dynamic(d+'/pre.onnx', d+'/peces-q8.onnx', op_types_to_quantize=['MatMul','Gemm'], weight_type=QuantType.QUInt8, per_channel=False)
a=ort.InferenceSession(d+'/peces.onnx'); b=ort.InferenceSession(d+'/peces-q8.onnx')
rng=np.random.default_rng(0)
for _ in range(3):
    x=rng.standard_normal((1,3,224,224)).astype('float32')
    ea=a.run(None,{'img':x}); eb=b.run(None,{'img':x})
    print('cos emb', float((ea[0]*eb[0]).sum()), 'top fc', ea[2].argmax(), eb[2].argmax())
