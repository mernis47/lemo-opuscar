"""Miniature Dossier builder (from the Part builder): paper-strip captions, fact cards, title card, question end card.
  usage: build.py LANGDIR CONFIG.json
LANGDIR: audio/vo-final.wav + audio/timing.json (prep_vo.py), script.txt (one narration line per row, the
whisper insert comes after row CONFIG.insert_after), img/ (or symlink), kit/.
CONFIG: shots/sfx/texts anchored to (line, fraction of that line) so one plan serves every language."""
import sys,os,json,re,difflib,wave,subprocess,numpy as np
sys.path.insert(0,'/home/user/lemo-opuscar/core/audio')
from sfx import *
from sfx import _rng
from scipy.signal import fftconvolve
D=os.path.abspath(sys.argv[1])+'/';C=json.load(open(sys.argv[2]));LANG=C.get('lang','de')
B=D+'build/';os.makedirs(B,exist_ok=True)
T=json.load(open(D+'audio/timing.json'));Wd=T['words'];DUR_VO=T['dur']
END=DUR_VO+3.2;N=int(END*SR)
# ---------- align script lines to whisper words
lines=[l.strip() for l in open(D+'script.txt') if l.strip()]
toks=[];tl=[]
for li,l in enumerate(lines):
  for t in l.split(): toks.append(t);tl.append(li)
def nz(x): return re.sub(r"[^\wçğıöşüäöß]","",x.lower())
a=[nz(x) for x in toks];b=[nz(w[0]) for w in Wd]
st=[None]*len(toks);en=[None]*len(toks)
for blk in difflib.SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks():
  for k in range(blk.size): st[blk.a+k]=Wd[blk.b+k][1];en[blk.a+k]=Wd[blk.b+k][2]
i=0
while i<len(toks):
  if st[i] is None:
    j=i
    while j<len(toks) and st[j] is None: j+=1
    t0=en[i-1] if i>0 else 0.3;t1=st[j] if j<len(toks) else DUR_VO
    for k in range(j-i): st[i+k]=t0+(t1-t0)*k/(j-i);en[i+k]=t0+(t1-t0)*(k+1)/(j-i)
    i=j
  else:i+=1
for k in range(1,len(toks)):
  if st[k]<st[k-1]: st[k]=en[k-1]
  if en[k]<=st[k]: en[k]=st[k]+.2
IA=C['insert_after'];ES,EE=T['eins']
LS=[min(st[k] for k in range(len(toks)) if tl[k]==li) for li in range(len(lines))]
LE=[max(en[k] for k in range(len(toks)) if tl[k]==li) for li in range(len(lines))]
# insert sits between line IA and IA+1: keep line IA+1 starting after insert
def at(line,f=0.0):
  if line=='insert': return ES+f*(EE-ES)
  if line=='end': return DUR_VO+f
  s=LS[line];e=LS[line+1] if line+1<len(lines) else DUR_VO
  if line==IA: e=ES
  return s+f*(e-s)
# ---------- video
W_,H_=1080,1920;FPS=30
shots=sorted(C['shots'],key=lambda s:at(s['line'],s.get('f',0)))
clips=[]
for k,s in enumerate(shots):
  t0=0.0 if k==0 else at(s['line'],s.get('f',0))
  t1=at(shots[k+1]['line'],shots[k+1].get('f',0)) if k+1<len(shots) else END
  d=t1-t0;n=max(1,round(d*FPS));out=f'{B}s{k:02d}.mp4';clips.append(out)
  img=s.get('img')
  if not img:
    cmd=['ffmpeg','-y','-loglevel','error','-f','lavfi','-i',f'color=c=0x05070a:s={W_}x{H_}:r={FPS}:d={n/FPS}','-c:v','libx264','-pix_fmt','yuv420p','-crf','18',out]
  elif s.get('fx') is not None or C.get('animate'):
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import animate
    def _at(l,f=0.0): return at(l,f)
    animate.render(D+'img/'+img+'.png',n,t0,s,_at,out);continue
  else:
    z0,z1=s.get('z',[1.05,1.2]);x0,y0,x1,y1=s.get('c',[.5,.5,.5,.5]);sh=s.get('shake',0)
    p=f'(on/{max(n-1,1)})';e=f'(3*{p}*{p}-2*{p}*{p}*{p})'
    z=f'({z0}+({z1}-{z0})*{e})';cx=f'({x0}+({x1}-{x0})*{e})';cy=f'({y0}+({y1}-{y0})*{e})'
    shx=f'{sh}*sin(on*1.7)+{sh}*0.6*sin(on*3.1)' if sh else '0';shy=f'{sh}*cos(on*2.3)' if sh else '0'
    grade=s.get('grade','')
    vf=(f"scale={W_*2}:{H_*2}:flags=lanczos,zoompan=z='{z}':x='max(0,min(iw-iw/zoom,{cx}*iw-iw/zoom/2+({shx})*2))':y='max(0,min(ih-ih/zoom,{cy}*ih-ih/zoom/2+({shy})*2))':d={n}:s={W_}x{H_}:fps={FPS}"+(','+grade if grade else ''))
    cmd=['ffmpeg','-y','-loglevel','error','-loop','1','-i',D+'img/'+img+'.png','-vf',vf,'-frames:v',str(n),'-c:v','libx264','-pix_fmt','yuv420p','-crf','18',out]
  subprocess.run(cmd,check=True)
open(B+'list.txt','w').write(''.join(f"file '{c}'\n" for c in clips))
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',B+'list.txt','-c','copy',B+'pict.mp4'],check=True)
# ---------- overlays (PIL layers -> one RGBA overlay video)
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from overlays import caption,factcard,tag,title,W as OW,H as OH
from PIL import Image,ImageDraw,ImageFont
w2=[[toks[k],st[k],en[k]] for k in range(len(toks))]
chunks=[];cur=[]
for k,w in enumerate(w2):
  cur.append(w)
  if len(cur)>=4 or w[0][-1] in '.,:!?“"' or len(' '.join(x[0] for x in cur))>20 or (k+1<len(tl) and tl[k+1]!=tl[k]): chunks.append(cur);cur=[]
if cur: chunks.append(cur)
ev=[]  # (t0,t1,kind,args)
for ci,c in enumerate(chunks):
  s0=c[0][1];e0=chunks[ci+1][0][1] if ci+1<len(chunks) else c[-1][2]+.4
  e0=min(e0,c[-1][2]+.6)
  if s0<ES: e0=min(e0,ES-.05)
  if e0>s0:
    tx=' '.join(x[0] for x in c)
    for a,b in C['texts'][LANG].get('capmap',{}).items(): tx=re.sub(r'\b'+a+r'\b',b,tx)
    ev.append((s0,e0,'cap',(tx,ci)))
L=C['texts'][LANG]
ev.append((ES,EE+.5,'cap',(L['insert'],999)))
ev.append((*C.get('title_span',[0.05,2.8]),'title',tuple(L['title'])))
for o in L.get('cards',[]):
  t0=at(o['line'],o.get('f',0));ev.append((t0,t0+o.get('d',3.0),o['type'],o))
ev.append((DUR_VO+.15,END,'end',None))
def endcard():
  Lr=Image.new('RGBA',(OW,OH),(0,0,0,150));d=ImageDraw.Draw(Lr)
  cw,ch=900,430;x0=(OW-cw)//2;y0=640
  d.rectangle((x0,y0,x0+cw,y0+ch),fill=(241,234,217,255));d.rectangle((x0,y0,x0+12,y0+ch),fill=(200,40,43,255))
  fm=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeMonoBold.ttf',38);fb=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf',62);fs=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf',38)
  d.text((x0+50,y0+40),L['end'][0],font=fm,fill=(200,40,43,255))
  yy=y0+105
  for ln in L['end'][1]: d.text((x0+50,yy),ln,font=fb,fill=(30,27,24,255));yy+=78
  d.text((x0+50,y0+ch-75),L['end'][2],font=fs,fill=(90,84,78,255))
  fz=52
  while fz>30 and d.textlength(L['end'][3],font=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Black.otf',fz))>372: fz-=2
  st_=Image.new('RGBA',(420,90));sd=ImageDraw.Draw(st_);sd.rectangle((4,4,415,85),outline=(200,40,43,230),width=6)
  sd.text((210,45),L['end'][3],font=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Black.otf',fz),fill=(200,40,43,230),anchor='mm')
  st_=st_.rotate(8,expand=True);Lr.paste(st_,(x0+cw-380,y0-70),st_)
  ff=ImageFont.truetype(fs.path,40);t=L['end'][4];d.text(((OW-d.textlength(t,font=ff))/2,y0+ch+60),t,font=ff,fill=(241,234,217,230))
  return Lr
def layer(kind,a):
  if kind=='cap': return caption(a[0],(),seed=a[1],**C.get('cap',{}))
  if kind=='title': return title(a[0],a[1])
  if kind=='fact': return factcard(a['label'],a['value'],a.get('unit',''),y=a.get('y',240),ang=a.get('ang',-1.2))
  if kind=='tag': return tag(a['text'],y=a.get('y',200))
  if kind=='end': return endcard()
bounds=sorted(set([0.0,END]+[e[0] for e in ev]+[e[1] for e in ev]));bounds=[x for x in bounds if 0<=x<=END]
cache={};lst=open(B+'ov.txt','w');last=None
for i in range(len(bounds)-1):
  t0,t1=bounds[i],bounds[i+1]
  if t1-t0<1/30: continue
  act=tuple(k for k,e in enumerate(ev) if e[0]<=t0+1e-4 and e[1]>=t1-1e-4)
  if act not in cache:
    img=Image.new('RGBA',(OW,OH))
    order=sorted(act,key=lambda k:{'end':0,'title':1,'fact':2,'tag':2,'cap':3}[ev[k][2]])
    for k in order: img=Image.alpha_composite(img,layer(ev[k][2],ev[k][3]))
    fn=B+f'ov{len(cache):03d}.png';img.save(fn);cache[act]=fn
  lst.write(f"file '{cache[act]}'\nduration {t1-t0:.4f}\n");last=cache[act]
lst.write(f"file '{last}'\n");lst.close()
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',B+'ov.txt','-vf','fps=30,format=rgba','-c:v','png',B+'ov.mov'],check=True)
# ---------- audio
def rd(p):
  w=wave.open(p);x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
  return x if w.getnchannels()==1 else x.reshape(-1,w.getnchannels()).mean(1)
Lc=np.zeros(N);Rc=np.zeros(N)
def put(x,t,g=1.0,pan=0.0):
  s=int(t*SR);x=x[:max(0,N-s)];l=np.cos((pan+1)*np.pi/4);r=np.sin((pan+1)*np.pi/4)
  Lc[s:s+len(x)]+=x*g*l*1.414;Rc[s:s+len(x)]+=x*g*r*1.414
def fade(x,fi=.02,fo=.05):
  x=x.copy();a_=int(fi*SR);b_=int(fo*SR)
  if a_: x[:a_]*=np.linspace(0,1,a_)
  if b_: x[-b_:]*=np.linspace(1,0,b_)
  return x
def verb(x,t=2.5,mix=.5):
  ir=noise(t);n=len(ir);ir=lp(ir*np.exp(-np.arange(n)/SR/(t/5)),4000)
  w=fftconvolve(x,ir);w=np.pad(w,(0,len(x)+n-len(w)));w=norm(w)*np.abs(x).max()
  return np.concatenate([x,np.zeros(n)])*(1-mix)+w*mix
def horn(d=2.5,f=110,bright=1.0,detune=0.0):
  tt=t_(d);f0=f*(1+.004*np.sin(2*np.pi*5*tt))*(1+detune*tt/d);ph=2*np.pi*np.cumsum(f0)/SR
  x=sum(np.sin(k*ph)/k**(1.2/bright) for k in range(1,14));x=lp(x,1800*bright)+lp(noise(d),800)*.04
  return norm(x*np.minimum(1,tt/.25)*np.minimum(1,(d-tt)/.6))
def bell(d=4,f=196):
  tt=t_(d);return norm(sum(a_*np.sin(2*np.pi*f*m_*tt)*np.exp(-tt/(d*dd)) for m_,a_,dd in [(1,1,.5),(2.0,.5,.3),(2.4,.6,.25),(3.0,.3,.2),(4.2,.25,.12),(.5,.6,.6)]))
def kettle(d,rise=0.0):
  tt=t_(d);f=2050*(1+rise*tt/d)*(1+.006*np.sin(2*np.pi*6.5*tt));ph=2*np.pi*np.cumsum(f)/SR
  return norm(((np.sin(ph)+.25*np.sin(2*ph))*.6+bp(noise(d),1500,6000)*.35)*np.minimum(1,tt/.6))
def hiss(d): return norm(hp(noise(d),3000))*.1
def wind(d):
  tt=t_(d);return fade(norm(bp(brown(d),200,1200)*(.6+.4*np.sin(2*np.pi*.17*tt)**2)),.8,1.0)
def fog(d):
  tt=t_(d);return fade(norm(lp(brown(d),300)+.3*bp(noise(d),80,200)*(.5+.5*np.sin(2*np.pi*.05*tt))),1.5,1.5)
def flutter(d=1.2):
  tt=t_(d);return norm(bp(noise(d),500,3500)*(np.abs(np.sin(2*np.pi*11*tt))**4)*np.exp(-tt/.6))
def screech(d=1.6):
  tt=t_(d);f=900+500*np.sin(2*np.pi*.7*tt)+200*_rng.standard_normal(len(tt)).cumsum()/SR
  x=np.sin(2*np.pi*np.cumsum(f)/SR)+.5*np.sin(2*np.pi*np.cumsum(f*2.7)/SR)
  return norm(bp(x+.3*noise(d),600,6000)*np.minimum(1,tt/.1)*np.minimum(1,(d-tt)/.3))
def impact(v=1.0):
  x=np.zeros(int(2.5*SR));b_=rd(D+'kit/sfx-boom.wav');x[:len(b_)]+=b_[:len(x)]
  c=crash(1.0);x[int(.02*SR):int(.02*SR)+len(c)]+=c*.8
  for k in range(10):
    s=int((.1+_rng.random()*1.2)*SR);c=clack(.5+_rng.random()*.5,.3+_rng.random()*.5);x[s:s+len(c)]+=c[:len(x)-s]
  return norm(x)*v
def fire(d):
  out=fade(norm(lp(brown(d),500))*.4,1,1)
  for k in range(int(d*14)):
    s=int(_rng.random()*(d-.05)*SR);c=hp(noise(.01),2000)*env_exp(.01,.002)*(.3+_rng.random());out[s:s+len(c)]+=c
  return norm(out)
def crowd(d):
  out=np.zeros(int(d*SR))
  for k in range(int(d*3)):
    s=int(_rng.random()*(d-.6)*SR);dd=.3+_rng.random()*.5;tt=t_(dd);f0=140+_rng.random()*160
    v=np.sin(2*np.pi*f0*tt*(1+.05*np.sin(2*np.pi*5*tt)));v=bp(v+.2*noise(dd),200,2500)*np.sin(np.pi*tt/dd)
    out[s:s+len(v)]+=v[:len(out)-s]*(.3+_rng.random()*.4)
  return fade(norm(out),.3,.5)
def nosignal():
  out=np.zeros(int(1.4*SR))
  for k,f in enumerate([950,1400,1800]):
    tt=t_(.33);x=np.sin(2*np.pi*f*tt)*np.minimum(1,(.33-tt)/.02);out[int(k*.38*SR):int(k*.38*SR)+len(x)]+=x
  return out*.6
def steps(n=6,dt=.42,soft=True):
  st_=rd(D+'kit/sfx-step.wav');out=np.zeros(int((n*dt+1)*SR))
  for k in range(n): s=int(k*dt*SR);out[s:s+len(st_)]+=st_*(.6+.4*_rng.random())
  return lp(out,1800) if soft else out
def breath(d=1.6):
  tt=t_(d);return norm(verb(bp(noise(d),250,900)*np.sin(np.pi*tt/d)**2,1.2,.4))
def kit(n): return rd(D+f'kit/{n}.wav')
FX={'horn':lambda a:verb(horn(a.get('d',2.4),a.get('f',82),a.get('b',.7)),3,.6),'bell':lambda a:verb(bell(3.5,a.get('f',196)),3,.5),
 'kettle':lambda a:kettle(a.get('d',2.5),a.get('rise',0)),'hiss':lambda a:hiss(a.get('d',4)),'wind':lambda a:wind(a.get('d',5)),
 'fog':lambda a:fog(a.get('d',8)),'flutter':lambda a:flutter(),'screech':lambda a:verb(screech(a.get('d',1.6)),2,.4),'impact':lambda a:verb(impact(),2.5,.35),
 'fire':lambda a:fire(a.get('d',6)),'crowd':lambda a:crowd(a.get('d',4)),'nosignal':lambda a:nosignal(),'steps':lambda a:steps(a.get('n',6),a.get('dt',.42)),
 'breath':lambda a:breath(a.get('d',1.6)),'boom':lambda a:kit('sfx-boom'),'heartbeat':lambda a:kit('sfx-heartbeat'),'whoosh':lambda a:kit('sfx-whoosh'),
 'click':lambda a:click(a.get('p',1.0)),'thump':lambda a:thump(.6,a.get('f',80)),'creak':lambda a:verb(creak(.8),1.5,.4),'ding':lambda a:ding(.5),
 'clack':lambda a:clack(.7,.6),'crowbar':lambda a:crash(.8)}
vo=rd(D+'audio/vo-final.wav')
amb=kit('amb-outdoor' if C.get('amb','outdoor')=='outdoor' else 'amb-indoor')
reps=int(np.ceil(N/len(amb)));put(fade(np.tile(amb,reps)[:N],1,1.5),0,C.get('amb_gain',.22))
for s in C['sfx']:
  x=FX[s['fx']](s);t=at(s['line'],s.get('f',0))+s.get('dt',0)
  for r in range(s.get('repeat',1)): put(x,t+r*s.get('every',1.0),s.get('g',.4),s.get('pan',0))
put(kit('sfx-boom'),0.05,.45);put(kit('sfx-boom'),DUR_VO+.15,.35)
mu=kit('music-v2-loud');M=np.zeros(N);m=fade(mu[:min(len(mu),N)],1.5,1.5);M[:len(m)]+=m
VOL=np.zeros(N);VOL[:len(vo)]=vo[:N];Lc+=VOL;Rc+=VOL
env=np.convolve(np.abs(VOL),np.ones(int(.05*SR))/int(.05*SR),'same');red=np.ones(N);o=env>.03;red[o]=(.03+(env[o]-.03)/6)/env[o]
red=np.convolve(red,np.ones(int(.15*SR))/int(.15*SR),'same');M=M*.2*red
gate=np.ones(N)
for g0,g1 in C.get('music_gaps',[]): a0=int(at(*g0)*SR);a1=int(at(*g1)*SR);gate[a0:a1]=np.minimum(gate[a0:a1],0)
gate=np.convolve(gate,np.ones(int(.3*SR))/int(.3*SR),'same');Lc+=M*gate;Rc+=M*gate
es,ee=int(ES*SR),int(EE*SR);pass
out=np.stack([Lc,Rc],1);out=out/np.abs(out).max()*.89
ww=wave.open(B+'mix.wav','wb');ww.setnchannels(2);ww.setsampwidth(2);ww.setframerate(SR);ww.writeframes((out*32767).astype(np.int16).tobytes());ww.close()
outname=D+C['out'][LANG]
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',B+'pict.mp4','-i',B+'mix.wav','-i',B+'ov.mov','-filter_complex','[0:v][2:v]overlay=0:0:format=auto,format=yuv420p[v]','-map','[v]','-map','1:a','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-af','loudnorm=I=-15:TP=-1.5:LRA=11','-ar','48000','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',outname],check=True)
for c in clips: os.remove(c)
os.remove(B+'pict.mp4')
for f in cache.values(): os.remove(f)
os.remove(B+'ov.mov')
print('ok',outname,round(END,2),'lines',[round(x,1) for x in LS])
