import torch, torch.nn as nn, torch.nn.functional as F, numpy as np, json, sys
from torchvision.models import convnext_tiny
src, out = sys.argv[1], sys.argv[2]
class AttentionPooling(nn.Module):
    def __init__(s,c): super().__init__(); s.attention_conv=nn.Conv2d(c,1,1)
    def forward(s,x):
        w=torch.sigmoid(s.attention_conv(x)); return (x*w).sum(dim=(2,3))/w.sum(dim=(2,3)).clamp(min=1e-6)
class ArcFaceHead(nn.Module):
    def __init__(s,d,n): super().__init__(); s.weight=nn.Parameter(torch.zeros(n,d)); s.s=30.0
class M(nn.Module):
    def __init__(s):
        super().__init__(); s.backbone=convnext_tiny(weights=None); s.pooling=AttentionPooling(768)
        s.embeddings=nn.Linear(768,256); s.fc_parallel=nn.Linear(768,639); s.arcface=ArcFaceHead(256,639)
    def forward(s,x):
        p=s.pooling(s.backbone.features(x)); e=F.normalize(s.embeddings(p),p=2,dim=1)
        arc=F.softmax(F.linear(e,F.normalize(s.arcface.weight))*30.0,dim=1)
        return e, arc, F.softmax(s.fc_parallel(p),dim=1)
m=M(); ck=torch.load(src+'/model.ckpt',map_location='cpu',weights_only=True)
m.load_state_dict(ck['model_state_dict'])
for p,sp in zip(m.parameters(), ck['ema_state_dict']['shadow_params']): p.data.copy_(sp)
m.eval()
torch.onnx.export(m, torch.randn(1,3,224,224), out+'/peces.onnx', input_names=['img'], output_names=['emb','arc','fc'], opset_version=17, dynamo=False)
print('ok')
