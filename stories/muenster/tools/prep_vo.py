"""usage: prep_vo.py DIR LANG ANCHOR_WORD [target_seconds]
DIR/audio/vo-raw.mp3 + DIR/audio/insert.mp3 (whisper, inserted after ANCHOR_WORD) -> vo-final.wav, timing.json"""
import sys,wave,json,subprocess,numpy as np
D,LANG,ANCH=sys.argv[1:4];TARGET=float(sys.argv[4]) if len(sys.argv)>4 else 57.0
A=D+'/audio/';sr=48000
def sh(*a): subprocess.run(a,check=True)
sh('ffmpeg','-y','-loglevel','error','-i',A+'vo-raw.mp3','-ar','48000','-ac','1',A+'_vo48.wav')
sh('ffmpeg','-y','-loglevel','error','-i',A+'vo-raw.mp3','-ar','16000','-ac','1',A+'_vo16.wav')
sh('ffmpeg','-y','-loglevel','error','-i',A+'insert.mp3','-ar','48000','-ac','1',A+'_ins48.wav')
def rd(p):
  w=wave.open(p);return np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
def wr(p,a):
  w=wave.open(p,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(a,-1,1)*32767).astype(np.int16).tobytes())
from faster_whisper import WhisperModel
m=WhisperModel('small',compute_type='int8')
segs,_=m.transcribe(rd(A+'_vo16.wav'),language=LANG,word_timestamps=True)
words=[[x.word.strip(),round(x.start,2),round(x.end,2)] for s in segs for x in s.words]
a=rd(A+'_vo48.wav');hop=480
db=20*np.log10(np.array([np.sqrt(np.mean(a[i:i+hop]**2)) for i in range(0,len(a)-hop,hop)])+1e-9);sil=db<-42
runs=[];i=0;n=len(sil)
while i<n:
  if sil[i]:
    j=i
    while j<n and sil[j]: j+=1
    runs.append((i*hop/sr,j*hop/sr));i=j
  else:i+=1
def norm(w): return ''.join(c for c in w.lower() if c.isalnum())
anc=[words[-1]] if ANCH=='LAST' else [w for w in words if norm(w[0])==norm(ANCH)]
if not anc: sys.exit('anchor not found: '+ANCH+' in '+' '.join(w[0] for w in words))
anc=anc[0]
out=[];tm=[];pos=0.0;newt=0.0
for s,e in runs:
  if e-s<0.25: continue
  keep=0.2
  if abs(s-anc[2])<0.3: keep=0.0
  if s<0.05: keep=0.05
  if e>len(a)/sr-0.05: keep=0.1
  if e-s<=keep: continue
  seg=a[int(pos*sr):int((s+keep/2)*sr)];tm.append((pos,newt));out.append(seg);newt+=len(seg)/sr;pos=e-keep/2
seg=a[int(pos*sr):];tm.append((pos,newt));out.append(seg)
b=np.concatenate(out);wr(A+'_tight.wav',b)
ins=rd(A+'_ins48.wav');idx=np.where(np.abs(ins)>0.01)[0];ins=ins[max(0,idx[0]-1200):idx[-1]+2400]
extra=0.3+0.35+len(ins)/sr+0.6
T=max(1.0,(len(b)/sr)/(TARGET-extra))
print('tight',round(len(b)/sr,2),'tempo',round(T,3))
sh('ffmpeg','-y','-loglevel','error','-i',A+'_tight.wav','-af',f'atempo={T}','-ar','48000',A+'_fast.wav')
v=rd(A+'_fast.wav')
def mp(t):
  for p,nn in reversed(tm):
    if t>=p-1e-6: return nn+(t-p)
  return t
cut=(mp(anc[2])+0.08)/T;ci=int(cut*sr)
final=np.concatenate([np.zeros(int(.3*sr)),v[:ci],np.zeros(int(.35*sr)),ins,np.zeros(int(.6*sr)),v[ci:]])
wr(A+'vo-final.wav',final)
shift=0.35+len(ins)/sr+0.6;W=[]
for w,s,en in words:
  ns=.3+mp(s)/T;ne=.3+mp(en)/T
  if words.index([w,s,en])>words.index(anc): ns+=shift;ne+=shift
  W.append([w,round(ns,2),round(ne,2)])
es=.3+cut+.35
json.dump({'words':W,'eins':[round(es,2),round(es+len(ins)/sr,2)],'dur':len(final)/sr,'tempo':T},open(A+'timing.json','w'),ensure_ascii=False)
import os
for f in ['_vo48.wav','_vo16.wav','_ins48.wav','_tight.wav','_fast.wav']: os.remove(A+f)
print('final',round(len(final)/sr,2),'insert at',round(es,2))
print(' '.join(f"{w}@{s}" for w,s,e in W))
