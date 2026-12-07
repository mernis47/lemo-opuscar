# Build page/timing.js + voice.wav from lines.json and voice/n*.mp3 (+ voice/asr.json).
# usage (inside film dir): python3 tim.py [start=0.6] [gap=0.45] [tail=3.0]  ; per-line gaps via gaps.json {"n3":0.9}
import json, os, subprocess, sys
start = float(sys.argv[1]) if len(sys.argv) > 1 else 0.6
GAP = float(sys.argv[2]) if len(sys.argv) > 2 else 0.45
TAIL = float(sys.argv[3]) if len(sys.argv) > 3 else 3.0
lines = json.load(open('lines.json'))
asr = json.load(open('voice/asr.json')) if os.path.exists('voice/asr.json') else {}
gaps = json.load(open('gaps.json')) if os.path.exists('gaps.json') else {}
def dur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]).decode())
t = start; out = []; inputs = []; filt = []
for i, (lid, tts, sub) in enumerate(lines):
    f = f'voice/{lid}.mp3'; d = dur(f)
    t += gaps.get(lid, 0)
    words = sub.split(); a = asr.get(lid, [])
    if len(a) == len(words):
        ws = [[w, round(t + x['s'], 2), round(t + x['e'], 2)] for w, x in zip(words, a)]
    else:
        s0 = a[0]['s'] if a else 0.05; e0 = a[-1]['e'] if a else d - 0.1
        L = sum(len(w) + 2 for w in words); c = s0; ws = []
        for w in words:
            k = (e0 - s0) * (len(w) + 2) / L; ws.append([w, round(t + c, 2), round(t + c + k, 2)]); c += k
    out.append({'id': lid, 't': round(t, 2), 'd': round(d, 2), 'sub': sub, 'words': ws})
    inputs += ['-i', f]; filt.append(f'[{i}]aresample=48000,adelay={int(t*1000)}|{int(t*1000)}[a{i}]')
    t += d + GAP
total = round(t - GAP + TAIL, 2)
os.makedirs('page', exist_ok=True)
open('page/timing.js', 'w').write('export default ' + json.dumps({'total': total, 'lines': out}, ensure_ascii=False) + ';\n')
n = len(lines)
fc = ';'.join(filt) + ';' + ''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0,apad,atrim=0:{total}[o]'
subprocess.run(['ffmpeg','-v','error','-y',*inputs,'-filter_complex',fc,'-map','[o]','-ac','1','-ar','48000','voice.wav'], check=True)
print('total', total)
