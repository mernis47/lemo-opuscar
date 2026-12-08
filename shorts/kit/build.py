import json,math
OPEN=json.load(open('opening-layers.json')); LB=json.load(open('local-boxes.json'))
W,H=1280,1280*1280/720; K0=1280/1072; LAY={}
DUR=59.324083; END=59.924083
def img(id_,path,s=1.0,fx=536,fy=960,frm=None,keys=None):
    k=K0*s; w=1072*k; h=1920*k; x=640-fx*k; y=H/2-fy*k
    x=min(0,max(W-w,x)); y=min(0,max(H-h,y))
    L={"id":id_,"type":"image","path":path,"x":round(x,2),"y":round(y,2),"w":round(w,2),"h":round(h,2)}
    if frm is not None: L["from"]=frm
    if keys: L["keys"]=keys
    LAY[id_]=L; return L
def fade(t0,t1): return [{"t":t0,"alpha":0},{"t":t1,"alpha":1}]
def rb(L,name):
    k=L["w"]/1072; x0,y0,x1,y1=LB[name]
    x=math.ceil(max(0,L["x"]+x0*k)); y=math.ceil(max(0,L["y"]+y0*k)); X=min(W-1,L["x"]+x1*k); Y=min(H-2,L["y"]+y1*k)
    return {"x":x,"y":y,"w":math.floor(X-x),"h":math.floor(Y-y)}
FULL={"x":0,"y":0,"w":1279,"h":2273}
shots=[OPEN["shot"]];pm=[]
pm.append({"shot":0,"kind":"state_reveal","intent":"Hook: the measuring recorder in the office goes wild","before":"Technician, physicist and police officer watch a flat recorder line","after":"The needle scrawls wild spikes and they all recoil","layer_ids":["hook-before","hook-after"],"region":OPEN["opening"]["picture"]["region"],"times":{"before":0.9,"mid":1.2,"after":1.45,"hold":2.6}})
def env(start,end,path,ov,intent,before,after,s=1.0,fx=536,fy=960,at=0.3):
    d=end-start; n=len(shots); b=img(f"s{n}-img",path,s,fx,fy); o=img(f"s{n}-{ov}",f"art/env-{ov}.png",s,fx,fy,frm=round(at*d,3),keys=fade(round(at*d,3),round((at+0.3)*d,3)))
    shots.append({"start":start,"end":end,"layers":[b,o]})
    pm.append({"shot":n,"kind":"environment","intent":intent,"before":before,"after":after,"layer_ids":[b["id"],o["id"]],"region":FULL,
      "times":{"before":round(start+0.1*d,3),"mid":round(start+(at+0.15)*d,3),"after":round(start+(at+0.32)*d,3),"hold":round(start+0.93*d,3)}})
def reveal(start,end,base,after_local,name,intent,before,after,at):
    d=end-start; n=len(shots); b=img(f"s{n}-a",base); o=img(f"s{n}-b",after_local,frm=at,keys=fade(at,at+0.4))
    shots.append({"start":start,"end":end,"layers":[b,o]})
    pm.append({"shot":n,"kind":"state_reveal","intent":intent,"before":before,"after":after,"layer_ids":[b["id"],o["id"]],"region":rb(o,name),
      "times":{"before":round(start+at-0.25,3),"mid":round(start+at+0.2,3),"after":round(start+at+0.45,3),"hold":round(start+min(d-0.1,at+1.0),3)}})
A="art/"
env(3.0,5.6,A+"office.png","vignette","Something in the office would not rest","The quiet office","Shadows creep in from the edges")
env(5.6,8.2,A+"street.png","cold","Autumn 1967, an old street in Rosenheim","Evening street, one office window lit","The night turns cold and blue")
env(8.2,11.2,A+"office.png","cold","The law office of Sigmund Adam","The lawyer reading at his desk","The room turns cold",s=1.6,fx=690,fy=700)
env(11.2,14.2,A+"office.png","dark","The ceiling neon tubes keep going out","The neon tubes on the ceiling","The lights die and the room goes dark",s=1.7,fx=640,fy=320,at=0.25)
reveal(14.2,17.2,A+"office.png",A+"office-tubes.png","office-tubes","Electricians find the tubes twisted out of their sockets","Neat neon tubes in their fittings","The tubes hang twisted out of their sockets",0.6)
env(17.2,20.2,A+"office-tubes.png","dark","The fuses blow, for no reason","The twisted tubes over the office","Power fails and the room drops into darkness",s=1.3,fx=640,fy=500,at=0.2)
env(20.2,23.2,A+"phone.png","vignette","The telephone dials the speaking clock","The old rotary phone in the dark office","Darkness tightens around the phone")
env(23.2,26.2,A+"phone-glow.png","cold","Up to fifty times a day","The phone glowing eerily","The light turns cold and blue")
env(26.2,28.4,A+"phone-glow.png","vignette","Though no one touches it","Close on the glowing dial","Darkness closes around the dial",s=1.6,fx=560,fy=1150)
env(28.4,31.0,A+"recorder.png","cold","The municipal utility installs measuring equipment","Technician, physicist and police officer by the recorder","The room turns cold")
reveal(31.0,33.7,A+"recorder.png",A+"spike-local.png","spike-local","Physicists and police see the needles jump","A flat line on the recorder","The recorder scrawls wild spikes; everyone recoils",0.5)
env(33.7,35.8,A+"recorder-spike.png","vignette","Around forty witnesses","Close on the wild chart","Darkness closes in",s=1.6,fx=760,fy=1150)
reveal(35.8,38.8,A+"office-tubes.png",A+"chaos-full.png","chaos-full","Lamps swing, a painting turns on the wall","The office under twisted tubes","Painting tilts, papers fly, both recoil in fright",0.35)
env(38.8,41.8,A+"chaos.png","vignette","A heavy cabinet moves from its place","The shifted filing cabinet","Darkness closes around the cabinet",s=1.6,fx=900,fy=650)
env(41.8,44.6,A+"office.png","cold","It only happens when a young employee is in the office","The young secretary at her typewriter","The room turns cold around her",s=1.6,fx=330,fy=900)
env(44.6,47.0,A+"office.png","vignette","Only when she is there","The secretary at her desk","Shadows close in",s=1.2,fx=400,fy=1000)
env(47.0,49.9,A+"office-empty.png","vignette","January 1968: she leaves the firm","The empty office at dusk","Darkness gathers in the empty room")
env(49.9,52.6,A+"office-empty.png","dark","And the haunting stops","The empty, still office","The light fades to calm darkness",s=1.3,fx=600,fy=900)
env(52.6,55.4,A+"chaos.png","cold","Critics later found nylon threads","Close on the falling tubes and flying papers","The scene turns cold and doubtful",s=1.8,fx=700,fy=300)
env(55.4,58.2,A+"street.png","cold","But a clear explanation...","The lit office window at night","Darkness closes around the window",s=1.8,fx=610,fy=900)
env(58.2,END,A+"street.png","dark","...does not exist to this day","The night street","The street sinks into darkness",at=0.2)
for e in pm: e["reuse_reason"]="Same story location shown again at a different moment, framing or light; the shot carries its own new picture state"
P={"version":1,"style":"B4","width":720,"height":1280,"fps":30,"shots":shots,"picture_motion":{"author_id":"claude-code-rosenheim-b4","shots":pm},"opening":OPEN["opening"]}
P["voice"]={"path":"narration.wav","lead":0,"tail":round(END-DUR,6),"name":"Professor (Artlist voice-over, German)","id":"artlist:professor-de","user_override":"User chose this soft old-man storyteller voice for the horror series; generated on Artlist"}
Wd=json.load(open('audio/words.json'))['words']
phr=["Ein Büro in Rosenheim.","Und etwas darin","wollte keine Ruhe geben.","Herbst 1967.","Die Kanzlei von Rechtsanwalt",(2,"Sigmund Adam."),"Die Neonröhren an der Decke","gehen immer wieder aus.","Handwerker finden sie","aus ihren Fassungen gedreht.","Die Sicherungen fliegen heraus,","ohne Grund.","Und das Telefon","wählt die Zeitansage.","Bis zu 50 Mal am Tag,","obwohl niemand es bedient.","Die Stadtwerke","installieren Messgeräte,","Physiker kommen,","die Polizei.","Rund 40 Zeugen.","Lampen schwingen,","ein Bild dreht sich an der Wand.","Ein schwerer Schrank","rückt von der Stelle.","Es passiert nur,","wenn eine junge Angestellte","im Büro ist.","Im Januar 1968","verlässt sie die Kanzlei","und der Spuk hört auf.","Kritiker fanden später",(2,"Nylonfäden,"),"doch eine eindeutige Erklärung","gibt es bis heute nicht."]
i=0;caps=[]
for p in phr:
    n,t=(p if isinstance(p,tuple) else (len(p.split()),p)); ws=Wd[i:i+n]; i+=n
    caps.append({"start":round(ws[0]['start'],2),"end":round(ws[-1]['end']+0.3,2),"text":t})
assert i==len(Wd),(i,len(Wd))
for a,b in zip(caps,caps[1:]):
    if a['end']>b['start']-0.04: a['end']=round(b['start']-0.04,2)
caps[-1]['end']=min(caps[-1]['end'],END-0.1)
P["captions"]=caps
P["music"]={"path":"audio/music-duck.wav","gain":0.2}
P["ambience"]=[{"path":"audio/amb-indoor.wav","start":0,"end":5.6,"gain":0.05},
 {"path":"audio/amb-outdoor.wav","start":5.6,"end":8.2,"gain":0.07},
 {"path":"audio/amb-indoor.wav","start":8.2,"end":55.4,"gain":0.05},
 {"path":"audio/amb-outdoor.wav","start":55.4,"end":END-0.001,"gain":0.07}]
P["dialogue"]=[]; P["audio_cuts"]=[]
def fx(t,f,g): return {"kind":"file","path":"audio/"+f,"time":t,"gain":g}
P["sfx"]=[fx(1.1,"sfx-heartbeat.wav",.2),fx(15.1,"sfx-whoosh.wav",.1),fx(31.6,"sfx-heartbeat.wav",.18),fx(36.2,"sfx-paper.wav",.12),fx(40.3,"sfx-boom.wav",.14),fx(50.9,"sfx-heartbeat.wav",.18)]
json.dump(P,open('project.json','w'),ensure_ascii=False,indent=1)
print(len(shots),'shots',len(caps),'caps',END)
