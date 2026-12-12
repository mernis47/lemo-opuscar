"""Miniature Dossier overlays (PIL). Each returns an RGBA layer 1080x1920.
caption(text,red_words) · factcard(label,value,unit) · tag(text) · title(t1,t2)"""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import random
W,H=1080,1920
INK=(30,27,24,255);RED=(200,40,43,255);PAPER=(241,234,217,255);TAPE=(225,218,196,230)
F_CAP='/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
F_MONO='/usr/share/fonts/truetype/freefont/FreeMonoBold.ttf'
F_COND='/usr/share/fonts/opentype/inter/Inter-Black.otf'
def _shadow(layer,box,r=10):
  sh=Image.new('RGBA',(W,H));d=ImageDraw.Draw(sh);d.rectangle(box,fill=(0,0,0,110))
  return Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(r)),layer)
def _tape(d,cx,cy,ang,w=110,h=40):
  t=Image.new('RGBA',(w,h),TAPE);return t.rotate(ang,expand=True)
def caption(text,red_words=(),y=0.765,size=34,seed=1,maxw=600):
  """Paper strip caption. '|' splits into lines; shrinks to fit maxw."""
  rnd=random.Random(seed);lines=[l.strip() for l in text.split('|')]
  tmp=ImageDraw.Draw(Image.new('RGBA',(10,10)))
  while size>24 and max(tmp.textlength(l,font=ImageFont.truetype(F_CAP,size)) for l in lines)+120>maxw: size-=2
  f=ImageFont.truetype(F_CAP,size)
  L=Image.new('RGBA',(W,H));d=ImageDraw.Draw(L)
  tw=max(tmp.textlength(l,font=f) for l in lines);lh=size+12;pw,ph=tw+100,lh*len(lines)+26
  x0=(W-pw)/2-40;y0=H*y-ph/2
  card=Image.new('RGBA',(int(pw),int(ph)),PAPER);cd=ImageDraw.Draw(card)
  for i,ln in enumerate(lines):
    x=(pw-cd.textlength(ln,font=f))/2
    for w in ln.split():
      cd.text((x,13+i*lh),w,font=f,fill=RED if w.strip('.,:;?!„“"') in red_words or any(c.isdigit() for c in w) else INK);x+=cd.textlength(w+' ',font=f)
  card=card.rotate(rnd.uniform(-1.5,1.5),expand=True,resample=Image.BICUBIC)
  L.paste(card,(int(x0),int(y0)),card)
  for sx,ang in((x0-8,35),(x0+pw-48,-35)):
    t=_tape(d,0,0,ang,64,22);L.paste(t,(int(sx),int(y0-18)),t)
  return _shadow(L,(x0+6,y0+10,x0+pw+6,y0+ph+10))
def factcard(label,value,unit='',x=60,y=240,ang=-1.2):
  fl=ImageFont.truetype(F_MONO,34);fv=ImageFont.truetype(F_MONO,96);fu=ImageFont.truetype(F_MONO,44)
  tmp=ImageDraw.Draw(Image.new('RGBA',(10,10)))
  w=int(max(tmp.textlength(label,font=fl),tmp.textlength(value,font=fv)+tmp.textlength('  '+unit,font=fu))+80);h=200
  c=Image.new('RGBA',(w,h),PAPER);d=ImageDraw.Draw(c)
  d.rectangle((8,8,w-9,h-9),outline=RED,width=4);d.text((36,26),label,font=fl,fill=INK)
  d.text((32,70),value,font=fv,fill=RED);d.text((40+d.textlength(value,font=fv),112),unit,font=fu,fill=RED)
  c=c.rotate(ang,expand=True,resample=Image.BICUBIC);L=Image.new('RGBA',(W,H));L.paste(c,(x,y),c)
  return _shadow(L,(x+8,y+12,x+w+8,y+h+12))
def tag(text,x=60,y=200):
  f=ImageFont.truetype(F_MONO,34);tmp=ImageDraw.Draw(Image.new('RGBA',(10,10)));w=int(tmp.textlength('• '+text,font=f)+36)
  c=Image.new('RGBA',(w,58),PAPER);ImageDraw.Draw(c).text((18,10),'• '+text,font=f,fill=INK)
  L=Image.new('RGBA',(W,H));L.paste(c,(x,y),c);return _shadow(L,(x+5,y+8,x+w+5,y+66),6)
def title(t1,t2,x=60,y=230):
  fs=92
  while fs>50 and ImageDraw.Draw(Image.new('RGBA',(10,10))).textlength(t1,font=ImageFont.truetype(F_COND,fs))+80>W-2*x: fs-=2
  f1=ImageFont.truetype(F_COND,fs);f2=ImageFont.truetype(F_MONO,40);tmp=ImageDraw.Draw(Image.new('RGBA',(10,10)))
  w=int(max(tmp.textlength(t1,font=f1),tmp.textlength(t2,font=f2))+80);h=210
  c=Image.new('RGBA',(w,h),PAPER);d=ImageDraw.Draw(c);d.rectangle((6,6,w-7,h-7),outline=INK,width=3)
  d.text((36,22),t1,font=f1,fill=INK);d.rectangle((36,128,w-36,136),fill=RED);d.text((38,146),t2,font=f2,fill=INK)
  c=c.rotate(-1,expand=True,resample=Image.BICUBIC);L=Image.new('RGBA',(W,H));L.paste(c,(x,y),c)
  return _shadow(L,(x+8,y+12,x+w+8,y+h+12))
def compose(bg_path,layers,out):
  bg=Image.open(bg_path).convert('RGBA').resize((W,H),Image.LANCZOS)
  for l in layers: bg=Image.alpha_composite(bg,l)
  bg.convert('RGB').save(out,quality=92)
