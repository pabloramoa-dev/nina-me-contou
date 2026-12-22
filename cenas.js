import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { smooth, clamp } from '../../engine/nucleo.js';

// Narrative staging built on SC's character rig and deterministic renderer.
export function criarTema(E) {
  const {mundo:M,tempos:T,elenco:P}=E, scenes=T.cenas;
  const groups=[];
  const material=c=>new THREE.MeshStandardMaterial({color:c,roughness:.75});
  const mats={};
  function box(g,w,h,d,x,y,z,c,r=.03){
    const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,r),mats[c]||(mats[c]=material(c)));
    m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
  }
  function label(g,text,w,h,x,y,z,bg='#163c37',fg='#fff4dc'){
    const c=document.createElement('canvas');c.width=1024;c.height=256;
    const a=c.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,c.width,c.height);
    a.fillStyle=fg;a.font='bold 105px sans-serif';a.textAlign='center';a.textBaseline='middle';
    a.fillText(text,512,128,970);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)}));
    m.position.set(x,y,z);g.add(m);return m;
  }
  function plant(g,x,z){
    box(g,.32,.4,.32,x,.2,z,'#b76c4f');
    for(let i=0;i<7;i++){
      const a=i*2.399,geo=new THREE.SphereGeometry(.17,10,7);geo.scale(.55,2,.55);
      const m=new THREE.Mesh(geo,material(i%2?'#497453':'#7b9c65'));
      m.position.set(x+Math.sin(a)*.14,.65+Math.cos(a)*.1,z+Math.cos(a)*.14);m.rotation.z=Math.sin(a)*.5;g.add(m);
    }
  }
  function stage(color){
    const g=new THREE.Group();M.scene.add(g);groups.push(g);
    box(g,12,.12,10,0,-.10,-1,'#c9ac89');
    box(g,12,5,.15,0,2.35,-2.1,color);
    return g;
  }
  const varanda=stage('#dfb38d');
  box(varanda,6,.1,.12,0,.9,-1.1,'#775342');
  for(let x=-3;x<=3;x+=.4)box(varanda,.05,.85,.07,x,.45,-1.1,'#775342');
  box(varanda,3.2,2.1,.05,0,2.4,-2,'#b6d0c2');
  label(varanda,'NINA ME CONTOU',2.7,.36,0,2.8,-1.95);
  plant(varanda,-1.5,-.5);plant(varanda,1.5,-.5);
  box(varanda,.9,.08,.6,1,.7,.1,'#79513f');
  for(const x of [.65,1.35])box(varanda,.06,.65,.06,x,.33,.1,'#79513f');
  const home=stage('#d7c6ad');
  box(home,1.25,2.5,.16,1,1.2,-1.9,'#54746a');
  box(home,.09,.09,.1,1.42,1.1,-1.78,'#d9b568');
  label(home,'05:30',1.15,.44,-1,2.1,-1.96,'#243743','#f8d58e');
  box(home,1.2,.7,.65,-1,.35,-.9,'#ad6f58');plant(home,-1.8,-1.2);
  const living=stage('#d8bca6');
  box(living,2.4,.5,.8,0,.25,-1.2,'#6b8a7a');
  box(living,2.4,.6,.2,0,.7,-1.55,'#6b8a7a');
  box(living,1.35,.08,.7,.1,.57,.8,'#865b44');
  for(const x of [-.45,.65])box(living,.06,.52,.06,x,.26,.8,'#865b44');
  plant(living,1.7,-1.4);
  const phone=box(living,.22,.035,.4,.1,.64,.8,'#17212a');
  box(living,.18,.008,.34,.1,.665,.8,'#83dcc3');
  const gym=stage('#263f49');
  box(gym,2.4,2.8,.12,0,1.4,-1.7,'#172b34');
  for(let x=-1.1;x<=1.1;x+=.18)box(gym,.025,2.5,.05,x,1.25,-1.56,'#92a3a6');
  label(gym,'ACADEMIA',3.0,.48,0,3.05,-1.5,'#d4ac63','#172b34');
  label(gym,'ABRE ÀS 7H',1.55,.45,0,1.9,-1.48,'#efe5cc','#233b40');
  box(gym,1.3,.1,.8,0,.05,-.7,'#a4a49c');
  plant(gym,-1.8,-1.4);plant(gym,1.8,-1.4);

  // Preserve Nina's authored red hair, green blouse, freckles and gold earrings.
  for(const name of ['nina','juliana']){
    const p=P[name],hc=name==='nina'?'#c4502a':'#49352e';
    for(const s of [-1,1])for(let j=0;j<5;j++){
      const m=new THREE.Mesh(new THREE.SphereGeometry(.11,12,8),material(hc));
      m.position.set(s*(.30+.025*Math.sin(j*1.8)),.1-j*.115,-.035);p.cabeca.add(m);
    }
    if(name==='nina'){
      for(const s of [-1,1]){
        const e=new THREE.Mesh(new THREE.TorusGeometry(.055,.008,6,20),material('#e8b23a'));
        e.position.set(s*.34,-.1,.045);p.cabeca.add(e);
        for(let j=0;j<4;j++){
          const f=new THREE.Mesh(new THREE.SphereGeometry(.006,6,4),material('#b9784c'));
          f.position.set(s*(.15+j*.024),-.077+(j%2)*.017,.278-j*.008);p.cabeca.add(f);
        }
      }
    }
  }
  const bag=box(new THREE.Group(),.38,.3,.22,0,0,0,'#294753');
  P.diego.bracos.D.punho.add(bag);bag.position.set(0,-.22,0);
  const shots=[
    {p:[.25,1.55,3.5],a:[0,1.25,0],fov:42},
    {p:[2.6,1.8,5.1],a:[.15,1.05,-.3],fov:43},
    {p:[1.1,2.05,3.4],a:[0,1.05,.35],fov:43},
    {p:[.8,1.7,4.8],a:[0,1.5,-1],fov:46},
    {p:[-.25,1.6,3.2],a:[0,1.3,0],fov:40}
  ];
  function index(t){let i=0;while(i<scenes.length-1&&t>=scenes[i+1].t0)i++;return i;}
  function atualizar(t){
    const i=index(t),s=scenes[i],k=clamp((t-s.t0)/(s.t1-s.t0));
    groups.forEach((g,j)=>g.visible=j===[0,1,2,3,0][i]);
    Object.values(P).forEach(p=>p.raiz.visible=false);
    const q=shots[i];M.camera.position.set(...q.p);M.camera.position.z-=.23*smooth(k);
    M.camera.fov=q.fov;M.camera.updateProjectionMatrix();M.camera.lookAt(...q.a);
    E.ceuHora(i===1?6:16,.1,0);
    const name=i===1?'diego':i===2?'juliana':i===3?null:'nina';
    if(name){
      const p=P[name];p.raiz.visible=true;
      let pos=[0,0],rumo=0,walk=0;
      if(i===1){pos=[-.7+1.4*smooth(k),-.2-1.1*smooth(k)];rumo=2.5;walk=.65;}
      if(i===2)pos=[-.2,-.25];
      const speaking=name==='nina';
      const mouth=speaking?(T.boca[Math.floor(t*T.fps)]||0):0;
      E.posarP(name,t,{pos,rumo,andar:walk,fase:t*6,olhar:speaking?M.camera.position:new THREE.Vector3(.1,.7,.8),
        gestos:speaking?{E:{tipo:'explica',peso:.55*Math.sin(k*Math.PI)}}:{},
        boca:mouth,chiado:0,humor:{ergue:i===4?.65:.2,angulo:i===4?-.3:0,sorriso:i===0?.25:0},y:0});
    }
    phone.rotation.y=i===2?Math.sin(t*45)*.025*Math.exp(-Math.max(0,t-s.t0-.3)*3):0;
    return i;
  }
  function text(ctx,txt,y,size=48,color='#fff6e7'){
    ctx.font=`700 ${size}px Poppins, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineJoin='round';ctx.strokeStyle='rgba(16,33,34,.93)';ctx.lineWidth=9;ctx.strokeText(txt,540,y);
    ctx.fillStyle=color;ctx.fillText(txt,540,y);
  }
  function desenhar(ctx,t){
    const i=index(t),s=scenes[i];
    const gradient=ctx.createLinearGradient(0,0,0,1920);
    gradient.addColorStop(0,'rgba(17,31,31,.75)');gradient.addColorStop(.28,'transparent');
    gradient.addColorStop(.67,'transparent');gradient.addColorStop(1,'rgba(17,31,31,.9)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,1920);
    text(ctx,'NINA ME CONTOU',155,35,'#f2d498');
    text(ctx,'O PERSONAL DAS SEIS',240,51);
    text(ctx,['Uma pista mudou tudo','Todo dia, às 5h30…','O celular ficou em casa','Mas a academia só abre às 7h','Onde ele estava?'][i],330,36,'#f2d498');
    if(i===2&&t>s.t0+2){
      ctx.fillStyle='rgba(245,239,224,.96)';ctx.beginPath();ctx.roundRect(150,1040,780,150,28);ctx.fill();
      ctx.fillStyle='#21443a';ctx.textAlign='center';ctx.font='bold 36px sans-serif';
      ctx.fillText('NOTIFICAÇÃO DA ACADEMIA',540,1092);
      ctx.font='bold 46px sans-serif';ctx.fillText('Check-in às 07:42',540,1152);
    }
    const words=s.falas[0].palavras;
    let wi=words.findIndex(w=>t>=w.t0&&t<w.t1);if(wi<0)wi=Math.max(0,words.findLastIndex(w=>t>=w.t0));
    const start=Math.floor(wi/5)*5,chunk=words.slice(start,start+5);
    let line='',lines=[];ctx.font='700 51px Poppins, sans-serif';
    for(const w of chunk){if(ctx.measureText(line+' '+w.w).width>850&&line){lines.push(line);line=w.w;}else line+=(line?' ':'')+w.w;}
    if(line)lines.push(line);lines.forEach((l,j)=>text(ctx,l,1420+j*68,51));
    text(ctx,'FICÇÃO • PILOTO 3D • TRECHO DO EPISÓDIO 1',1760,25,'#e5d2b6');
    ctx.fillStyle='#dbad68';ctx.fillRect(100,1830,880*clamp(t/T.duracao),4);
    const fade=clamp((t-(T.duracao-.6))/.6);if(fade>0){ctx.fillStyle=`rgba(15,30,29,${fade})`;ctx.fillRect(0,0,1080,1920);}
  }
  return {atualizar,desenhar,sons:[],trilhos:{},fim:T.duracao};
}
