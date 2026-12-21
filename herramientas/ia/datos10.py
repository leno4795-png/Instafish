import torch,sys,json,base64,numpy as np
m=torch.jit.load(sys.argv[1],map_location='cpu'); out=sys.argv[2]
cm=json.loads(bytes(m.class_mapping_json_bytes.tolist()).decode())
n=len(cm); sp=[cm[str(i)]['label'] for i in range(n)]
C=m.natural_centroids.float().numpy(); L=m.natural_labels.long().numpy()
C=C/np.linalg.norm(C,axis=1,keepdims=True)
q=np.clip(np.round(C*127),-127,127).astype(np.int8)
print(C.shape, np.bincount(L).min(), np.bincount(L).max(), [x for x in dir(m.model.arcface_head) if not x.startswith('_')][:5], float(m.model.arcface_head.s))
json.dump({"v":"10.2","fuente":"Fishial.ai (MIT)","n":n,"dim":768,"sp":sp,"cl":L.tolist(),"c":base64.b64encode(q.tobytes()).decode()},open(out+'/peces.json','w'),separators=(',',':'))
