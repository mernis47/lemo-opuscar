"""Vertical painting-explainer renderer: continuous camera over one painting, timed to narration.
usage: build_painting.py DIR shots.json   (DIR has img/, audio/vo-final.wav, audio/timing.json)"""
import sys,json,math,subprocess,os
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
D=sys.argv[1];C=json.load(open(sys.argv[2]))
W,H=C.get('size',[1080,1920]);FPS=30
T=json.load(open(D+'/audio/timing.json'));DUR=C.get('dur',T['dur'])
words=[list(w) for w in T['words'] if w[1]<C.get('cut_words_after',1e9)]
_m=[]
for w in words:
  if w[0].startswith('-') and _m: _m[-1][0]+=w[0][1:] if C.get('join_glue') else w[0];_m[-1][2]=w[2]
  else: _m.append(w)
words=_m
for w in words: w[0]=C.get('fix',{}).get(w[0],w[0])
SRC=Image.open(D+'/'+C['image']).convert('RGB');SW,SH=SRC.size
BX=C['inner']  # [x0,y0,x1,y1] painting inside frame
F='/usr/share/fonts/opentype/inter/'
def font(n,s): return ImageFont.truetype(F+n,s)
SERIF='/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf'
BG=(30,26,24)
ease=lambda u:0.5-0.5*math.cos(math.pi*max(0,min(1,u)))
# camera keys: [t, cx, cy, h]  (h = visible height in source px); mode letterbox handled separately
keys=C['cam']
def cam(t):
  if t<=keys[0][0]: return keys[0][1:]
  for a,b in zip(keys,keys[1:]):
    if a[0]<=t<=b[0]:
      hold=b[4] if len(b)>4 else 0  # transition duration (0=whole interval)
      span=b[0]-a[0];d=hold if hold else span
      u=ease((t-(b[0]-d))/d) if d>0 else 1
      return [a[i]+(b[i]-a[i])*u for i in (1,2,3)]
  return keys[-1][1:4]
def view(cx,cy,h):
  w=h*W/H
  x0=max(BX[0],min(BX[2]-w,cx-w/2));y0=max(BX[1],min(BX[3]-h,cy-h/2))
  return SRC.resize((W,H),Image.LANCZOS,box=(x0,y0,x0+w,y0+h)),(x0,y0,w,h)
def letterbox(t,zoom=1.0):
  im=Image.new('RGB',(W,H),BG)
  sc=min(W*0.94/SW,H*C.get('lb_h',0.8)/SH)*zoom;pw=int(SW*sc);ph=int(SH*sc)
  p=SRC.resize((pw,ph),Image.LANCZOS)
  x=(W-pw)//2;y=int(H*C.get('lb_y',0.42)-ph/2);im.paste(p,(x,y));return im,(x,y,pw/SW)
def in_seg(t,segs):
  for s in segs:
    if s[0]<=t<s[1]: return s
  return None
def fade(t,a,b,f=0.35): return max(0,min(1,(t-a)/f,(b-t)/f))
def text_center(d,txt,y,fnt,fill,shadow=True):
  w=d.textlength(txt,font=fnt);x=(W-w)/2
  if shadow:
    for dx,dy in((2,2),(0,3),(3,0)): d.text((x+dx,y+dy),txt,font=fnt,fill=(0,0,0,170))
  d.text((x,y),txt,font=fnt,fill=fill)
# captions: group words
phr=[];cur=[]
for w in words:
  cur.append(w)
  if w[0][-1] in '.?:!;': phr.append(cur);cur=[]
if cur: phr.append(cur)
groups=[]
for p in phr:
  L=len(' '.join(x[0] for x in p));k=max(1,math.ceil(L/C.get('cap_chars',26)))
  n=len(p);per=math.ceil(n/k)
  # split near even char length
  tgt=L/k;g=[];acc=0
  for w in p:
    if g and acc+len(w[0])>tgt*1.15 and len(groups)>=0 and (n-p.index(w))>=2:
      groups.append(g);g=[];acc=0
    g.append(w);acc+=len(w[0])+1
  if g:
    if len(g)==1 and groups and groups[-1][-1] in p: groups[-1].append(g[0])
    else: groups.append(g)
CAPF=font('Inter-SemiBold.otf',C.get('cap_size',40))
def caption(d,t):
  for g in groups:
    if g[0][1]-0.05<=t<g[-1][2]+0.25:
      txt=' '.join(w[0] for w in g).replace(' -','-')
      y=int(H*C.get('cap_y',0.765))
      tw=d.textlength(txt,font=CAPF)
      d.rounded_rectangle(((W-tw)/2-22,y-10,(W+tw)/2+22,y+C.get('cap_size',40)+18),12,fill=(0,0,0,120))
      text_center(d,txt,y,CAPF,(255,255,255),False);return
def overlay_items(im,t,geo,mode):
  ov=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(ov)
  def map_pt(x,y):
    if mode=='lb':
      lx,ly,s=geo;return lx+x*s,ly+y*s
    x0,y0,w,h=geo;return (x-x0)*W/w,(y-y0)*H/h
  for it in C.get('fx',[]):
    a,b=it['t']
    if not(a<=t<b): continue
    if mode=='dive' and it['type'] in('ring','gaze') and it.get('mode')!='dive': continue
    if it.get('mode','any') not in ('any',mode): continue
    al=fade(t,a,b,it.get('f',0.4))
    k=it['type']
    if k=='label':
      fnt=font('Inter-Bold.otf',it.get('size',34));txt=it['text']
      y=int(H*it['y']);tw=d.textlength(txt,font=fnt)
      col=tuple(it.get('color',(232,214,170)))
      d.text(((W-tw)/2,y),txt,font=fnt,fill=col+(int(255*al),))
    elif k=='title':
      fnt=ImageFont.truetype(SERIF,it.get('size',58))
      for i,line in enumerate(it['lines']):
        tw=d.textlength(line,font=fnt)
        d.text(((W-tw)/2,int(H*it['y'])+i*int(it.get('size',58)*1.25)),line,font=fnt,fill=(245,236,215,int(255*al)))
    elif k=='card':
      fnt=font('Inter-Bold.otf',it.get('size',40));fs=font('Inter-Medium.otf',it.get('size2',32))
      lines=it['lines'];y=int(H*it['y'])
      ws=[d.textlength(l,font=fnt if i==0 else fs) for i,l in enumerate(lines)]
      bw=max(ws)+80;bh=len(lines)*(it.get('size',40)+20)+40
      d.rounded_rectangle(((W-bw)/2,y,(W+bw)/2,y+bh),14,fill=(20,17,15,int(215*al)),outline=(168,50,30,int(255*al)),width=3)
      for i,l in enumerate(lines):
        f=fnt if i==0 else fs;tw=d.textlength(l,font=f)
        d.text(((W-tw)/2,y+24+i*(it.get('size',40)+20)),l,font=f,fill=((230,80,55) if i==0 else (240,232,215))+(int(255*al),))
    elif k=='ring':
      cx,cy=map_pt(*it['p']);r=it.get('r',120);u=ease((t-a)/0.6)
      d.arc((cx-r,cy-r,cx+r,cy+r),-90,-90+360*u,fill=(230,80,55,int(255*al)),width=6)
    elif k=='gaze':
      x1,y1=map_pt(*it['p0']);x2,y2=map_pt(*it['p1']);u=ease((t-a)/0.9)
      xe,ye=x1+(x2-x1)*u,y1+(y2-y1)*u
      col=tuple(it.get('color',(255,255,255)))+(int(230*al),)
      n=int(math.hypot(xe-x1,ye-y1)/22)
      for i in range(n):
        s=i/ max(1,n);e=(i+0.55)/max(1,n)
        d.line((x1+(xe-x1)*s,y1+(ye-y1)*s,x1+(xe-x1)*e,y1+(ye-y1)*e),fill=col,width=9)
      if u>0.98:
        ang=math.atan2(y2-y1,x2-x1)
        for s in(2.6,-2.6): d.line((x2,y2,x2+26*math.cos(ang+s),y2+26*math.sin(ang+s)),fill=col,width=9)
  im=im.convert('RGBA');im.alpha_composite(ov);return im
VIG=Image.open(D+'/kit/vignette.png').convert('RGBA').resize((W,H)) if os.path.exists(D+'/kit/vignette.png') else None
_ST={}
def still(t,st):
  a,b,f,p0,p1=st[:5]
  if f not in _ST: _ST[f]=Image.open(D+'/img/'+f).convert('RGB')
  im=_ST[f];iw,ih=im.size;u=ease((t-a)/(b-a))
  cx,cy,z=[p0[i]+(p1[i]-p0[i])*u for i in range(3)]
  h=ih/z;w=h*W/H
  if w>iw: w=iw;h=w*H/W
  x0=max(0,min(iw-w,cx*iw-w/2));y0=max(0,min(ih-h,cy*ih-h/2))
  out=im.resize((W,H),Image.LANCZOS,box=(x0,y0,x0+w,y0+h))
  if len(st)>5 and st[5]=='flicker':
    k=1+0.035*math.sin(t*9.1)+0.025*math.sin(t*23.7)
    out=Image.eval(out,lambda v:min(255,int(v*k)))
  return out
_DV={}
def dive(t,dv):
  # 2.5D derinlik paralaksı: [t0,t1,file,[cx,cy,z,sway],[cx,cy,z,sway]] (cx,cy oran)
  import numpy as np,cv2
  a,b,f,p0,p1=dv[:5]
  if f not in _DV:
    S=cv2.imread(D+'/img/'+f,cv2.IMREAD_COLOR);sh,sw=S.shape[:2]
    Dp=cv2.imread(D+'/img/depth_'+f.rsplit('.',1)[0]+'.png',cv2.IMREAD_GRAYSCALE).astype(np.float32)/255
    Dp=cv2.GaussianBlur(cv2.resize(Dp,(sw,sh)),(0,0),3)
    gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
    _DV[f]=(S,Dp,gx,gy)
  S,Dp,gx,gy=_DV[f];ih,iw=S.shape[:2];u=ease((t-a)/(b-a))
  cx,cy,z,sw=[p0[i]+(p1[i]-p0[i])*u for i in range(4)]
  h=ih;w=h*W/H
  if w>iw: w=iw;h=w*H/W
  cx=min(max(cx*iw,w/2),iw-w/2);cy=min(max(cy*ih,h/2),ih-h/2)
  qx=cx-w/2+gx*w/W;qy=cy-h/2+gy*h/H;px,py=qx.copy(),qy.copy()
  for _ in range(3):
    d=cv2.remap(Dp,px,py,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    sc=1/(1-z*(0.82+0.18*d));off=sw*(d-0.5)
    px=cx+(qx-cx)/sc+off;py=cy+(qy-cy)/sc
  fr=cv2.remap(S,px,py,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
  out=Image.fromarray(fr[:,:,::-1].copy())
  if len(dv)>5 and dv[5]=='flicker':
    k=1+0.035*math.sin(t*9.1)+0.025*math.sin(t*23.7);out=Image.eval(out,lambda v:min(255,int(v*k)))
  return out
_CL={}
def clip(t,cl):
  # Atlas dalış klibi: [t0,t1,'atlas/x.mp4'] — klip t0'da başlar, sığmazsa son kare tutulur
  import cv2
  a,b,f=cl[:3]
  st=_CL.get(f)
  if st is None:
    cap=cv2.VideoCapture(D+'/'+f);st=_CL[f]={'cap':cap,'i':-1,'fr':None,'fps':cap.get(cv2.CAP_PROP_FPS) or 24}
  want=int((t-a)*st['fps'])
  while st['i']<want:
    ok,fr=st['cap'].read()
    if not ok: break
    st['i']+=1;st['fr']=fr
  return Image.fromarray(st['fr'][:,:,::-1].copy()).resize((W,H),Image.LANCZOS)
def frame(t):
  lb=in_seg(t,C['letterbox']);sl=in_seg(t,C.get('stills',[]));dv=in_seg(t,C.get('dives',[]));cl=in_seg(t,C.get('clips',[]))
  if cl:
    im=clip(t,cl);geo=(0,0,W,H);mode='dive'
    if VIG: im=im.convert('RGBA');im.alpha_composite(VIG)
  elif dv:
    im=dive(t,dv);geo=(0,0,W,H);mode='dive'
    if VIG: im=im.convert('RGBA');im.alpha_composite(VIG)
  elif sl:
    im=still(t,sl);geo=(0,0,W,H);mode='still'
    if VIG: im=im.convert('RGBA');im.alpha_composite(VIG)
  elif lb:
    z=(lb[3] if len(lb)>3 else 1.0)+lb[2]*(t-lb[0])/(lb[1]-lb[0]) if len(lb)>2 else 1.0
    im,geo=letterbox(t,z);mode='lb'
  else:
    cx,cy,h=cam(t);im,geo=view(cx,cy,h);mode='cam'
    if VIG: im=im.convert('RGBA');im.alpha_composite(VIG)
  # dim for spotlight
  for s in C.get('dim',[]):
    if s[0]<=t<s[1]:
      al=fade(t,s[0],s[1],0.5)*s[2];im=Image.blend(im.convert('RGB'),Image.new('RGB',(W,H),(0,0,0)),al)
  for xa in C.get('xfade',[]):  # dip to black around cut points
    if abs(t-xa)<0.35: im=Image.blend(im.convert('RGB'),Image.new('RGB',(W,H),(0,0,0)),1-abs(t-xa)/0.35)
  im=overlay_items(im,t,geo,mode)
  d=ImageDraw.Draw(im);caption(d,t)
  # fade in/out
  fi=min(1,t/0.6,(DUR-t)/0.8)
  im=im.convert('RGB')
  if fi<1: im=Image.blend(Image.new('RGB',(W,H),(0,0,0)),im,max(0,fi))
  return im
if __name__=='__main__':
  if len(sys.argv)>3:  # preview times
    for x in sys.argv[3].split(','): frame(float(x)).save(f'{D}/build/prev_{x}.jpg',quality=85)
    sys.exit()
  os.makedirs(D+'/build',exist_ok=True)
  N=int(DUR*FPS)
  p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p',D+'/build/video.mp4'],stdin=subprocess.PIPE)
  for i in range(N):
    p.stdin.write(frame(i/FPS).tobytes())
    if i%300==0: print(i,N,flush=True)
  p.stdin.close();p.wait()
  # audio mix
  mus=C.get('music');amb=C.get('amb')
  inp=['-i',D+'/audio/vo-final.wav'];fl='[0:a]volume=1.0[v];';mix='[v]';n=1
  if mus:
    inp+=['-stream_loop','-1','-i',D+'/'+mus];fl+=f'[{n}:a]volume={C.get("music_vol",0.13)},afade=t=out:st={DUR-3}:d=3[m];';mix+='[m]';n+=1
  if amb:
    inp+=['-stream_loop','-1','-i',D+'/'+amb];fl+=f'[{n}:a]volume={C.get("amb_vol",0.08)}[a];';mix+='[a]';n+=1
  fl+=f'{mix}amix=inputs={n}:normalize=0:duration=first,loudnorm=I=-15:TP=-1.5[out]'
  subprocess.run(['ffmpeg','-y','-loglevel','error',*inp,'-i',D+'/build/video.mp4','-filter_complex',fl,'-map','[out]','-map',f'{n}:v','-c:v','copy','-c:a','aac','-b:a','192k','-t',str(DUR),D+'/'+C['out']],check=True)
  print('done',C['out'])
