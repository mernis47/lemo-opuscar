# usage: python3 cover.py PART_NO bg.png face.png "Zeile 1" "Zeile 2" out.jpg
import sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance
n,bgp,facep,l1,l2,out=sys.argv[1:7]
W,H=1080,1920
bg=ImageEnhance.Brightness(Image.open(bgp).convert('RGB').resize((W,H),Image.LANCZOS)).enhance(.55)
face=Image.open(facep).convert('RGB');fw,fh=face.size
face=face.crop((0,int(fh*.08),fw,int(fh*.78))).resize((W,int(W*(fh*.70)/fw)),Image.LANCZOS)
m=Image.new('L',face.size,255);d=ImageDraw.Draw(m)
for y in range(face.size[1]):
  a=min(1,y/180,(face.size[1]-y)/260);d.line([(0,y),(W,y)],fill=int(255*max(0,a)))
bg.paste(face,(0,H-face.size[1]-120),m)
v=Image.new('L',(W,H),0);ImageDraw.Draw(v).ellipse((-300,-200,W+300,H+200),fill=255);v=v.filter(ImageFilter.GaussianBlur(220))
bg=Image.composite(bg,Image.new('RGB',(W,H)),v);dr=ImageDraw.Draw(bg)
F='/usr/share/fonts/opentype/inter/Inter-Black.otf'
def ct(t,y,s,fill,st):
  f=ImageFont.truetype(F,s);w=dr.textlength(t,font=f);dr.text(((W-w)/2,y),t,font=f,fill=fill,stroke_width=st,stroke_fill=(0,0,0))
ct(f'PART {n}',150,250 if len(n)<2 else 220,(255,255,255),14);ct('DIE GEZÄHLTEN',440,92,(230,40,40),8)
ct(l1,590,74,(255,215,0),7);ct(l2,680,74,(255,215,0),7)
f=ImageFont.truetype(F,120);t='00:13';w=dr.textlength(t,font=f)
dr.rounded_rectangle(((W-w)/2-40,H-330,(W+w)/2+40,H-170),30,fill=(200,20,20),outline=(0,0,0),width=8)
dr.text(((W-w)/2,H-325),t,font=f,fill=(255,255,255));bg.save(out,quality=92)
