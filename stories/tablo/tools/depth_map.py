"""Derinlik haritası (Depth Anything V2 small, ONNX). usage: depth_map.py MODEL.onnx IMG OUT.png  (beyaz = yakın)"""
import sys,numpy as np,onnxruntime as ort
from PIL import Image
m,src,out=sys.argv[1:4]
s=ort.InferenceSession(m,providers=['CPUExecutionProvider'])
im=Image.open(src).convert('RGB');W,H=im.size
x=np.asarray(im.resize((1022,532),Image.BICUBIC),np.float32)/255
x=(x-[0.485,0.456,0.406])/[0.229,0.224,0.225]
d=s.run(None,{'pixel_values':x.transpose(2,0,1)[None].astype(np.float32)})[0][0]
d=(d-d.min())/(d.max()-d.min()+1e-6)
Image.fromarray((d*255).astype(np.uint8)).resize((W,H),Image.BICUBIC).save(out)
print('ok',out)
