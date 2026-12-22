
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { criarTema } from './cenas.js';
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
const palette={
 nina:['#efbd9d','#287b64','#38544e','#c4552e','#e5dfcf'],
 juliana:['#cd956d','#b96d74','#3e536e','#49352e','#ede3d5'],
 diego:['#b97d59','#557b92','#283d50','#50392e','#e8decc'],
 carteiro:['#bf8b65','#375575','#263d50','#42342c','#bf935b'],
 menina:['#e9b88c','#df9d47','#699189','#593e32','#f3e2bd'],
 pai:['#ce9e76','#648172','#725d4c','#4e4039','#dfd1b8'],
 adulta:['#e9b88c','#df9d47','#699189','#593e32','#f3e2bd']
};
const MATS=new Map();
function mat(c){if(!MATS.has(c))MATS.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.8,metalness:0}));return MATS.get(c)}
function part(g,geo,c,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat(c));m.position.set(x,y,z);g.add(m);return m}
function blob(g,c,w,h,d,x,y,z){return part(g,new THREE.SphereGeometry(1,16,12).scale(w,h,d),c,x,y,z)}
function rounded(g,c,w,h,d,x,y,z,r=.08){return part(g,new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2,h/2,d/2)),c,x,y,z)}
function joint(g,x,y,z){const p=new THREE.Group();p.position.set(x,y,z);g.add(p);return p}
function limb(g,c,r,l){return part(g,new THREE.CapsuleGeometry(r,l-2*r,4,10),c,0,-l/2,0)}
function character(name){
 const [skin,shirt,pants,hair,shoe]=palette[name]||palette.carteiro;
 const raiz=new THREE.Group(),corpo=joint(raiz,0,0,0);corpo.scale.setScalar(.8);
 const torso=joint(corpo,0,1.0,0),peito=joint(torso,0,0,0);
 rounded(peito,shirt,.61,.66,.36,0,.31,0,.15);
 rounded(peito,pants,.47,.2,.32,0,-.02,0,.08);
 const neck=joint(peito,0,.65,0);part(neck,new THREE.CylinderGeometry(.09,.10,.15,12),skin,0,.04,0);
 const cabeca=joint(neck,0,.36,0);
 blob(cabeca,skin,.32,.36,.286,0,0,0);
 for(const x of [-.31,.31])blob(cabeca,skin,.06,.085,.065,x,-.03,0);
 blob(cabeca,hair,.318,.19,.282,0,.235,-.018);
 for(const x of [-.2,-.065,.07,.2])blob(cabeca,hair,.11,.115,.10,x,.26,.105);
 if(['nina','juliana','menina','adulta'].includes(name)){
   blob(cabeca,hair,.36,.36,.20,0,-.12,-.15);
   for(const x of [-.25,.25])blob(cabeca,hair,.095,.27,.12,x,-.13,-.07);
 }
 const eyes=[],brows=[];
 for(const sign of [-1,1]){
   const x=sign*.115;const g=joint(cabeca,x,.03,.245);
   blob(g,'#fff9ef',.075,.083,.043,0,0,0);
   const pupil=blob(g,'#332e2d',.036,.045,.018,0,0,.039);
   blob(g,'#ffffff',.01,.012,.008,-.009,.014,.052);
   eyes.push({g,pupil});
   brows.push(rounded(cabeca,hair,.13,.026,.032,x,.16,.252,.013));
 }
 blob(cabeca,skin,.053,.046,.047,0,-.052,.28);
 const mouth=blob(cabeca,'#65383a',.073,.035,.022,0,-.16,.255);mouth.scale.y=.4;
 const teeth=rounded(cabeca,'#fff1e6',.075,.022,.02,0,-.145,.272,.008);teeth.visible=false;
 const bracos={};
 for(const [side,sgn] of [['E',1],['D',-1]]){
   const ombro=joint(peito,sgn*.34,.49,0);
   blob(ombro,shirt,.11,.11,.105,0,0,0);const upper=joint(ombro,0,0,0);
   limb(upper,shirt,.078,.32);
   const elbow=joint(upper,0,-.32,0);limb(elbow,shirt,.071,.29);
   const punho=joint(elbow,0,-.29,0);
   blob(punho,skin,.071,.095,.054,0,-.062,0);
   blob(punho,skin,.035,.058,.041,sgn*.057,-.04,.012);
   bracos[side]={sgn,ombro,upper,elbow,punho};
 }
 const legs=[];
 for(const sgn of [-1,1]){
   const hip=joint(corpo,sgn*.13,.91,0);limb(hip,pants,.108,.43);
   const knee=joint(hip,0,-.43,0);limb(knee,pants,.091,.39);
   const ankle=joint(knee,0,-.39,0);rounded(ankle,shoe,.20,.13,.31,0,-.025,.06,.055);
   legs.push({hip,knee,ankle,sgn});
 }
 return {raiz,corpo,peito,cabeca,bracos,legs,eyes,brows,mouth,teeth};
}
function pose(P,t,o){
 P.raiz.position.set(o.pos?.[0]||0,o.y||0,o.pos?.[1]||0);P.raiz.rotation.y=o.rumo||0;
 const walk=clamp(o.andar||0),phase=o.fase||t*6,beat=Math.sin(t*2.4);
 P.corpo.position.y=.008*beat-.025*walk*Math.abs(Math.sin(phase));
 P.peito.rotation.set(.06*(o.inclinar||0)+.035*walk,0,.018*Math.sin(t*1.5));
 for(const l of P.legs){const a=Math.sin(phase+l.sgn*Math.PI/2);l.hip.rotation.x=.46*a*walk;l.knee.rotation.x=.50*Math.max(0,-a)*walk;l.ankle.rotation.x=-.2*a*walk;}
 P.raiz.updateMatrixWorld(true);
 const direction=o.olhar?P.raiz.worldToLocal(o.olhar.clone()):new THREE.Vector3(0,1.5,4);
 const yaw=clamp(Math.atan2(direction.x,direction.z),-.65,.65);
 const pitch=clamp(-Math.atan2(direction.y-1.6,Math.max(.2,Math.hypot(direction.x,direction.z))),-.27,.30);
 P.cabeca.rotation.set(pitch+.018*beat,yaw*.75,.025*Math.sin(t));
 let blink=t%3.7;for(const e of P.eyes){e.g.scale.y=blink<.16?Math.max(.12,Math.cos(Math.PI*blink/.16)**2):1;e.pupil.position.x=.017*yaw;}
 const speech=clamp(o.boca||0),smile=o.humor?.sorriso||0;
 const shapes={A:[.71,.16],B:[1.05,.27],C:[1.00,.62],D:[.82,1.00],E:[.64,.68],F:[.42,.74],G:[.86,.30],H:[.74,.57],X:[.90,.17]};
 const sh=shapes[o.viseme];
 P.mouth.scale.set(sh&&speech>.025?sh[0]:1+smile*.25,sh&&speech>.025?sh[1]:.22+speech*.9,.95);P.teeth.visible=speech>.36&&['B','C','D','G',undefined].includes(o.viseme);
 P.brows.forEach((b,i)=>{b.rotation.z=(i?1:-1)*(.12-(o.humor?.angulo||0)*.3);b.position.y=.16+(o.humor?.ergue||0)*.018;});
 for(const [side,a] of Object.entries(P.bracos)){
   const g=o.gestos?.[side],w=smooth(g?.peso||0),sgn=a.sgn;
   // Forward-only shoulder/elbow motion, limited at each joint. Hands stay
   // outside the torso and cannot rotate behind the neck.
   a.upper.rotation.set(-.08+sgn*Math.sin(phase)*.28*walk*(1-w)-w*.53,0,sgn*(.14+.28*w));
   a.elbow.rotation.set(-.08-w*.77-.05*Math.sin(t*3)*w,0,sgn*.06*w);
   a.punho.rotation.set(-.07*w,0,sgn*.08*w);
 }
}
const gl=document.querySelector('#gl'),out=document.querySelector('#out'),ctx=out.getContext('2d');
let renderer,theme,E,previous=false;
window.STORY={
 prepare(timing,cast,scale){
   renderer=new THREE.WebGLRenderer({canvas:gl,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
   renderer.setPixelRatio(1);renderer.setSize(Math.round(1080*scale),Math.round(1920*scale),false);
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
   const scene=new THREE.Scene();scene.background=new THREE.Color('#b8d0d6');
   const camera=new THREE.PerspectiveCamera(44,1080/1920,.05,80);
   const ambient=new THREE.HemisphereLight('#fff2db','#82786b',2.1);scene.add(ambient);
   const key=new THREE.DirectionalLight('#fff1da',2.3);key.position.set(-3,5,5);scene.add(key);
   const fill=new THREE.DirectionalLight('#b7dbff',1.0);fill.position.set(4,2,-3);scene.add(fill);
   const elenco={};for(const n of cast){elenco[n]=character(n);scene.add(elenco[n].raiz);}
   E={mundo:{scene,camera,renderer},tempos:timing,elenco,
      ceuHora(h,nublado=0){const warm=h<8||h>16;scene.background.set(warm?'#d8c4aa':'#aac9d8').lerp(new THREE.Color('#a5adb6'),nublado);key.intensity=2.3-.8*nublado;},
      posarP(n,t,o){const cue=timing.visemes?.find(c=>t>=c.start&&t<c.end);pose(elenco[n],t,{...o,viseme:cue?.value});}};
   theme=criarTema(E);previous=false;return true;
 },
 frame(t,refresh=true,quality=.86){
   if(refresh||!previous){theme.atualizar(t);renderer.render(E.mundo.scene,E.mundo.camera);previous=true;}
   ctx.clearRect(0,0,1080,1920);ctx.drawImage(gl,0,0,1080,1920);theme.desenhar(ctx,t);
   return out.toDataURL('image/jpeg',quality).split(',')[1];
 },
 stats(){return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,characters:Object.entries(E.elenco).filter(([n,p])=>p.raiz.visible).map(([n])=>n)}}
};
window.STORY_READY=true;
