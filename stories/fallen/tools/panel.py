"""Builds the fixed upload panel (stories/fallen/panel/) from every <dir>/YUKLEME.md.
Run from stories/fallen:  python3 tools/panel.py   then publish panel/ (see PRODUKTION.md)."""
import os,re,json,glob,subprocess
from PIL import Image
os.makedirs('panel',exist_ok=True)
themen=open('THEMEN.md').read()
items=[]
for y in sorted(glob.glob('*/YUKLEME.md')):
  d=y.split('/')[0]
  s=open(y).read()
  blocks=re.findall(r'```\n(.*?)\n```',s,re.S)
  if len(blocks)<3: continue
  m=re.search(r'✅ (\d{4}-\d\d-\d\d) `?'+re.escape(d)+r'\b',themen)
  m2=re.search(r'<!-- date: (\S+) -->',s)
  date=m.group(1) if m else (m2.group(1) if m2 else '')
  lang='de' if 'Almanca' in s.split('\n')[0] else 'tr'
  name=s.split('\n')[0].lstrip('# ').split(' – ')[0]
  mp4=[f for f in os.listdir(d) if f.endswith('.mp4')]
  cov=[f for f in sorted(os.listdir(d)) if f.startswith('cover') and f.endswith('.jpg')]
  if not mp4 or not cov: continue
  im=Image.open(f'{d}/{cov[0]}').convert('RGB')
  im.save(f'panel/{d}.jpg',quality=88)
  ARCH=set(open('tools/panel_archive.txt').read().split()) if os.path.exists('tools/panel_archive.txt') else set()
  v=f'panel/{d}.mp4'
  if d in ARCH: pass
  elif not os.path.exists(v) or os.path.getmtime(v)<os.path.getmtime(f'{d}/{mp4[0]}'):
    dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'{d}/{mp4[0]}'],capture_output=True,text=True).stdout)
    mr=min(2400,int(30*8*1024*0.92/dur)-170)  # stay under 30 MB
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f'{d}/{mp4[0]}','-c:v','libx264','-crf','24','-preset','slow',
      '-maxrate',f'{mr}k','-bufsize',f'{2*mr}k','-c:a','aac','-b:a','160k','-movflags','+faststart',v],check=True)
  pz=json.load(open(f'{d}/PUAN.json')) if os.path.exists(f'{d}/PUAN.json') else None
  items.append(dict(id=d,puan=pz,date=date,lang=lang,name=name,title=blocks[0],desc=blocks[1],tags=blocks[2],
    video='' if d in ARCH else f'{d}.mp4',wide=im.width>im.height,cover=f'{d}.jpg',vname=mp4[0],cname=mp4[0][:-4]+'-Kapak.jpg'))
items.sort(key=lambda i:(i['date'],i['lang']=='tr'),reverse=True)
tpl=open('tools/panel.html').read()
open('panel/index.html','w').write(tpl.replace('/*DATA*/[]',json.dumps(items,ensure_ascii=False).replace('</','<\\/')))
print(len(items),'videos')
