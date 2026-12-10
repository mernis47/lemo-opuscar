import sys,wave,json,numpy as np
sys.path.insert(0,'/home/user/lemo-opuscar/core/audio')
from sfx import *
from sfx import _rng
from scipy.signal import fftconvolve
P='/home/user/lemo-opuscar/stories/muenster/part01-tr/'
sys.path.insert(0,P+'build');from remap import R as RM
def rd(p):
  w=wave.open(p);a=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
  return a if w.getnchannels()==1 else a.reshape(-1,w.getnchannels()).mean(1)
DUR=58.8;N=int(DUR*SR)
L=np.zeros(N);R=np.zeros(N)
def put(x,at,g=1.0,pan=0.0):
  at=RM(at)
  s=int(at*SR);x=x[:max(0,N-s)]
  l=np.cos((pan+1)*np.pi/4);r=np.sin((pan+1)*np.pi/4)
  L[s:s+len(x)]+=x*g*l*1.414;R[s:s+len(x)]+=x*g*r*1.414
def fade(x,fi=.02,fo=.05):
  x=x.copy();a=int(fi*SR);b=int(fo*SR)
  if a: x[:a]*=np.linspace(0,1,a)
  if b: x[-b:]*=np.linspace(1,0,b)
  return x
_ir=None
def verb(x,t=2.5,mix=.5):
  global _ir
  ir=noise(t);n=len(ir);ir=ir*np.exp(-np.arange(n)/SR/(t/5));ir=lp(ir,4000)
  w=fftconvolve(x,ir);w=np.pad(w,(0,len(x)+n-len(w)));w=norm(w)*np.abs(x).max()
  y=np.concatenate([x,np.zeros(n)])
  return y*(1-mix)+w*mix
def horn(d=2.5,f=110,bright=1.0,detune=0.0):
  tt=t_(d);f0=f*(1+.004*np.sin(2*np.pi*5*tt))*(1+detune*tt/d)
  ph=2*np.pi*np.cumsum(f0)/SR
  x=sum(np.sin(k*ph)/k**(1.2/bright) for k in range(1,14))
  x=lp(x,1800*bright)+lp(noise(d),800)*.04
  env=np.minimum(1,tt/.25)*np.minimum(1,(d-tt)/.6)
  return norm(x*env)
def bell(d=4,f=196):
  tt=t_(d);x=sum(a*np.sin(2*np.pi*f*m*tt)*np.exp(-tt/(d*dd)) for m,a,dd in [(1,1,.5),(2.0,.5,.3),(2.4,.6,.25),(3.0,.3,.2),(4.2,.25,.12),(.5,.6,.6)])
  return norm(x)
def kettle(d,rise=0.0):
  tt=t_(d);f=2050*(1+rise*tt/d)*(1+.006*np.sin(2*np.pi*6.5*tt))
  ph=2*np.pi*np.cumsum(f)/SR
  tone=np.sin(ph)+.25*np.sin(2*ph)
  air=bp(noise(d),1500,6000)*.35
  env=np.minimum(1,tt/.6)*(.75+.25*np.sin(2*np.pi*.7*tt))
  return norm((tone*.6+air)*env)
def hiss(d): return norm(hp(noise(d),3000))*.1
def wind(d):
  tt=t_(d);b=brown(d);x=bp(b,200,1200)*(.6+.4*np.sin(2*np.pi*.17*tt)**2)
  return fade(norm(x),.8,1.0)
def flutter(d=1.2):
  tt=t_(d);x=bp(noise(d),500,3500)*(np.abs(np.sin(2*np.pi*11*tt))**4)*np.exp(-tt/.6)
  return norm(x)
def cobbles(d):
  out=np.zeros(int(d*SR));t=0.0
  while t<d-.1:
    c=clack(.5+_rng.random()*.3,.3+_rng.random()*.5);c=lp(c,2500);s=int(t*SR);out[s:s+len(c)]+=c[:len(out)-s];t+=.05+_rng.random()*.07
  chain=bp(noise(d),3000,8000)*.05
  return fade(norm(out+chain),.2,.3)
def breath(d=1.6):
  tt=t_(d);x=bp(noise(d),250,900)*np.sin(np.pi*tt/d)**2
  return norm(verb(x,1.2,.4))

T=json.load(open(P+'audio/timing.json'))
# Voice
vo=rd(P+'audio/vo-final.wav');put(vo,0,1.0)
# --- ambience
ao=rd(P+'kit/amb-outdoor.wav');ai=rd(P+'kit/amb-indoor.wav')
put(fade(ao[:int(26.6*SR)],1,1.5),0,.25)
put(fade(ai[:int((T['eins'][0]-RM(26.6))*SR)],1,.05),26.6,.22)   # room tone ends where Eins falls
put(fade(ai[int(22*SR):int((22+58.8-RM(50.4))*SR)],.3,.05),50.4,.22)
# --- music (quiet, sidechained later)
mu=rd(P+'kit/music-v2-loud.wav')
M=np.zeros(N);m=mu[:int(RM(48.2)*SR)];m=fade(m,1.5,.6);M[:len(m)]+=m
m2=fade(mu[int(50*SR):int(58*SR)],.8,1.0);s=int(RM(51.0)*SR);M[s:s+len(m2)]+=m2[:N-s]
# --- SFX timeline
boom=rd(P+'kit/sfx-boom.wav');hb=rd(P+'kit/sfx-heartbeat.wav');wh=rd(P+'kit/sfx-whoosh.wav')
put(verb(horn(2.4,82,.7),3,.6),0.25,.35,-.3)        # distant horn under hook
put(hiss(6.0),0,.25)
put(boom,0.05,.55)                                  # PART 1 hit
put(wh,1.9,.3)
put(click(.7),6.75,.6); put(click(.9),6.85,.35)    # recorder button
put(thump(.4,90),9.0,.3)                            # mic bump
put(ding(.5),11.0,.25,.3)                           # bicycle bell
put(cobbles(3.3),11.15,.45)
put(verb(clack(.6,.4),1.2,.6),12.5,.15)            # arcade echo
put(wind(6.2),14.4,.45)
for t0 in (15.3,16.6,19.2): put(verb(creak(.9),1.5,.4),t0,.45,.2)
put(boom,18.4,.35)                                  # Seit 1536
put(verb(horn(2.6,147,1.0),3.5,.5),21.85,.55,.2)    # Kupferhorn blast
put(flutter(1.4),22.4,.4,-.4)
for k in range(3): put(verb(bell(3.5,196),3,.5),23.6+k*1.0,.3)   # midnight bell
put(fade(kettle(2.5),.4,.4),26.5,.35)               # kettle whistle (fades when turned off)
put(click(.5),29.2,.7)                              # stove knob
put(click(1.3),30.9,.5)                             # headphone jack
put(bp(horn(1.6,147,.8),300,3000),31.9,.3)          # horn through headphones
put(hiss(9.0),31.8,.6)
put(verb(norm(np.tanh(3*horn(3.0,55,.6,-.08))),3,.5),36.5,.6)  # 4th horn, distorted
put(breath(1.8),38.7,.5)
for k in range(5): put(hb,37.4+k*.85,.5)
for t0 in (41.0,41.5,42.3): put(verb(creak(.6),2,.5),t0,.55,-.2)
put(verb(norm(lp(creak(.4),1500)),2,.5),42.7,.5)   # rusty rotation
put(wh,45.6,.25,-.6)
# Eins: whisper left ear handled by VO; add breath close left + hard silence after
put(bp(noise(.5),800,5000)*np.sin(np.pi*t_(.5)/.5)*.05,48.2,1.0,-.9)
put(thump(.6,80),50.85,.8); put(clack(.7,.6),50.95,.6)   # headphones drop on desk
put(kettle(3.6,.35),53.25,.4)                       # kettle rising -> cut
put(boom,57.0,.3)
put(verb(horn(1.6,82,.6),3,.7),57.1,.3)            # distant horn sting
# Hard cut silence after Eins: mute everything except VO 48.5-50.3
VOL=np.zeros(N);VOL[:len(vo)]=vo[:N]
s,e=int(T['eins'][1]*SR),int(RM(50.5)*SR)
gate=np.ones(N);gate[s:e]=0.0
L=(L-VOL)*gate+VOL;R=(R-VOL)*gate+VOL
# Pan the Eins whisper hard left
es,ee=int(T['eins'][0]*SR),int(T['eins'][1]*SR)
w=VOL[es:ee].copy();L[es:ee]+=w*.5;R[es:ee]-=w*.8
# music: sidechain against voice (thr .03 ratio 6), volume .2
env=np.abs(VOL);k=int(.05*SR);env=np.convolve(env,np.ones(k)/k,'same')
red=np.ones(N);over=env>.03;red[over]=(.03+(env[over]-.03)/6)/env[over]
red=np.convolve(red,np.ones(int(.15*SR))/int(.15*SR),'same')
M=M*.2*red*gate
L+=M;R+=M
out=np.stack([L,R],1);out=limit(out.reshape(-1),.9).reshape(-1,2) if False else out
pk=np.abs(out).max();out=out/pk*.89
ww=wave.open(P+'build/mix.wav','wb');ww.setnchannels(2);ww.setsampwidth(2);ww.setframerate(SR)
ww.writeframes((out*32767).astype(np.int16).tobytes());print('ok',pk)
