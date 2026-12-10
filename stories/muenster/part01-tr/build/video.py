import subprocess,json,os
P='/home/user/lemo-opuscar/stories/muenster/part01-tr/'
import sys;sys.path.insert(0,P+'build');from remap import R
I=P+'img/';B=P+'build/'
LENA='/home/user/lemo-opuscar/stories/muenster/test-bewegung/lena-prinzipalmarkt.png'
FPS=30
# (start, image, z0,z1, cx0,cy0, cx1,cy1, shake)
S=[
(0.0,'i1-hook-face',1.15,1.30,.5,.42,.5,.40,6),
(2.0,'i3-kaefige',1.05,1.25,.5,.75,.5,.45,0),
(4.0,'i1-hook-face',1.45,1.65,.5,.36,.5,.33,3),
(6.5,'i2-studio',1.05,1.20,.5,.5,.5,.45,0),
(8.9,'i2-studio',1.9,2.2,.6,.42,.6,.40,0),
(11.1,LENA,1.0,1.15,.5,.6,.5,.6,1),
(12.8,LENA,1.4,1.6,.5,.62,.5,.6,2),
(14.5,'i3-kaefige',1.0,1.3,.5,.85,.5,.55,0),
(17.5,'i3-kaefige',1.8,2.1,.5,.42,.5,.36,0),
(20.7,'i4-tuermer',1.5,1.75,.62,.28,.62,.26,0),
(23.4,'i4-tuermer',1.3,1.05,.5,.45,.5,.5,0),
(26.6,'i5-kessel',1.9,2.2,.38,.48,.4,.47,1),
(28.9,'i5-kessel',1.15,1.3,.55,.5,.6,.48,0),
(31.8,'i6-laptop',1.1,1.3,.42,.6,.42,.6,0),
(34.7,'i6-laptop',1.8,2.4,.6,.6,.7,.58,0),
(37.9,'i1-hook-face',1.7,2.0,.5,.36,.5,.34,4),
(40.8,'i7-vierter',1.1,1.35,.55,.55,.62,.68,3),
(44.0,'i3-kaefige',1.3,1.5,.5,.5,.5,.45,0),
(46.0,'i8-schatten',1.1,1.5,.5,.5,.45,.42,0),
(48.4,'i8-schatten',2.4,2.6,.42,.38,.42,.38,8),
(49.5,'i1-hook-face',1.3,1.15,.5,.42,.5,.45,12),
(51.9,'i9-kessel-tuer',2.0,2.2,.73,.36,.73,.36,0),
(53.2,'i9-kessel-tuer',1.05,1.6,.5,.5,.35,.62,5),
(56.9,None,0,0,0,0,0,0,0),
]
END=58.8
W,H=1080,1920
clips=[]
for k,s in enumerate(S):
  t0,img,z0,z1,x0,y0,x1,y1,sh=s;t1=R(S[k+1][0]) if k+1<len(S) else END;t0=R(t0)
  d=t1-t0;n=round(d*FPS);out=f'{B}s{k:02d}.mp4';clips.append(out)
  if img is None:
    cmd=['ffmpeg','-y','-loglevel','error','-f','lavfi','-i',f'color=c=0x05070a:s={W}x{H}:r={FPS}:d={d}','-c:v','libx264','-pix_fmt','yuv420p','-crf','18',out]
  else:
    src=img if img.startswith('/') else I+img+'.png'
    p=f'(on/{max(n-1,1)})'; e=f'(3*{p}*{p}-2*{p}*{p}*{p})'
    z=f'({z0}+({z1}-{z0})*{e})'
    cx=f'({x0}+({x1}-{x0})*{e})';cy=f'({y0}+({y1}-{y0})*{e})'
    shx=f'{sh}*sin(on*1.7)+{sh}*0.6*sin(on*3.1)' if sh else '0'
    shy=f'{sh}*cos(on*2.3)' if sh else '0'
    vf=(f"scale={W*2}:{H*2}:flags=lanczos,"
        f"zoompan=z='{z}':x='max(0,min(iw-iw/zoom,{cx}*iw-iw/zoom/2+({shx})*2))':y='max(0,min(ih-ih/zoom,{cy}*ih-ih/zoom/2+({shy})*2))':d={n}:s={W}x{H}:fps={FPS}")
    cmd=['ffmpeg','-y','-loglevel','error','-loop','1','-i',src,'-vf',vf,'-frames:v',str(n),'-c:v','libx264','-pix_fmt','yuv420p','-crf','18',out]
  subprocess.run(cmd,check=True)
open(B+'list.txt','w').write(''.join(f"file '{c}'\n" for c in clips))
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',B+'list.txt','-c','copy',B+'pict.mp4'],check=True)
print('ok')
