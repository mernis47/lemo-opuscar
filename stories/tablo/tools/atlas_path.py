"""Atlas kamera dalışları. usage: atlas_path.py DIR paths.json [isim ...]
DIR/atlas/pose.json (images2PosedRGBD yanıtı) + depth.exr gerekir.
paths.json: {"prompt": "...", "map": [x0, sx, sy],   # kaynak px -> 1280x720 grid: u=(X-x0)*sx, v=Y*sy
  "shots": {"ad": {"dur": 10.4, "keys": [[u, [X,Y], dist, dy, dx], ...]}}}
  key: u=0..1 zaman, [X,Y]=bakılan nokta (kaynak px), dist=noktaya uzaklık (m),
  dy/dx = kameranın noktaya göre yükseklik/yan kayması (m; dy<0 alttan bakış)."""
import sys,json,math,os,time,urllib.request,subprocess,concurrent.futures as cf
import numpy as np,OpenEXR
D=sys.argv[1];P=json.load(open(sys.argv[2]));only=sys.argv[3:]
A=D+'/atlas';API='https://api.atlas.worldlabs.ai/api/v2'
pose=json.load(open(A+'/pose.json'))['response']['frames'][0]
cam=pose['camera'];I=cam['intrinsics'];p0=np.array(cam['extrinsics']['position'])
dep=list(OpenEXR.File(A+'/depth.exr').channels().values())[0].pixels.astype(np.float32)
FPS=24
def q2m(q):
  x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
R0=q2m(cam['extrinsics']['quaternion'])
def m2q(m):
  t=m.trace()
  if t>0: s=math.sqrt(t+1)*2;return [(m[2,1]-m[1,2])/s,(m[0,2]-m[2,0])/s,(m[1,0]-m[0,1])/s,0.25*s]
  i=int(np.argmax(np.diag(m)))
  if i==0: s=math.sqrt(1+m[0,0]-m[1,1]-m[2,2])*2;return [0.25*s,(m[0,1]+m[1,0])/s,(m[0,2]+m[2,0])/s,(m[2,1]-m[1,2])/s]
  if i==1: s=math.sqrt(1+m[1,1]-m[0,0]-m[2,2])*2;return [(m[0,1]+m[1,0])/s,0.25*s,(m[1,2]+m[2,1])/s,(m[0,2]-m[2,0])/s]
  s=math.sqrt(1+m[2,2]-m[0,0]-m[1,1])*2;return [(m[0,2]+m[2,0])/s,(m[1,2]+m[2,1])/s,0.25*s,(m[1,0]-m[0,1])/s]
x0,sx,sy=P['map']
def world(XY):
  u=(XY[0]-x0)*sx;v=XY[1]*sy;ui,vi=int(min(max(u,0),I['width']-1)),int(min(max(v,0),I['height']-1))
  patch=dep[max(0,vi-6):vi+7,max(0,ui-6):ui+7];z=float(np.nanmedian(patch))
  d=np.array([(u-I['cx'])/I['fx']*z,-(v-I['cy'])/I['fy']*z,-z]);return R0@d+p0
def look(pos,tgt):
  f=tgt-pos;f/=np.linalg.norm(f);zc=-f;up=np.array([0,1.0,0])
  xc=np.cross(up,zc);xc/=np.linalg.norm(xc);yc=np.cross(zc,xc)
  return m2q(np.stack([xc,yc,zc],1))
ease=lambda u:0.5-0.5*math.cos(math.pi*max(0,min(1,u)))
def cams(sh):
  K=sh['keys'];N=max(2,round(sh['dur']*FPS));out=[]
  pts=[]
  for k in K:
    if k[1]=='start': pts.append((k[0],p0.copy(),world(k[2]) if len(k)>2 else p0+R0@np.array([0,0,-5.0])));continue
    t=world(k[1]);dist,dy,dx=k[2],k[3],k[4]
    dirn=p0-t;dirn[1]=0;dirn/=np.linalg.norm(dirn)
    side=np.cross(np.array([0,1.0,0]),dirn)
    pts.append((k[0],t+dirn*dist+np.array([0,dy,0])+side*dx,t))
  for i in range(N):
    u=i/(N-1)
    for a,b in zip(pts,pts[1:]):
      if a[0]<=u<=b[0]: e=ease((u-a[0])/max(1e-6,b[0]-a[0]));pos=a[1]+(b[1]-a[1])*e;tg=a[2]+(b[2]-a[2])*e;break
    else: pos,tg=pts[-1][1],pts[-1][2]
    out.append({'extrinsics':{'position':[float(v) for v in pos],'quaternion':[float(v) for v in look(pos,tg)],'coordinateSystem':'rub'},'intrinsics':I})
  return out
ctx={'imageAsset':{'assetId':pose['imageAsset']['assetId']},'camera':cam,'depth':{k:{'assetId':v['assetId']} for k,v in pose['depth'].items() if v}}
def req(method,path,body=None):
  r=urllib.request.Request(API+path,method=method,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json'})
  return json.load(urllib.request.urlopen(r,timeout=120))
def run(name):
  sh=P['shots'][name];out=f'{A}/{name}.mp4'
  if os.path.exists(out): return name,'var'
  body={'contextFrames':[ctx],'targetCameras':cams(sh),'returnDepth':False,'prompt':P['prompt']}
  op=req('POST','/tasks:atlasGenerate',body);oid=op['id']
  while not op.get('done'):
    time.sleep(5);op=req('POST',f'/operations/{oid}:wait',{})
  if op.get('error'): return name,'HATA '+str(op['error'])[:200]
  fd=f'{A}/fr_{name}';os.makedirs(fd,exist_ok=True)
  for i,f in enumerate(op['response']['frames']): urllib.request.urlretrieve(f['imageAsset']['url'],f'{fd}/f_{i:04d}.jpg')
  subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate',str(FPS),'-i',f'{fd}/f_%04d.jpg','-c:v','libx264','-crf','16','-pix_fmt','yuv420p',out],check=True)
  subprocess.run(['rm','-rf',fd]);return name,'ok '+oid
names=only or list(P['shots'])
with cf.ThreadPoolExecutor(4) as ex:
  for r in ex.map(run,names): print(*r,flush=True)
