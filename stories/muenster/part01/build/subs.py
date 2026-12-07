import json
P='/home/user/lemo-opuscar/stories/muenster/part01/'
T=json.load(open(P+'audio/timing.json'));W=T['words']
fix={'Tom':'Turm','St.':'Sankt','quetschen':'quietschen','reist':'reißt',"Oma's":'Omas','jede':'Jede','1536,':'1536.','Stunde,':'Stunde','Mitternacht,':'Mitternacht.','Uhr,':'Uhr:','Ketten,':'Ketten.','still,':'still.','bis':'Bis','Tief,':'Tief.','Dann':'Dann,','jemand.':'jemand:'}
w2=[]
i=0
while i<len(W):
  w,s,e=W[i]
  if w=='0' and i+1<len(W) and W[i+1][0].startswith('.13'):
    w2.append(['00:13',s,W[i+1][2]]);i+=2;continue
  if w=='Uhr' and w2 and w2[-1][0]=='00:13': w2[-1][2]=e; i+=1; continue
  if w=='Uhr,' and w2 and w2[-1][0]=='00:13': w2[-1][0]='00:13:';w2[-1][2]=e;i+=1;continue
  w2.append([fix.get(w,w),s,e]);i+=1
for k in range(1,len(w2)):
  if w2[k-1][0][-1] in '.:' and w2[k][0][0].islower() and w2[k][0]!='00:13': w2[k][0]=w2[k][0][0].upper()+w2[k][0][1:]
for k in range(len(w2)-1):
  if w2[k][0]=='pfeift' and w2[k+1][0]=='und': w2[k][0]='pfeift.';w2[k+1][0]='Und'
# fix ordering glitches
for k in range(1,len(w2)):
  if w2[k][1]<w2[k-1][1]: w2[k][1]=w2[k-1][2]
  if w2[k][2]<=w2[k][1]: w2[k][2]=w2[k][1]+.2
# chunks
chunks=[];cur=[]
for w in w2:
  cur.append(w)
  if len(cur)>=3 or w[0][-1] in '.,:' or len(''.join(x[0] for x in cur))>16:
    chunks.append(cur);cur=[]
if cur: chunks.append(cur)
def ts(t):
  h=int(t//3600);m=int(t%3600//60);s=t%60;return f'{h}:{m:02d}:{s:05.2f}'
hdr='''[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Black,70,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,6,2,5,40,40,0,1
Style: Title,Inter Black,150,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,6,0,1,9,0,5,40,40,0,1
Style: Big,Inter Black,120,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,2,0,1,8,0,5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''
ev=[]
Y=1340;YEL='{\\c&H00D7FF&}';WH='{\\c&HFFFFFF&}'
for ci,c in enumerate(chunks):
  cend=chunks[ci+1][0][1] if ci+1<len(chunks) else c[-1][2]+.4
  cend=min(cend,c[-1][2]+.6)
  for k,w in enumerate(c):
    s=w[1];e=c[k+1][1] if k+1<len(c) else cend
    txt=' '.join((YEL+x[0]+WH) if j==k else x[0] for j,x in enumerate(c))
    ev.append(f'Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{{\\pos(540,{Y})}}{txt}')
es,ee=T['eins']
ev.append(f'Dialogue: 1,{ts(es)},{ts(ee+.9)},Big,,0,0,0,,{{\\pos(540,{Y})\\c&H2020E0&\\fad(0,300)}}„Eins.“')
ev.append(f'Dialogue: 1,0:00:00.05,0:00:02.60,Title,,0,0,0,,{{\\pos(540,420)\\fad(60,250)\\t(0,180,\\fscx112\\fscy112)\\t(180,400,\\fscx100\\fscy100)}}PART 1')
ev.append(f'Dialogue: 1,0:00:00.10,0:00:02.60,Cap,,0,0,0,,{{\\pos(540,560)\\fs46\\c&HC8C8C8&\\fad(200,250)}}DIE GEZÄHLTEN')
ev.append(f'Dialogue: 1,{ts(18.4)},{ts(20.6)},Big,,0,0,0,,{{\\pos(540,520)\\fad(150,200)}}Seit 1536.')
ev.append(f'Dialogue: 1,{ts(34.8)},{ts(37.8)},Big,,0,0,0,,{{\\pos(540,520)\\c&H2020E0&\\fad(80,200)}}00:13')
ev.append(f'Dialogue: 1,{ts(57.0)},{ts(58.8)},Big,,0,0,0,,{{\\pos(540,900)\\fad(200,0)}}Part 2')
ev.append(f'Dialogue: 1,{ts(57.2)},{ts(58.8)},Cap,,0,0,0,,{{\\pos(540,1040)\\c&HC8C8C8&\\fad(200,0)}}morgen · 00:13')
open(P+'build/subs.ass','w').write(hdr+'\n'.join(ev)+'\n')
print(len(ev),' '.join(x[0] for x in w2))
