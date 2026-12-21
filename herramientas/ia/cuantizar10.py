import sys, numpy as np, onnxruntime as ort
from onnxruntime.quantization import quantize_dynamic, QuantType
from onnxruntime.quantization.shape_inference import quant_pre_process
d=sys.argv[1]
quant_pre_process(d+'/p10.onnx', d+'/pre.onnx', skip_symbolic_shape=True)
quantize_dynamic(d+'/pre.onnx', d+'/p10-q8.onnx', op_types_to_quantize=['MatMul','Gemm'], weight_type=QuantType.QUInt8)
a=ort.InferenceSession(d+'/p10.onnx'); b=ort.InferenceSession(d+'/p10-q8.onnx'); rng=np.random.default_rng(1)
for _ in range(3):
    x=rng.standard_normal((1,3,154,434)).astype('float32')*.5; ea=a.run(None,{'img':x}); eb=b.run(None,{'img':x})
    na=ea[0]/np.linalg.norm(ea[0]); nb=eb[0]/np.linalg.norm(eb[0]); print('cos',float((na*nb).sum()), ea[1].argmax(), eb[1].argmax(), ea[0].shape)
