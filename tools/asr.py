import json,sys,os
os.environ['SSL_CERT_FILE']='/root/.ccr/ca-bundle.crt'
from faster_whisper import WhisperModel
m=WhisperModel('small',device='cpu',compute_type='int8')
d=sys.argv[1]; L=json.load(open(f'{d}/lines.json')); out={}
for lid,tts,sub in L:
    segs,_=m.transcribe(f'{d}/voice/{lid}.mp3',language='de',word_timestamps=True)
    ws=[dict(w=w.word.strip(),s=round(w.start,3),e=round(w.end,3)) for s in segs for w in s.words]
    out[lid]=ws; print(lid,'|',' '.join(w['w'] for w in ws))
json.dump(out,open(f'{d}/voice/asr.json','w'),ensure_ascii=False)
