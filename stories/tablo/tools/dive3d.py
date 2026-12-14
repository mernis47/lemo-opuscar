"""2.5D 'tabloya gir' kamera: derinlik haritasıyla paralaks dolly.
usage: dive3d.py IMG DEPTH OUT.mp4 W H DUR keys.json
keys: [[t, cx, cy, h, z, sway], ...]  (cx,cy,h kaynak px; z 0..0.85 ileri hareket; sway yatay salınım px)"""
import sys,json,math,subprocess,numpy as np,cv2
img,dep,out,W,H,DUR,kf=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),float(sys.argv[6]),sys.argv[7]
K=json.load(open(kf));FPS=30
S=cv2.imread(img,cv2.IMREAD_COLOR);SH,SW=S.shape[:2]
D=cv2.imread(dep,cv2.IMREAD_GRAYSCALE).astype(np.float32)/255;D=cv2.resize(D,(SW,SH));D=cv2.GaussianBlur(D,(0,0),3)
ease=lambda u:0.5-0.5*math.cos(math.pi*max(0,min(1,u)))
def at(t):
  if t<=K[0][0]: return K[0][1:]
  for a,b in zip(K,K[1:]):
    if a[0]<=t<=b[0]:
      u=ease((t-a[0])/(b[0]-a[0]));return [a[i]+(b[i]-a[i])*u for i in range(1,len(a))]
  return K[-1][1:]
gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','18','-preset','medium','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE)
for i in range(int(DUR*FPS)):
  t=i/FPS;cx,cy,h,z,sw=at(t);w=h*W/H
  # output pixel -> source on the "screen plane"
  qx=cx-w/2+gx*w/W+sw*0;qy=cy-h/2+gy*h/H
  px,py=qx.copy(),qy.copy()
  for _ in range(3):
    d=cv2.remap(D,px,py,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    s=1/(1-z*(0.82+0.18*d))          # near pixels grow faster
    off=sw*(d-0.5)                    # lateral parallax
    px=cx+(qx-cx)/s+off;py=cy+(qy-cy)/s
  f=cv2.remap(S,px,py,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
  p.stdin.write(f.tobytes())
p.stdin.close();p.wait();print('ok',out)
