"""Hook thumbnail: python3 make_cover.py cover.json
{"img":..,"out":..,"focus":[x,y],"zoom":1.15,"top":"GİZLİ DOSYA · 1453",
 "lines":[["GEMİLER",0],["KARADAN",1],["YÜRÜDÜ!",0]],   # 1 = yellow highlight
 "sub":"Bizans sabah uyanınca şok oldu","stamp":"DOSYA 1","arrow":[x,y] or null,"circle":[x,y,r] or null}"""
import json,sys
from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageFilter
C=json.load(open(sys.argv[1]));W,H=1080,1920
BK='/usr/share/fonts/opentype/inter/InterDisplay-Black.otf';BD='/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
MONO='/usr/share/fonts/truetype/freefont/FreeMonoBold.ttf'
YEL=(255,214,0);RED=(214,32,38);WH=(255,255,255)
im=Image.open(C['img']).convert('RGB');z=C.get('zoom',1.1);fx,fy=C.get('focus',[.5,.5])
s=max(W/im.width,H/im.height)*z;im=im.resize((int(im.width*s),int(im.height*s)),Image.LANCZOS)
x=int(min(max(fx*im.width-W/2,0),im.width-W));y=int(min(max(fy*im.height-H/2,0),im.height-H));im=im.crop((x,y,x+W,y+H))
if C.get('shift'):
  k=C['shift'];bg=im.resize((W,H)).filter(ImageFilter.GaussianBlur(30));bg.paste(im.crop((0,0,W,H-k)),(0,k))
  m=Image.new('L',(W,H),255);ImageDraw.Draw(m).rectangle((0,0,W,k),fill=0);m=m.filter(ImageFilter.GaussianBlur(60))
  im=Image.composite(bg,im.resize((W,H)).filter(ImageFilter.GaussianBlur(30)),m)
im=ImageEnhance.Color(ImageEnhance.Contrast(im).enhance(1.18)).enhance(1.15).convert('RGBA')
g=Image.new('RGBA',(W,H));d=ImageDraw.Draw(g)
for yy in range(H):
  a=int(200*max(0,1-yy/820)**1.6+150*max(0,(yy-1450)/470)**1.5);d.line([(0,yy),(W,yy)],fill=(0,0,0,min(a,220)))
im=Image.alpha_composite(im,g)
L=Image.new('RGBA',(W,H));d=ImageDraw.Draw(L)
def fit(t,mx,start):
  f=start
  while d.textlength(t,font=ImageFont.truetype(BK,f))>mx and f>60: f-=4
  return ImageFont.truetype(BK,f)
yy=150
if C.get('top'):
  ft=ImageFont.truetype(MONO,40);tw=d.textlength(C['top'],font=ft)
  d.rectangle(((W-tw)/2-22,yy,(W+tw)/2+22,yy+62),fill=RED);d.text((W/2,yy+31),C['top'],font=ft,fill=WH,anchor='mm');yy+=100
for t,hl in C['lines']:
  f=fit(t,W-90,190);bb=d.textbbox((W/2,yy),t,font=f,anchor='mt');h=bb[3]-yy
  if hl:
    d.rectangle((bb[0]-26,bb[1]-22,bb[2]+26,bb[3]+22),fill=YEL);d.text((W/2,yy),t,font=f,fill=(15,15,15),anchor='mt')
  else:
    d.text((W/2,yy),t,font=f,fill=WH,anchor='mt',stroke_width=10,stroke_fill=(0,0,0))
  yy+=h+(60 if hl else 40)
if C.get('circle'):
  cx,cy,r=C['circle'];cx*=W;cy*=H
  for k in range(3): d.ellipse((cx-r-k*3,cy-r*0.8-k*3,cx+r+k*3,cy+r*0.8+k*3),outline=RED,width=12)
if C.get('arrow'):
  ax,ay=C['arrow'];ax*=W;ay*=H
  pts=[(ax,ay),(ax-90,ay-90),(ax-45,ay-90),(ax-45,ay-230),(ax+45,ay-230),(ax+45,ay-90),(ax+90,ay-90)]
  sh=Image.new('RGBA',(W,H));ImageDraw.Draw(sh).polygon([(p[0]+8,p[1]+10) for p in pts],fill=(0,0,0,160))
  L=Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(8)),L);d=ImageDraw.Draw(L)
  d.polygon(pts,fill=RED,outline=WH,width=6)
if C.get('sub'):
  fs=ImageFont.truetype(BD,64)
  while d.textlength(C['sub'],font=fs)>W-140: fs=ImageFont.truetype(BD,fs.size-4)
  tw=d.textlength(C['sub'],font=fs);y0=int(H*0.70)
  d.rounded_rectangle(((W-tw)/2-36,y0,(W+tw)/2+36,y0+fs.size+50),24,fill=(0,0,0,215),outline=YEL,width=5)
  d.text((W/2,y0+(fs.size+50)/2),C['sub'],font=fs,fill=WH,anchor='mm')
if C.get('stamp'):
  st=Image.new('RGBA',(360,120));sd=ImageDraw.Draw(st);sd.rectangle((6,6,353,113),outline=RED,width=9)
  f=ImageFont.truetype(BK,60)
  while sd.textlength(C['stamp'],font=f)>320: f=ImageFont.truetype(BK,f.size-4)
  sd.text((180,60),C['stamp'],font=f,fill=RED,anchor='mm');st=st.rotate(-12,expand=True,resample=Image.BICUBIC)
  sx,sy=C.get('stamp_xy',[W-st.width-30,int(H*0.70)-st.height-20]);L.paste(st,(int(sx),int(sy)),st)
Image.alpha_composite(im,L).convert('RGB').save(C['out'],quality=93)
