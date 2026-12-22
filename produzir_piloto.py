"""Narrative studio: independent 3D scenes, CPU WebGL, Kokoro, FFmpeg."""
from pathlib import Path
import shutil
import argparse, base64, concurrent.futures, http.server, json, math, os, subprocess, threading, wave, time
import numpy as np
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
OUT=ROOT/'output'; OUT.mkdir(exist_ok=True)
FPS=15
SR=44100
EP=json.loads((ROOT/'episodio.json').read_text(encoding='utf-8'))
NINA=EP['id']=='ep001-p1'
CAST=['nina','juliana','diego'] if NINA else ['carteiro','menina','pai','adulta']
OUTFILE='NINA_PILOTO_3D_MOTOR_NOVO.mp4' if NINA else 'CARTEIRO_DO_FUTURO_GIRASSOIS.mp4'

def run(*args):
    subprocess.run([str(x) for x in args],check=True)

def prepare():
    from kokoro_onnx import Kokoro
    cache=Path.home()/'.cache/story-kokoro';cache.mkdir(parents=True,exist_ok=True)
    for name in ['kokoro-v1.0.onnx','voices-v1.0.bin']:
        path=cache/name
        if not path.exists() or path.stat().st_size<1000000:
            temp=path.with_suffix('.tmp')
            run('curl','-fLsS','--retry','3','-o',temp,'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'+name)
            temp.replace(path)
    model=Kokoro(str(cache/'kokoro-v1.0.onnx'),str(cache/'voices-v1.0.bin'))
    beats=[EP['batidas'][i] for i in [0,3,6,8,9]] if NINA else EP['batidas']
    segs=[]; audio=[]; cursor=0
    for b in beats:
        tx=b['fala']; samples,sr=model.create(tx,voice='pf_dora' if NINA else 'pm_alex',speed=.94 if NINA else 1.0,lang='pt-br')
        samples=np.asarray(samples,dtype=np.float32)
        n=round(len(samples)*SR/sr)
        samples=np.interp(np.linspace(0,len(samples),n,endpoint=False),np.arange(len(samples)),samples).astype(np.float32)
        audio.extend([samples,np.zeros(int(.35*SR),dtype=np.float32)])
        stop=cursor+len(samples)/SR
        segs.append({'text':tx,'start':cursor,'speech_end':stop,'end':stop+.35});cursor=stop+.35
        print('voice:',round(cursor,2),tx,flush=True)
    audio=np.concatenate(audio)
    raw=OUT/'voice_raw.wav'
    with wave.open(str(raw),'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(SR)
        f.writeframes((np.clip(audio/(max(.01,np.max(np.abs(audio))))*.95,-1,1)*32767).astype('<i2').tobytes())
    rate=1 if NINA else cursor/88.9
    if not .5<rate<2: raise ValueError(f'Unreasonable duration {cursor}')
    duration=math.ceil(cursor*FPS)/FPS if NINA else 90
    run('ffmpeg','-v','error','-y','-i',raw,'-af',f'atempo={rate},apad,atrim=duration={duration}','-ar',str(SR),'-ac','1',OUT/'voice.wav')
    with wave.open(str(OUT/'voice.wav')) as f:
        data=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768
    n=round(duration*FPS)
    amp=[float(np.sqrt(np.mean(x*x))) if len(x) else 0 for x in (data[round(i*SR/FPS):round((i+1)*SR/FPS)] for i in range(n))]
    ref=max(.01,float(np.percentile([x for x in amp if x>.001],90)))
    boca=np.clip(np.convolve(amp,[.2,.6,.2],mode='same')/ref,0,1).round(3).tolist()
    # Rhubarb's phonetic recognizer works without an English transcript.
    # Keep amplitude fallback if download or recognition fails.
    visemes=[]
    rhubarb=shutil.which('rhubarb') or os.environ.get('RHUBARB_BIN')
    if rhubarb and Path(rhubarb).is_file():
        try:
            run(rhubarb,'-r','phonetic','-f','json','-o',OUT/'mouth.json',OUT/'voice.wav')
            cues=json.loads((OUT/'mouth.json').read_text())['mouthCues']
            visemes=[{'start':x['start'],'end':x['end'],'value':x['value']} for x in cues]
        except (OSError,ValueError,subprocess.CalledProcessError,KeyError) as exc:
            print('Rhubarb unavailable; using audio envelope:',exc,flush=True)
    cenas=[]
    for j,s in enumerate(segs):
        start=s['start']/rate; end=s['end']/rate if j<len(segs)-1 else duration
        speech=s['speech_end']/rate
        words=s['text'].split();weights=[len(w)+2 for w in words];total=sum(weights);t=start; ws=[]
        for w,p in zip(words,weights):
            t1=t+(speech-start)*p/total;ws.append({'w':w,'t0':t,'t1':t1});t=t1
        cenas.append({'t0':start,'t1':end,'falas':[{'quem':CAST[0],'t0':start,'t1':speech,'palavras':ws}]})
    (OUT/'timing.json').write_text(json.dumps({'duracao':duration,'fps':FPS,'boca':boca,'visemes':visemes,'cenas':cenas},ensure_ascii=False))
    print('DURATION',duration,'tempo ratio',rate,flush=True)

class Silent(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def server():
    from functools import partial
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Silent,directory=str(ROOT)))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    return s
def browser(pw,port,timing,scale):
    from shutil import which
    # Chromium software graphics only; no GPU service.
    exe=which('google-chrome') or which('chromium')
    b=pw.chromium.launch(executable_path=exe,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-vsync'])
    p=b.new_page(viewport={'width':540,'height':960})
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{port}/index.html')
    p.wait_for_function('window.STORY_READY===true',timeout=60000)
    p.evaluate('([t,c,s])=>STORY.prepare(t,c,s)',[timing,CAST,scale])
    return b,p,errors
def frame(p,t):
    return base64.b64decode(p.evaluate('t=>STORY.frame(t)',t))
def check_sample(path,stats,expect_people):
    im=Image.open(path).convert('RGB');a=np.array(im.crop((50,350,1030,1330)).resize((128,128)),dtype=float)
    chroma=float(np.mean((a.max(2)-a.min(2))>18));contrast=float(np.std(a.mean(2)))
    print('QA',path.name,stats,'chroma',round(chroma,3),'contrast',round(contrast,1),flush=True)
    assert stats['calls']>4 and stats['triangles']>100, 'No 3D meshes'
    assert chroma>.06 and contrast>8, 'Blank/obscured scene'
    if expect_people: assert stats['characters'], 'No visible story characters'
def preview():
    from playwright.sync_api import sync_playwright
    timing=json.loads((OUT/'timing.json').read_text());s=server()
    qdir=OUT/'quadros';qdir.mkdir(exist_ok=True)
    try:
        with sync_playwright() as pw:
            b,p,errors=browser(pw,s.server_port,timing,.66)
            for i,c in enumerate(timing['cenas']):
                sample=qdir/f'scene-{i+1:02d}.jpg';t=(c['t0']+c['t1'])/2
                sample.write_bytes(frame(p,t))
                stats=p.evaluate('STORY.stats()')
                check_sample(sample,stats,not (NINA and i==3 or not NINA and i==2))
                assert not errors,errors
            b.close()
    finally:s.shutdown()
    pics=sorted(qdir.glob('scene-*.jpg'));cols=3;rows=math.ceil(len(pics)/cols)
    sheet=Image.new('RGB',(cols*270,rows*505),'#20272b')
    for i,p in enumerate(pics):
        im=Image.open(p);im.thumbnail((270,480));x=i%cols*270;y=i//cols*505;sheet.paste(im,(x,y));ImageDraw.Draw(sheet).text((x+10,y+483),f'Cena {i+1}',fill='white')
    sheet.save(OUT/'CENAS_PILOTO.jpg',quality=92)
def render_part(part,lo,hi,port,timing,scale):
    from playwright.sync_api import sync_playwright
    dest=OUT/f'part-{part}.mp4'
    with sync_playwright() as pw:
        b,p,errors=browser(pw,port,timing,scale)
        ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-an','-vf','scale=1080:1920:flags=lanczos,format=yuv420p','-c:v','libx264','-threads','2','-preset','veryfast','-crf','22','-color_range','tv','-movflags','+faststart',str(dest)],stdin=subprocess.PIPE)
        try:
            for i in range(lo,hi):
                ff.stdin.write(frame(p,i/FPS))
                if (i-lo)%90==0: print('part',part,'frame',i-lo,'/',hi-lo,flush=True)
            ff.stdin.close();assert ff.wait()==0
            assert not errors,errors
        except BaseException:
            ff.kill();ff.wait();raise
        finally:b.close()
    return dest
def render():
    started=time.monotonic()
    timing=json.loads((OUT/'timing.json').read_text());total=round(timing['duracao']*FPS);s=server()
    workers=2;cuts=[round(total*i/workers) for i in range(workers+1)]
    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
            futures=[pool.submit(render_part,i,cuts[i],cuts[i+1],s.server_port,timing,.55) for i in range(workers)]
            parts=[f.result() for f in futures]
    finally:s.shutdown()
    manifest=OUT/'parts.txt';manifest.write_text(''.join(f"file '{p.resolve()}'\n" for p in parts))
    run('ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',manifest,'-i',OUT/'voice.wav','-map','0:v:0','-map','1:a:0','-vf','fps=30,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','20','-af','highpass=f=70,acompressor=threshold=0.125:ratio=2.2:attack=15:release=100,loudnorm=I=-16:TP=-1.5:LRA=11','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',OUT/OUTFILE)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(OUT/OUTFILE)]))
    v=next(x for x in probe['streams'] if x['codec_type']=='video');a=next(x for x in probe['streams'] if x['codec_type']=='audio')
    assert (v['width'],v['height'])==(1080,1920) and abs(float(probe['format']['duration'])-timing['duracao'])<.2
    # Inspect actual encoded frames, not just browser preview.
    for i,c in enumerate(timing['cenas']):
        raw=OUT/f'encoded-{i:02d}.jpg';run('ffmpeg','-v','error','-y','-ss',str((c['t0']+c['t1'])/2),'-i',OUT/OUTFILE,'-frames:v','1',raw)
        x=np.array(Image.open(raw).convert('RGB').crop((70,350,1010,1330)).resize((128,128)),dtype=float)
        assert np.std(x.mean(2))>8 and np.mean(x.max(2)-x.min(2)>18)>.06,'Blank image in encoded MP4'
    (OUT/'RELATORIO.json').write_text(json.dumps({'engine':'narrative-studio-v1','duration':timing['duracao'],'resolution':[1080,1920],'render_fps':FPS,'delivery_fps':30,'hardware':'standard GitHub Actions CPU','render_seconds':round(time.monotonic()-started,1),'visual_qa':'passed','lip_sync':'rhubarb_phonetic' if timing.get('visemes') else 'amplitude_fallback','published':False},indent=2))
    print('READY',OUTFILE,flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('phase',choices=['prepare','preview','render']);a=p.parse_args()
    {'prepare':prepare,'preview':preview,'render':render}[a.phase]()
