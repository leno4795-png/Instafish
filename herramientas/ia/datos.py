import torch,numpy as np,json,sys
src,out=sys.argv[1],sys.argv[2]
db=torch.load(src+'/database.pt',map_location='cpu',weights_only=True)
L=db['labels'];print(type(L[0]),L[:3])
E=db['embeddings'].numpy().astype('float32'); L=np.array(L)
names=[db['labels_keys'][i]['label'] for i in range(639)]
key = (lambda i: names[i]) if L.dtype.kind in 'US' else (lambda i:i)
C=np.zeros((639,256),'float32'); cnt=np.zeros(639,int)
for i in range(639):
    msk=L==key(i); cnt[i]=msk.sum(); c=E[msk].mean(0); C[i]=c/(np.linalg.norm(c)+1e-10)
np.save(out+'/centroids.npy',C); np.save(out+'/counts.npy',cnt); print(cnt.min(),cnt.max())
# Centros de cada especie en int8 + nombres → peces.json (lo que lee ia.js)
import base64
q=np.clip(np.round(C*127),-127,127).astype(np.int8)
json.dump({"v":"9.2","fuente":"Fishial.ai (MIT)","n":639,"dim":256,"sp":names,"c":base64.b64encode(q.tobytes()).decode()},open(out+'/peces.json','w'),separators=(',',':'))
