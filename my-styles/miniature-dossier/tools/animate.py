"""Miniature Dossier shot animator: camera move + code-driven motion on one still.
render(src_png, n_frames, t0_abs, shot, at, out_mp4)
  shot: z=[z0,z1], c=[x0,y0,x1,y1], shake=px, fx=[...]
  fx items (times: "t":[line,f] absolute via at(), or "p":0..1 of the shot):
    rain {n,a,ang,len}         streaks across the frame
    fog {a,speed,thin:[t_from,t_to]}  drifting haze (thin: fades out)
    flicker {amt,pts:[[x,y,r],...]}   warm light flicker, optional glow points (src coords 0..1)
    dust {n,a}                 floating motes
    route {pts:[[x,y]...],t,dur,pin,label} red dashed path drawn over time, pin drop + pulse
    strip {pts:[[x,y]...],t,dur}  red outline drawn along a polygon (src coords)
    spears {t,n,every,from,to}  spears fly in and stick (src coords box from/to)
    ring {x,y,t,every,count}    pulse rings (detector, pin)
    glint {x,y,t}               star sparkle
    flash {t,color,a}           full-frame flash (red/white)
    punch {t,amt}               quick zoom punch at t
    vignette {a}                dark edges
"""
import math,random,subprocess,numpy as np
from PIL import Image,ImageDraw,ImageFilter
W,H,FPS=1080,1920,30
RED=(200,40,43)
def ease(p): return 3*p*p-2*p*p*p
_fogcache={}
def fogtex(seed=3):
  if seed in _fogcache: return _fogcache[seed]
  r=np.random.default_rng(seed);a=r.random((60,68))
  im=Image.fromarray((a*255).astype('uint8')).resize((W*2,H),Image.BICUBIC).filter(ImageFilter.GaussianBlur(40))
  _fogcache[seed]=im;return im
def render(src,n,t0,shot,at,out):
  S=1.5;import os
  srcs=[src]+[os.path.join(os.path.dirname(src),f+'.png') for f in shot.get('frames',[])]
  bases=[Image.open(x).convert('RGB').resize((int(W*S),int(H*S)),Image.LANCZOS) for x in srcs];base=bases[0]
  seq=shot.get('seq',[0,1,2,1] if len(bases)==3 else list(range(len(bases))));afps=shot.get('afps',8)
  BW,BH=base.size;z0,z1=shot.get('z',[1.05,1.2]);x0,y0,x1,y1=shot.get('c',[.5,.5,.5,.5]);sh=shot.get('shake',0)
  dur=n/FPS;fx=shot.get('fx',[])
  def T(o,key='t'):
    if key in o:
      v=o[key];return (at(v[0],v[1] if len(v)>1 else 0)-t0) if isinstance(v,list) else v
    return o.get('p',0)*dur
  rnd=random.Random(7)
  # pre-build particles
  st={}
  for i,o in enumerate(fx):
    if o['type']=='rain': st[i]=[(rnd.random()*1.3-.15,rnd.random(),rnd.uniform(.7,1.3)) for _ in range(o.get('n',260))]
    if o['type']=='dust': st[i]=[(rnd.random(),rnd.random(),rnd.uniform(1.5,4),rnd.random()*6.28) for _ in range(o.get('n',60))]
    if o['type']=='spears':
      t=T(o);fr=o.get('from',[1.1,-.1]);tb=o.get('to',[.2,.45,.9,.8])
      st[i]=[(t+k*o.get('every',.12)+rnd.uniform(0,.06),(fr[0]+rnd.uniform(-.15,.15),fr[1]+rnd.uniform(-.1,.1)),(rnd.uniform(tb[0],tb[2]),rnd.uniform(tb[1],tb[3]))) for k in range(o.get('n',14))]
  p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
    '-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','fast',out],stdin=subprocess.PIPE)
  for f in range(n):
    t=f/FPS;q=ease(f/max(n-1,1));z=z0+(z1-z0)*q
    for o in fx:
      if o['type']=='punch':
        dt=t-T(o)
        if 0<=dt<.5: z*=1+o.get('amt',.08)*math.exp(-dt*7)*(1 if dt>.04 else dt/.04)
    cx=x0+(x1-x0)*q;cy=y0+(y1-y0)*q
    cw,ch=BW/z,BH/z
    ox=min(max(cx*BW-cw/2+(sh*math.sin(f*1.7)+sh*.6*math.sin(f*3.1) if sh else 0),0),BW-cw)
    bob=shot.get('bob');by=(bob[0]*abs(math.sin(math.pi*bob[1]*t))*BH/H) if bob else 0
    oy=min(max(cy*BH-ch/2+(sh*math.cos(f*2.3) if sh else 0)-by,0),BH-ch)
    b_=bases[seq[int(t*afps)%len(seq)]] if len(bases)>1 else base
    fr=b_.resize((W,H),Image.BILINEAR,box=(ox,oy,ox+cw,oy+ch))
    sc=W/cw
    def m(x,y): return ((x*BW-ox)*sc,(y*BH-oy)*sc)
    arr=None
    L=Image.new('RGBA',(W,H));d=ImageDraw.Draw(L)
    for i,o in enumerate(fx):
      ty=o['type']
      if ty=='flicker':
        a=o.get('amt',.06);v=1+a*(.6*math.sin(t*13.1+i)+.3*math.sin(t*29.7)+.25*math.sin(t*7.3))
        if arr is None: arr=np.asarray(fr).astype(np.float32)
        arr*=np.array([v,v*.985,v*.96],dtype=np.float32)
        for (px,py,r) in o.get('pts',[]):
          X,Y=m(px,py);R=r*W*z*(.9+.15*math.sin(t*17+px*9))
          g=Image.new('RGBA',(W,H));gd=ImageDraw.Draw(g)
          for k in range(6,0,-1): gd.ellipse((X-R*k/6,Y-R*k/6,X+R*k/6,Y+R*k/6),fill=(255,190,110,int(10*(7-k)*v)))
          L=Image.alpha_composite(L,g);d=ImageDraw.Draw(L)
      elif ty=='rain':
        a=o.get('a',90);ln=o.get('len',70);ang=math.radians(o.get('ang',12));sp=o.get('speed',1.6)
        for (rx,ry,s) in st[i]:
          yy=((ry+t*sp*s)%1.2-.1)*H;xx=(rx+ (yy/H)*math.tan(ang))*W
          d.line([(xx,yy),(xx-ln*s*math.sin(ang),yy-ln*s*math.cos(ang))],fill=(210,220,235,int(a*s*.8)),width=2)
      elif ty=='dust':
        for (dx,dy,r,ph) in st[i]:
          X=(dx+.02*math.sin(t*.7+ph))*W;Y=((dy-t*.015)%1)*H;al=int(o.get('a',70)*(.5+.5*math.sin(t*1.3+ph)))
          d.ellipse((X-r,Y-r,X+r,Y+r),fill=(255,235,200,al))
      elif ty=='route':
        pts=o['pts'];t1=T(o);du=o.get('dur',2.0);pr=min(max((t-t1)/du,0),1)
        if pr>0:
          segs=[(pts[k],pts[k+1]) for k in range(len(pts)-1)];lens=[math.dist(a_,b_) for a_,b_ in segs];tot=sum(lens);goal=tot*ease(pr);acc=0
          path=[m(*pts[0])]
          for (a_,b_),l_ in zip(segs,lens):
            if acc+l_<=goal: path.append(m(*b_));acc+=l_
            else:
              r_=(goal-acc)/l_;path.append(m(a_[0]+(b_[0]-a_[0])*r_,a_[1]+(b_[1]-a_[1])*r_));break
          # dashed
          dl=26;on=True;
          for (A,B_) in zip(path,path[1:]):
            L_=math.dist(A,B_);k=0
            while k<L_:
              e_=min(k+dl,L_)
              if on: d.line([(A[0]+(B_[0]-A[0])*k/L_,A[1]+(B_[1]-A[1])*k/L_),(A[0]+(B_[0]-A[0])*e_/L_,A[1]+(B_[1]-A[1])*e_/L_)],fill=RED+(245,),width=10)
              on=not on;k=e_
          hx,hy=path[-1];d.ellipse((hx-9,hy-9,hx+9,hy+9),fill=RED+(255,))
          if o.get('pin') and pr>=1:
            dt=t-t1-du;X,Y=m(*pts[-1]);drop=max(0,1-dt/.25)*120
            d.ellipse((X-26,Y-26-drop,X+26,Y+26-drop),fill=RED+(255,),outline=(241,234,217,255),width=6)
            for k in range(3):
              rr=((dt*1.2+k/3)%1);R=26+rr*130
              d.ellipse((X-R,Y-R,X+R,Y+R),outline=RED+(int(220*(1-rr)),),width=6)
      elif ty=='strip':
        pts=o['pts']+[o['pts'][0]];t1=T(o);du=o.get('dur',1.5);pr=min(max((t-t1)/du,0),1)
        if pr>0:
          segs=list(zip(pts,pts[1:]));lens=[math.dist(a_,b_) for a_,b_ in segs];goal=sum(lens)*ease(pr);acc=0;path=[m(*pts[0])]
          for (a_,b_),l_ in zip(segs,lens):
            if acc+l_<=goal: path.append(m(*b_));acc+=l_
            else: r_=(goal-acc)/l_;path.append(m(a_[0]+(b_[0]-a_[0])*r_,a_[1]+(b_[1]-a_[1])*r_));break
          d.line(path,fill=RED+(235,),width=8,joint='curve')
          if pr>=1:
            pul=int(40+30*math.sin((t-t1)*5));d.polygon([m(*q_) for q_ in o['pts']],fill=RED+(pul,))
      elif ty=='spears':
        for (ts,(fx_,fy_),(tx,ty_)) in st[i]:
          dt=t-ts
          if dt<0: continue
          fl=.28;k_=min(dt/fl,1);X0,Y0=m(fx_,fy_);X1,Y1=m(tx,ty_)
          X=X0+(X1-X0)*k_;Y=Y0+(Y1-Y0)*k_;ux,uy=(X1-X0),(Y1-Y0);ul=math.hypot(ux,uy) or 1;ux/=ul;uy/=ul
          Ls=300*z/1.2;wob=(3*math.sin(dt*60)*math.exp(-(dt-fl)*8)) if dt>fl else 0
          d.line([(X-ux*Ls+wob*uy,Y-uy*Ls-wob*ux),(X,Y)],fill=(60,40,25,255),width=13);d.line([(X-ux*Ls+wob*uy,Y-uy*Ls-wob*ux),(X,Y)],fill=(140,100,60,255),width=7)
          d.polygon([(X+ux*40,Y+uy*40),(X-uy*13,Y+ux*13),(X+uy*13,Y-ux*13)],fill=(200,200,205,255),outline=(40,40,40,255))
          if k_<1: d.line([(X-ux*Ls*2.2,Y-uy*Ls*2.2),(X-ux*Ls,Y-uy*Ls)],fill=(235,235,235,90),width=5)
      elif ty=='ring':
        t1=T(o);X,Y=m(o['x'],o['y'])
        for c_ in range(o.get('count',3)):
          dt=t-t1-c_*o.get('every',.8)
          if 0<=dt<1.0:
            R=20+dt*160;d.ellipse((X-R,Y-R,X+R,Y+R),outline=tuple(o.get('color',RED))+(int(230*(1-dt)),),width=7)
      elif ty=='label':
        dt=t-T(o)
        if dt>=0:
          from PIL import ImageFont
          fo=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeMonoBold.ttf',o.get('size',46));X,Y=m(o['x'],o['y'])
          tx=o['text'];tw=d.textlength(tx,font=fo);al=int(255*min(dt/.25,1));X=min(max(X-tw/2-20,20),W-tw-60)
          d.rectangle((X+6,Y+8,X+tw+46,Y+74),fill=(0,0,0,int(al*.4)));d.rectangle((X,Y,X+tw+40,Y+66),fill=(241,234,217,al))
          d.text((X+20,Y+8),tx,font=fo,fill=(30,27,24,al))
      elif ty=='glint':
        dt=t-T(o)
        if 0<=dt<.9:
          X,Y=m(o['x'],o['y']);s_=math.sin(dt/.9*math.pi)*o.get('size',70)
          for ang in (0,90,45,135):
            r_=s_ if ang%90==0 else s_*.45;a_=math.radians(ang)
            d.line([(X-r_*math.cos(a_),Y-r_*math.sin(a_)),(X+r_*math.cos(a_),Y+r_*math.sin(a_))],fill=(255,250,225,230),width=5 if ang%90==0 else 3)
          d.ellipse((X-9,Y-9,X+9,Y+9),fill=(255,255,240,255))
    fr=Image.fromarray(np.clip(arr,0,255).astype('uint8')) if arr is not None else fr
    fr=fr.convert('RGBA')
    for i,o in enumerate(fx):
      if o['type']=='fog':
        a=o.get('a',.35)
        if 'thin' in o:
          ta,tb=(T({'t':o['thin'][0]}),T({'t':o['thin'][1]}))
          a*=1-min(max((t-ta)/max(tb-ta,.01),0),1)
        if a>0:
          tex=fogtex(i+3);off=int((t*o.get('speed',30))%W)
          al=tex.crop((off,0,off+W,H)).point(lambda v,a=a:int(v*a))
          fl=Image.new('RGBA',(W,H),tuple(o.get('color',(200,210,215)))+(0,));fl.putalpha(al);fr=Image.alpha_composite(fr,fl)
    fr=Image.alpha_composite(fr,L)
    for o in fx:
      if o['type']=='flash':
        dt=t-T(o)
        if 0<=dt<.45:
          fl=Image.new('RGBA',(W,H),tuple(o.get('color',RED))+(int(o.get('a',120)*(1-dt/.45)),));fr=Image.alpha_composite(fr,fl)
      if o['type']=='vignette':
        fr=Image.alpha_composite(fr,_vig(o.get('a',150)))
    p.stdin.write(fr.convert('RGB').tobytes())
  p.stdin.close();p.wait()
_vc={}
def _vig(a):
  if a in _vc: return _vc[a]
  yy,xx=np.mgrid[0:H,0:W];r=np.sqrt(((xx-W/2)/(W/2))**2+((yy-H/2)/(H/2))**2)
  al=(np.clip((r-.65)/.6,0,1)**1.5*a).astype('uint8');v=Image.new('RGBA',(W,H),(0,0,0,0));v.putalpha(Image.fromarray(al))
  _vc[a]=v;return v
