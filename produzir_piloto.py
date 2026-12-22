"""Isolated Nina pilot. No publishing, credentials, or production mutations."""
from pathlib import Path
import json, subprocess, sys, shutil, wave, math, os
import numpy as np
import yaml

ROOT=Path(__file__).resolve().parent
SC=ROOT/'sc'
OUT=ROOT/'output'
OUT.mkdir(exist_ok=True)
ENGINE=SC/'meteorologia-3d-engine'
def run(*cmd):
    subprocess.run([str(x) for x in cmd],check=True)

ep=json.loads((ROOT/'episodio.json').read_text())
beats=[ep['batidas'][i] for i in [0,3,6,8,9]]
(OUT/'roteiro.txt').write_text('\n'.join(b['fala'] for b in beats),encoding='utf-8')
run(sys.executable,SC/'src/previsao/render/characters/kokoro.py',OUT/'roteiro.txt',
    '--voz','pf_dora','--speed','.94','--gap','.4','--out',OUT/'narracao.wav','--seg-json',OUT/'segs.json')
segs=json.loads((OUT/'segs.json').read_text())
with wave.open(str(OUT/'narracao.wav')) as w:
    sr=w.getframerate();audio=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32768
fps=24
duration=len(audio)/sr
assert 10<duration<90,duration
amp=[]
for frame in range(math.ceil(duration*fps)):
    a=audio[int(frame*sr/fps):int((frame+1)*sr/fps)]
    amp.append(float(np.sqrt(np.mean(a*a))) if len(a) else 0)
ref=np.percentile([x for x in amp if x>.001],90)
mouth=np.clip(np.convolve(amp,[.25,.5,.25],mode='same')/ref,0,1).round(3).tolist()
scenes=[]
for s in segs:
    words=s['texto'].split();weights=[len(w)+2 for w in words];total=sum(weights);cursor=s['ini'];ws=[]
    for word,weight in zip(words,weights):
        end=cursor+(s['fim']-s['ini']-.4)*weight/total
        ws.append({'w':word,'t0':cursor,'t1':end});cursor=end
    scenes.append({'t0':s['ini'],'t1':s['fim'],'falas':[{'quem':'nina','t0':s['ini'],'t1':s['fim'],'palavras':ws}]})
timing={'duracao':duration,'fps':fps,'boca':mouth,'cenas':scenes}
(OUT/'tempos.json').write_text(json.dumps(timing,ensure_ascii=False))
rot={'personagens':['nina','juliana','diego'],'handle':'ninamecontou','uf':'',
     'titulo_capa':['O PERSONAL','DAS SEIS'],'selo_capa':'NINA ME CONTOU • PILOTO 3D'}
(OUT/'roteiro.yaml').write_text(yaml.safe_dump(rot,allow_unicode=True))
target=ENGINE/'temas/nina';target.mkdir(exist_ok=True)
shutil.copy(ROOT/'cenas.js',target/'cenas.js')

rig=ENGINE/'engine/bira.js';s=rig.read_text()
s=s.replace('export const ELENCO = {',"export const ELENCO = {\n  nina: {pele:'#f4d5bd',camisa:'#146b5c',calca:'#294e45',tenis:'#f2e5d1',cabelo:'#c4502a',logo:'#e8b23a',nariz:'#c78f70'},\n  juliana: {pele:'#dba680',camisa:'#b97666',calca:'#354e65',tenis:'#eee4d5',cabelo:'#49352e',logo:'#fff',nariz:'#b77f61'},\n  diego: {pele:'#b77f59',camisa:'#546984',calca:'#293b4a',tenis:'#eee4d5',cabelo:'#342c2a',logo:'#fff',nariz:'#986747'},")
s=s.replace("if (nome === 'bia')", "if (['bia','nina','juliana'].includes(nome))")
s=s.replace("cx.fillText(uf, 64, 70)", "cx.fillText('', 64, 70)")
rig.write_text(s)
page=ENGINE/'engine/pagina.js';s=page.read_text()
s=s.replace('const cidade = criarCidade(mundo.scene, { cenario: roteiro.cenario });','const cidade = {};')
# The weather engine initializes cloud meshes at the world origin, directly
# in front of the narrative camera, until its weather update is called.
s=s.replace('const nuvens = criarNuvens(mundo.scene);', 'const nuvens = criarNuvens(mundo.scene); nuvens.grupo.visible = false;')
s=s.replace('const chuva = criarChuva(mundo.scene);', 'const chuva = criarChuva(mundo.scene); chuva.mesh.visible = false; chuva.resp.visible = false;')
s=s.replace('mundo.renderer.compile(mundo.scene, mundo.camera);', 'mundo.renderer.compile(mundo.scene, mundo.camera); mundo.renderer.shadowMap.enabled = false;')
assert 'nuvens.grupo.visible = false' in s and 'chuva.mesh.visible = false' in s
page.write_text(s)
args=[sys.executable,ENGINE/'tools/renderizar.py','--tema','nina','--tempos',OUT/'tempos.json',
      '--roteiro',OUT/'roteiro.yaml','--handle','ninamecontou','--escala','.67','--fps',str(fps)]
sample_times=','.join(str(round((s['t0']+s['t1'])/2,2)) for s in scenes)
run(*args,'--amostras',sample_times,'--pasta',OUT/'quadros')
# Fail early on occluded, gray, empty or otherwise blank sample frames.
from PIL import Image
samples=sorted((OUT/'quadros').glob('q_*.jpg'))
assert len(samples)==len(scenes), 'Missing preview frames'
for sample in samples:
    im=Image.open(sample).convert('RGB')
    im=im.crop((80,400,1000,1300)).resize((160,160))
    pixels=np.array(im,dtype=np.float32)
    chroma=(pixels.max(axis=2)-pixels.min(axis=2))
    colorful=float(np.mean(chroma>20))
    contrast=float(np.std(pixels.mean(axis=2)))
    print(f'[visual QA] {sample.name}: color={colorful:.3f}, contrast={contrast:.1f}',flush=True)
    assert colorful>.045 and contrast>9, f'Scene blank or obscured: {sample.name}'
run(*args,'--saida',OUT/'video_mudo.mp4','--workers','2','--passo','2')
run('ffmpeg','-y','-v','error','-i',OUT/'video_mudo.mp4','-i',OUT/'narracao.wav',
    '-af','loudnorm=I=-16:TP=-1.5:LRA=11','-c:v','copy','-c:a','aac','-b:a','192k',
    '-shortest','-movflags','+faststart',OUT/'NINA_PILOTO_3D.mp4')
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(OUT/'NINA_PILOTO_3D.mp4')]))
video=next(x for x in probe['streams'] if x['codec_type']=='video')
sound=next(x for x in probe['streams'] if x['codec_type']=='audio')
assert (video['width'],video['height'])==(1080,1920)
assert abs(float(video['duration'])-float(sound['duration']))<.2
qa=json.loads((OUT/'video_mudo_qa.json').read_text())
(OUT/'RELATORIO.json').write_text(json.dumps({'source_episode':ep['id'],'selected_beats':[0,3,6,8,9],
    'voice':'pf_dora','voice_speed':.94,'duration':duration,'resolution':[1080,1920],'fps':fps,
    'production_modified':False,'published':False,'render_qa':qa},indent=2))
from PIL import Image,ImageOps,ImageDraw
files=sorted((OUT/'quadros').glob('q_*.jpg'))
sheet=Image.new('RGB',(5*270,520),'#132c29')
for i,p in enumerate(files):
    im=Image.open(p);im.thumbnail((270,480));sheet.paste(im,(i*270,0))
    ImageDraw.Draw(sheet).text((i*270+10,490),f'Cena {i+1}',fill='white')
sheet.save(OUT/'CENAS_PILOTO.jpg')
(OUT/'LEGENDA.txt').write_text('Ele saía às cinco e meia, mas a academia só abria às sete. Onde Diego estava?\n\nTrecho de O Personal das Seis, do Nina Me Contou. História de ficção. Piloto de animação 3D para avaliação visual.',encoding='utf-8')
print('PILOTO CONCLUÍDO',duration,qa,flush=True)
