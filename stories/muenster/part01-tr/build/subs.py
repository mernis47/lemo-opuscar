import json,re,difflib,sys
P='/home/user/lemo-opuscar/stories/muenster/part01-tr/'
sys.path.insert(0,P+'build');from remap import R
T=json.load(open(P+'audio/timing.json'));W=T['words']
S=open(P+'script.txt').read().split()
def nz(x): return re.sub(r"[^\wçğıöşü]","",x.lower().replace('İ','i'))
a=[nz(x) for x in S];b=[nz(w[0]) for w in W]
st=[None]*len(S);en=[None]*len(S)
for blk in difflib.SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks():
  for k in range(blk.size): st[blk.a+k]=W[blk.b+k][1];en[blk.a+k]=W[blk.b+k][2]
# fill gaps by interpolation between known neighbours
i=0
while i<len(S):
  if st[i] is None:
    j=i
    while j<len(S) and st[j] is None: j+=1
    t0=en[i-1] if i>0 else 0.3; t1=st[j] if j<len(S) else T['dur']
    n=j-i
    for k in range(n): st[i+k]=t0+(t1-t0)*k/n; en[i+k]=t0+(t1-t0)*(k+1)/n
    i=j
  else: i+=1
w2=[[S[k],st[k],en[k]] for k in range(len(S))]
for k in range(1,len(w2)):
  if w2[k][1]<w2[k-1][1]: w2[k][1]=w2[k-1][2]
  if w2[k][2]<=w2[k][1]: w2[k][2]=w2[k][1]+.2
chunks=[];cur=[]
for w in w2:
  cur.append(w)
  if len(cur)>=3 or w[0][-1] in '.,:' or len(''.join(x[0] for x in cur))>16: chunks.append(cur);cur=[]
if cur: chunks.append(cur)
def ts(t):
  return f'{int(t//3600)}:{int(t%3600//60):02d}:{t%60:05.2f}'
hdr=open('/home/user/lemo-opuscar/stories/muenster/part01/build/subs.ass').read().split('[Events]')[0]+'[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n'
ev=[];Y=1340;YEL='{\\c&H00D7FF&}';WH='{\\c&HFFFFFF&}'
for ci,c in enumerate(chunks):
  cend=chunks[ci+1][0][1] if ci+1<len(chunks) else c[-1][2]+.4
  cend=min(cend,c[-1][2]+.6)
  for k,w in enumerate(c):
    s=w[1];e=c[k+1][1] if k+1<len(c) else cend
    txt=' '.join((YEL+x[0]+WH) if j==k else x[0] for j,x in enumerate(c))
    ev.append(f'Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{{\\pos(540,{Y})}}{txt}')
es,ee=T['eins']
ev.append(f'Dialogue: 1,{ts(es)},{ts(ee+.9)},Big,,0,0,0,,{{\\pos(540,{Y})\\c&H2020E0&\\fad(0,300)}}“Bir.”')
ev.append('Dialogue: 1,0:00:00.05,0:00:02.60,Title,,0,0,0,,{\\pos(540,420)\\fad(60,250)\\t(0,180,\\fscx112\\fscy112)\\t(180,400,\\fscx100\\fscy100)}PART 1')
ev.append('Dialogue: 1,0:00:00.10,0:00:02.60,Cap,,0,0,0,,{\\pos(540,560)\\fs46\\c&HC8C8C8&\\fad(200,250)}SAYILANLAR')
ev.append(f'Dialogue: 1,{ts(R(18.4))},{ts(R(20.6))},Big,,0,0,0,,{{\\pos(540,520)\\fs100\\fad(150,200)}}1536\'dan beri.')
ev.append(f'Dialogue: 1,{ts(R(34.8))},{ts(R(37.8))},Big,,0,0,0,,{{\\pos(540,520)\\c&H2020E0&\\fad(80,200)}}00:13')
ev.append(f'Dialogue: 1,{ts(57.1)},{ts(58.8)},Big,,0,0,0,,{{\\pos(540,900)\\fad(200,0)}}Part 2')
ev.append(f'Dialogue: 1,{ts(57.3)},{ts(58.8)},Cap,,0,0,0,,{{\\pos(540,1040)\\c&HC8C8C8&\\fad(200,0)}}yarın · 00:13')
open(P+'build/subs.ass','w').write(hdr+'\n'.join(ev)+'\n')
print(' | '.join(f"{w[0]}@{w[1]:.1f}" for w in w2[::6]))
