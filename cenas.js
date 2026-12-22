
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { smooth, clamp } from '../../engine/nucleo.js';

export function criarTema(E) {
  const {mundo:M,tempos:T,elenco:P}=E, scenes=T.cenas;
  const mats={};
  const mat=c=>mats[c]||(mats[c]=new THREE.MeshStandardMaterial({color:c,roughness:.84}));
  function mesh(g,geo,x,y,z,c){let m=new THREE.Mesh(geo,mat(c));m.position.set(x,y,z);g.add(m);m.receiveShadow=true;return m}
  function box(g,w,h,d,x,y,z,c,r=.03){return mesh(g,new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2,h/2,d/2)),x,y,z,c)}
  function sphere(g,w,h,d,x,y,z,c){return mesh(g,new THREE.SphereGeometry(1,10,8).scale(w,h,d),x,y,z,c)}
  function plane(g,w,h,x,y,z,paint){const c=document.createElement('canvas');c.width=640;c.height=400;paint(c.getContext('2d'));const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)}));m.position.set(x,y,z);g.add(m);return m;}
  function group(){let g=new THREE.Group();M.scene.add(g);return g}
  const outside=group(), inside=group(), close=group();
  box(outside,16,.12,14,0,-.07,-1,'#7e9270');
  box(outside,3.7,.08,9,-1.3,.01,1,'#c8bca6');
  box(outside,4.2,3.2,2.1,0,1.6,-2.7,'#c8ac86');
  const roof=mesh(outside,new THREE.CylinderGeometry(0,3.1,1.45,4),0,3.8,-2.7,'#825648');roof.rotation.y=Math.PI/4;roof.scale.z=.65;
  box(outside,1.15,2.15,.15,0,1.075,-1.59,'#54786f');
  box(outside,.08,.08,.06,.38,1.05,-1.48,'#e4bd69');
  for(const x of [-1.3,1.3]){
    box(outside,.85,.9,.12,x,1.85,-1.57,'#765948');
    box(outside,.7,.72,.05,x,1.85,-1.49,'#a4c2c1');
    box(outside,.05,.74,.07,x,1.85,-1.44,'#765948');
    box(outside,.73,.05,.07,x,1.85,-1.44,'#765948');
  }
  const shutters=[];for(const x of [-1.85,.85])shutters.push(box(outside,.33,.94,.1,x,1.85,-1.5,'#827460'));
  const soil=box(outside,3.3,.10,2.3,.15,.03,.83,'#795a47');
  for(let i=0;i<9;i++){let x=-4+i;box(outside,.08,.8,.08,x,.4,-.8,'#a68b6c');}
  box(outside,8,.07,.08,0,.55,-.8,'#a68b6c');
  for(const x of [-3.1,3.5]){box(outside,.22,1.8,.22,x,.9,-2,'#82674f');sphere(outside,.92,1.0,.85,x,2.2,-2,'#6b8b64')}
  box(inside,12,.12,12,0,-.07,0,'#c6a98b');
  box(inside,12,5,.15,0,2.5,-2.1,'#e5cda5');
  box(inside,1.45,2.6,.16,-1.6,1.3,-1.98,'#54786f');
  box(inside,2.2,.52,.9,1,.26,-1.2,'#916f5c');
  box(inside,2.2,.6,.18,1,.68,-1.55,'#916f5c');
  const suitcase=box(inside,.72,.48,.42,.28,.24,.45,'#7e5039',.065);
  box(inside,.3,.09,.08,.28,.52,.45,'#3b3b39');
  box(inside,.024,.44,.43,.04,.24,.45,'#e3b47a');box(inside,.024,.44,.43,.52,.24,.45,'#e3b47a');
  box(close,12,.1,12,0,-.06,0,'#8d9a7a');
  box(close,12,5,.12,0,2.5,-2,'#bfb299');
  const card=plane(close,1.7,1.1,0,1.36,0,c=>{
    c.fillStyle='#f5e6b6';c.fillRect(0,0,640,400);
    c.fillStyle='#82a46d';c.fillRect(0,290,640,110);
    for(let x=28;x<640;x+=57){c.fillStyle='#52754b';c.fillRect(x,205,5,135);for(let a=0;a<8;a++){c.fillStyle='#e5a933';c.beginPath();c.ellipse(x+Math.cos(a*Math.PI/4)*21,204+Math.sin(a*Math.PI/4)*21,13,9,a*Math.PI/4,0,7);c.fill()}c.fillStyle='#704629';c.beginPath();c.arc(x,204,11,0,7);c.fill();}
    for(const [x,y,clr] of [[255,104,'#d58d3b'],[368,86,'#567d6d']]){c.fillStyle=clr;c.beginPath();c.roundRect(x-31,y+30,62,125,16);c.fill();c.fillStyle='#d9a27c';c.beginPath();c.arc(x,y,31,0,7);c.fill();c.fillStyle='#55382b';c.beginPath();c.arc(x,y-12,31,Math.PI,2*Math.PI);c.fill();}
    c.fillStyle='#563f34';c.font='bold 26px sans-serif';c.textAlign='center';c.fillText('PLANTE HOJE. NÃO DESISTA DELE.',320,375);
  });
  function envelope(parent,w,h,x,y,z){
    const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);
    box(g,w,h,.035,0,0,0,'#e9bd55',.015);
    plane(g,w*.94,h*.9,0,0,.021,c=>{c.fillStyle='#efca68';c.fillRect(0,0,640,400);c.strokeStyle='#a87835';c.lineWidth=6;c.beginPath();c.moveTo(0,0);c.lineTo(320,208);c.lineTo(640,0);c.stroke();c.fillStyle='#634934';c.font='bold 39px sans-serif';c.textAlign='center';c.fillText('ENTREGAR ANTES',320,282);c.fillText('DA CHUVA',320,335);});return g;
  }
  const letter=envelope(P.carteiro.bracos.E.punho,.36,.23,0,-.12,.055);
  letter.rotation.x=-.3;
  const girlLetter=envelope(P.menina.bracos.E.punho,.36,.23,0,-.12,.055);girlLetter.rotation.x=-.3;
  const adultLetter=envelope(P.adulta.bracos.E.punho,.36,.23,0,-.12,.055);
  box(P.carteiro.peito,.43,.41,.22,-.34,.11,.17,'#a87948',.055);
  const strap=box(P.carteiro.peito,.055,.67,.035,-.13,.32,.228,'#b88c57');strap.rotation.z=-.55;
  const hat=mesh(P.carteiro.cabeca,new THREE.CylinderGeometry(.29,.34,.18,16),0,.37,-.01,'#334b65');
  box(P.carteiro.cabeca,.49,.045,.31,0,.29,.23,'#334b65',.03);
  box(P.carteiro.cabeca,.10,.055,.04,0,.36,.345,'#ecc374');
  P.menina.raiz.scale.setScalar(.66);
  const flowers=[];for(let i=0;i<13;i++){
    const g=new THREE.Group();outside.add(g);
    const x=-1.28+(i%5)*.68,z=.12+Math.floor(i/5)*.65;
    g.position.set(x,.07,z);const h=.7+(i%4)*.16;
    mesh(g,new THREE.CylinderGeometry(.026,.037,h,7),0,h/2,0,'#587448');
    for(const side of [-1,1]){let leaf=sphere(g,.16,.045,.065,.12*side,h*.4,0,'#698848');leaf.rotation.z=side*.55;}
    const head=new THREE.Group();g.add(head);head.position.y=h;head.rotation.x=-.2;head.rotation.y=(i%3-1)*.2;
    for(let k=0;k<8;k++){const a=k*Math.PI/4;let p=sphere(head,.14,.061,.028,.16*Math.cos(a),.16*Math.sin(a),0,'#eeb63e');p.rotation.z=a;}
    sphere(head,.12,.12,.045,0,0,.025,'#704929');flowers.push(g);
  }
  const seeds=[];for(let i=0;i<11;i++){const p=sphere(outside,.029,.014,.043,-.8+i*.16,.093,.79,'#d7a15b');seeds.push(p)}
  const rain=group(), positions=new Float32Array(120*6),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));const rainLines=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:'#b8d7e3',transparent:true,opacity:.57}));rain.add(rainLines);rainLines.frustumCulled=false;
  const shots=[
    {p:[.2,1.55,3.5],a:[0,1.25,0],f:42},
    {p:[.4,1.75,5.6],a:[0,1.28,-.7],f:48},
    {p:[.03,1.55,3.2],a:[0,1.35,0],f:40},
    {p:[.25,1.8,3.8],a:[0,1.12,0],f:44},
    {p:[.2,1.8,4.4],a:[0,.9,.4],f:45},
    {p:[.5,2.2,4.1],a:[0,.85,.35],f:49},
    {p:[.4,1.95,4.4],a:[0,1.05,.3],f:47},
    {p:[.7,1.8,4.5],a:[0,1.03,.3],f:48},
    {p:[-.25,1.6,3.4],a:[0,1.2,0],f:43}
  ];
  function index(t){let i=0;while(i<scenes.length-1&&t>=scenes[i+1].t0)i++;return i}
  function atualizar(t){
    const i=index(t),s=scenes[i],k=clamp((t-s.t0)/(s.t1-s.t0)),q=shots[i];
    outside.visible=[0,1,4,5,6,7,8].includes(i);inside.visible=i===3;close.visible=i===2;
    M.camera.position.set(...q.p);M.camera.position.z-=.26*smooth(k);M.camera.fov=q.f;M.camera.updateProjectionMatrix();M.camera.lookAt(...q.a);
    E.ceuHora(i<6?10:16,i<6?.45:.05,0);
    Object.values(P).forEach(p=>p.raiz.visible=false);
    function pose(n,x,z,turn,smile=.25,speak=false,walk=0,gest='explica',weight=.0){
      P[n].raiz.visible=true;
      E.posarP(n,t,{pos:[x,z],rumo:turn,andar:walk,fase:t*7,olhar:speak?M.camera.position:new THREE.Vector3(-x*.45,1.15,z+1),
        gestos:{E:{tipo:gest,peso:weight}},boca:speak?(T.boca[Math.floor(t*T.fps)]||0):0,
        humor:{sorriso:smile,ergue:smile<.12?.45:.2,angulo:smile<.12?-.3:0},inclinar:i===5?.75:0,y:0});
    }
    letter.visible=i===0||i===8;girlLetter.visible=i===1||i===4;adultLetter.visible=i===7;
    if(i===0)pose('carteiro',0,.1,0,.12,true,0,'explica',.55);
    if(i===1){pose('carteiro',-.82+.2*k,.15,.55,.18,false,.15);pose('menina',.42,-.88,-.42,.25,false,0,'explica',.55)}
    if(i===2){card.rotation.y=Math.sin(k*2.5)*.12;card.position.z=.15+.1*k}
    if(i===3)pose('pai',-.25,.05,0,.05,false,0,'explica',.25);
    if(i===4){pose('menina',-.42,.1,.45,.22,false,0,'explica',.7);pose('pai',.64,-.33,-.45,.07,false,0,'explica',.3)}
    if(i===5){pose('menina',-.53,.03,.3,.55,false,0,'explica',.55);pose('pai',.6,-.1,-.3,.4,false,0,'explica',.65)}
    if(i===6){pose('menina',-.5,-.18,.23,.6);pose('pai',.54,-.25,-.23,.65)}
    if(i===7){pose('adulta',-.55,-.24,.22,.7,false,0,'explica',.3);pose('pai',.55,-.25,-.22,.75)}
    if(i===8)pose('carteiro',0,.35,0,.4,true,0,'explica',.62);
    for(let j=0;j<flowers.length;j++){let f=flowers[j];f.visible=i>=6;let growth=i===6?Math.max(.03,smooth(k-j*.024)):1;f.scale.setScalar(growth);f.rotation.z=Math.sin(t*2+j)*.035;}
    for(let j=0;j<seeds.length;j++)seeds[j].visible=i===5&&k>j*.055;
    rain.visible=i===5&&k>.4;
    if(rain.visible){for(let j=0;j<120;j++){let x=Math.sin(j*93.4)*3,y=3.7-((t*3.5+j*.57)%3.7),z=Math.cos(j*12.4)*2;positions.set([x,y,z,x-.06,y-.2,z],j*6)}geo.attributes.position.needsUpdate=true;}
    return i;
  }
  function text(ctx,txt,y,size=48,color='#fff6e7'){ctx.font='700 '+size+'px Poppins, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.strokeStyle='rgba(22,34,37,.96)';ctx.lineWidth=9;ctx.strokeText(txt,540,y);ctx.fillStyle=color;ctx.fillText(txt,540,y);}
  function desenhar(ctx,t){
    const i=index(t),s=scenes[i],words=s.falas[0].palavras;
    const gradient=ctx.createLinearGradient(0,0,0,1920);gradient.addColorStop(0,'rgba(19,30,39,.67)');gradient.addColorStop(.25,'transparent');gradient.addColorStop(.67,'transparent');gradient.addColorStop(1,'rgba(19,30,39,.86)');ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,1920);
    if(t<6){text(ctx,'CARTEIRO DO FUTURO',150,38,'#f7d684');text(ctx,'A CARTA DOS GIRASSÓIS',230,53);}
    if(i===7&&t-s.t0<2.5)text(ctx,'ANOS DEPOIS',240,54,'#f7d684');
    let wi=words.findIndex(w=>t>=w.t0&&t<w.t1);if(wi<0)wi=Math.max(0,words.findLastIndex(w=>t>=w.t0));
    let chunk=words.slice(Math.floor(wi/5)*5,Math.floor(wi/5)*5+5);
    let line='',lines=[];ctx.font='700 52px Poppins, sans-serif';
    for(const w of chunk){let next=line+(line?' ':'')+w.w;if(ctx.measureText(next).width>860&&line){lines.push(line);line=w.w}else line=next;}if(line)lines.push(line);
    lines.forEach((l,j)=>text(ctx,l,1450+j*64,52));
    if(t>88.5)text(ctx,'E SE UMA CARTA MUDASSE O SEU FUTURO?',1760,27,'#f7d684');
  }
  return {atualizar,desenhar,sons:[],trilhos:{},fim:T.duracao};
}
