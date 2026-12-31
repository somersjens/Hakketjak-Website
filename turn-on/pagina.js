import {Glow, clamp, soft, ease, mix, drawSwitch, welcome} from './licht.js';
import {movie, startStory, started, change} from './film.js';
import {unfold, sizeDuo} from './duo.js';
import {prepare} from './klokken.js';
import './kader.js';
import './vragen.js';

const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const stage=$('.podium'), face=$('.vlak'), sw=$('.schakel');
const duo=$('.duo'), list=$('#vragen'), picker=$('.status'), expl=$('#uitleg');
const cinema=$('.cinema'), glass=$('.scherm'), demo=$('#demo'), still=$('.stilbeeld');
const steps=[...expl.querySelectorAll('li')], lines=[expl.querySelector('h2'),...steps];
const benefits=all('dl>div'), hero=all('.kop,.actie,.onder');
let halts=[];
const pair=$('.paar'), clocks=$('.klokken'), prompt=$('.probeer'), root=document.documentElement;
// Het laatste deel: voordelen, afsluiting en voettekst samen.
const tail=document.createElement('div'), tailStop=document.createElement('i'), more=$('footer details');
tail.className='einde';tailStop.className='halte';
$('main').after(tail);tail.append(tailStop,$('#voordelen'),$('.slot'),$('footer'));

// Haltes: film, dichte Duo, open Duo, ringen, horloges, einde. De eerste is de
// aanloop. Met een muis of trackpad liggen ze allemaal in het vaste podium
// (.baan) en schuift de klok hieronder ze in beeld. Op een aanraakscherm horen
// alleen de eerste drie bij het podium; daar stopt de browser zelf per veeg.
// Past het einde niet op één scherm, dan krijgt het er een halte bij.
const END=6;
const fine=matchMedia('(hover:hover) and (pointer:fine)');
let LAST=3, room=0, slid=-1, depth=[0,0,0,0,1,2,3]; // slid: hoeveel schermen het podium is doorgeschoven
const hold=k=>places[k]+(k===LAST?room/2:0), end=()=>places[LAST]+room;
const marks=()=>LAST>3?places.map((_,k)=>hold(k)):[...places,pair.offsetTop,clocks.offsetTop,tail.offsetTop,root.scrollHeight-innerHeight];
function lay(){
  const on=fine.matches;
  root.classList.toggle('baan',on);
  if(on)stage.append(pair,clocks,tail);
  else if(pair.parentNode===stage){
    $('.rit').after(pair,clocks);$('main').after(tail);
    for(const el of [face,pair,clocks,tail])el.style.transform='';
    face.inert=false;
  }
  fit();
}
// Hoeveel schermen heeft het einde nodig? Een opengeklapte lijst onderaan
// verandert de indeling niet, maar maakt het einde wel langer.
function fit(){
  const on=root.classList.contains('baan'), tall=stage.clientHeight;
  if(!more.open){
    root.classList.remove('krap','vol');
    if(tail.offsetHeight>tall+2)root.classList.add('krap');
    if(tail.offsetHeight>tall+2)root.classList.replace('krap','vol');
  }
  const over=Math.max(0,tail.offsetHeight-tall), extra=over>2?Math.ceil(over/tall-.02):0;
  root.classList.toggle('lang',extra>1);
  depth=[0,0,0,0,1,2,3,...Array.from({length:extra},(_,i)=>3+over/tall*(i+1)/extra)];
  const count=on?END+extra:3;
  all('.rit>.meer').forEach(el=>el.remove());
  if(on)for(let k=5;k<count;k++){
    const el=document.createElement('i');
    el.className='halte meer';el.style.setProperty('--k',k-1);stage.before(el);
  }
  root.style.setProperty('--stappen',on?count-1:2);
  halts=[...all('.rit>.halte').slice(0,on?count:4),...(on?all('.halte.rest'):[])];
  LAST=count;
}
let rest=-1; // halte waar de pagina het laatst stilstond
let toggle, W, H, land, origin, closed, open, introHeight, places=[0,0,0,0], raf=0;
// Zonder grafische kaart tekent 2D de ringen en is de schakelaar gewone CSS.
const L=new Glow($('.podium > canvas'),256,()=>root.classList.add('zonder-licht'));
function measure(){
  const oldH=H;
  W=face.clientWidth;H=face.clientHeight;land=W>H;
  fit();
  places=halts.map(el=>el.offsetTop);
  room=LAST>3?$('.rit').offsetHeight-stage.offsetHeight-places[LAST]:0;
  // Bij draaien of een ander venster blijft dezelfde halte in beeld.
  if(oldH&&H!==oldH&&rest>=0)scrollTo({top:marks()[Math.min(rest,marks().length-1)],behavior:'instant'});
  L.resize(W,stage.clientHeight,devicePixelRatio);
  slid=-1;
  const r=sw.getBoundingClientRect(), b=face.getBoundingClientRect();
  origin={x:r.left-b.left+r.width/2,y:r.top-b.top+r.height/2,h:r.width*28/48};
  let h=land?Math.min(H*.79,W*.53):Math.min(H*.57,W*1.13);
  closed={w:h*466/678,h,x:W*(land?.28:.5),y:land?H*.48:H*.065+h/2};
  const oh=land?Math.min(H-94,W*.71,.85*H):Math.min(H-164,H*.74,W*1.31);
  open={h:oh,w:oh*669/951,x:W*(land?.31:.5),y:land?(H-64)/2:(H-130)/2};
  if(land){
    // Naast het toestel is altijd plaats voor de tekst. In een bijna vierkant
    // venster schuift het toestel op en wordt het zo nodig iets kleiner.
    const edge=Math.max(20,W*.045), gap=Math.max(24,W*.045);
    const beside=(o,least)=>{
      const room=W-2*edge-gap-least;
      if(o.w>room){o.h*=room/o.w;o.w=room}
      o.x=Math.max(edge+o.w/2,Math.min(o.x,W-edge-least-gap-o.w/2));
      const left=Math.max(W*.54,o.x+o.w/2+gap);
      return {left:left+'px',width:W-edge-left+'px'};
    };
    Object.assign(expl.style,beside(closed,Math.min(W*.36,430)));
    Object.assign(prompt.style,beside(open,Math.min(W*.38,470)));
  }else{
    const left=Math.max(20,closed.x-closed.w/2);
    Object.assign(expl.style,{left:left+'px',width:Math.min(W-left-20,460)+'px'});
    Object.assign(prompt.style,{left:'0',width:'100%'});
    // Past de uitleg niet tussen de keuzelijst en de onderrand? Laat hem dan weg.
    prompt.classList.remove('kort');
    prompt.classList.toggle('kort',prompt.offsetHeight>H*.976-(open.y+oh/2+10+picker.offsetHeight+8));
  }
  h=closed.h;
  sizeDuo(closed,open,W,H);
  drawn=-1;
  // Waar de schakelaar in het eerste beeld van de demo staat (764 x 1024).
  const vh=Math.min(demo.clientHeight,demo.clientWidth*1024/764), px=vh/1024;
  toggle={x:closed.x-closed.w/2+demo.offsetLeft+demo.clientWidth/2+(TOGGLE.x-382)*px,
    y:closed.y-h/2+demo.offsetTop+demo.clientHeight/2+(TOGGLE.y-512)*px,h:TOGGLE.h*px};
  Object.assign(glass.style,{left:closed.x-closed.w/2+'px',top:closed.y-h/2+'px',width:closed.w+'px',height:h+'px'});
  picker.style.width=Math.max(open.w,222)+'px';
  picker.style.left=open.x+'px';
  picker.style.top=open.y+oh/2+10+'px';
  introHeight=expl.offsetHeight;
  wake();
}
// Midden en hoogte van de schakelaar in de opname, in beeldpunten.
const TOGGLE={x:638,y:946.5,h:62};
function show(el,k,interactive=k>.55){
  el.style.opacity=k;
  if(el.inert===interactive)el.inert=!interactive;
}
function phone(q,film){
  const {y,h}=closed;
  // Terug naar de film blijft het toestel heel. Het schuift met zijn uitleg
  // naar beneden uit beeld, zoals de rest van de pagina bij omhoog scrollen.
  const drop=back?(H-(y-h/2)+40)*ease(.10,1.50,1.56-q):0, solid=back?1.56:q;
  duo.style.transform=drop?'translate3d(0,'+drop.toFixed(2)+'px,0)':'';
  show(duo,Number(q>.12),q>1);
  appear(solid,film);
  const {open:flat}=unfold(q,film.reduced);
  if(list.inert!==!flat)list.inert=!flat;
  const read=film.reduced?Number(flat):soft(3.50,4.10,q);
  show(picker,read,flat);
  // De regels komen na elkaar op hun plaats, in een rustige leesstand. Bij de wissel schuift het
  // boven de pagina uit. Op mobiel vervaagt het vóór de schermrand.
  const leaving=soft(1.56,land?2.62:2.42,q);
  const under=H-y-h/2, top=land?(H-introHeight)/2:H-under+Math.min(H*.056,(under-introHeight)*.5);
  const travel=land?top+introHeight+H*.04:H*.075;
  const shift=-travel*leaving;
  lines.forEach((el,i)=>{
    const k=film.reduced?1:soft(.80+i*.09,1.18+i*.095,solid);
    el.style.opacity=k;
    el.style.translate='0 '+(H*.035*(1-k)).toFixed(2)+'px';
  });
  expl.style.transform='translate3d(0,'+(top+drop+(film.reduced?0:shift))+'px,0)';
  // De stap die je in de demo ziet, licht op. Na afloop zijn ze weer gelijk.
  const step=!film.busy||(q<1.2&&!back)?-1:film.time<2.3?0:film.time<10.2?1:film.time<18.4?2:3;
  if(step!==current){
    current=step;
    expl.classList.toggle('loopt',step>=0);
    steps.forEach((el,i)=>el.classList.toggle('nu',i===step));
  }
  show(expl,Number(solid>.8&&q>.12)*(1-soft(land?.19:.03,land?.9:.41,leaving)));
  prompt.style.translate=film.reduced?'none':'0 '+H*.07*(1-read)+'px';
  show(prompt,read);
}
function light(q,t,film){
  L.begin();
  if(back){
    // De schakelaar staat al klaar onder het toestel dat wegschuift.
    const a=1-soft(.10,.55,q);
    if(a>0)drawSwitch(L,{...origin,s:film.value,ring:a,glow:a,body:a,knob:a});
    return;
  }
  // De schakelaar houdt zijn vorm. Hij wordt kleiner, gaat uit en landt op de
  // schakelaar in het eerste beeld van de demo. Staat de demo al verder, dan
  // dooft hij onderweg.
  const go=ease(.04,1.04,q), there=film.time<1?1:1-soft(.3,.75,q);
  const fade=film.reduced?1-soft(.10,.36,q):there*(1-soft(1.24,1.3,q));
  if(fade>0)drawSwitch(L,{x:mix(origin.x,toggle.x,go),y:mix(origin.y,toggle.y,go),h:origin.h*(toggle.h/origin.h)**go,
    s:film.value*(1-soft(.52,.98,q)),ring:fade,glow:fade,body:fade,knob:fade});
  if(!q&&fade===1)L.check('schakelaar',origin.y);
}
// Het toestel heeft meteen zijn eigen vorm. Het licht tekent de rand vanaf
// het midden bovenaan langs beide kanten omlaag en sluit hem onder de
// schakelaar, die dan al binnen is. Het glas komt er vlak achteraan.
let drawn=-1, current=-1, back=false;
function appear(q,film){
  const k=film.reduced?Number(q>1):Math.min(1,q/1.56);
  if(k===drawn)return;
  drawn=k;
  const line=film.reduced?k:ease(.08,1.10,q), {w,h}=closed;
  const middle=w/2/(2*w+2*h);
  duo.style.setProperty('--lengte',line<1?line+' '+(1-line):'none');
  duo.style.setProperty('--begin',line/2-middle);
  duo.style.setProperty('--rand',film.reduced?k:soft(.14,.34,q));
  const seen=film.reduced?k:soft(change,1.22,q);
  duo.style.setProperty('--beeld',seen);
  demo.style.visibility=seen?'':'hidden';
  // Pas onder het dekkende scherm, anders dimt het de schakelaar even.
  duo.style.setProperty('--glas',Number(seen===1));
  duo.style.setProperty('--knoppen',film.reduced?k:soft(1.20,1.52,q));
  glass.style.opacity=film.reduced?0:soft(.26,.94,q)*(1-soft(1.24,1.3,q));
}
// Na de Duo loopt het licht van het welkomstscherm: twee ringen draaien samen
// tot een hart en weer terug, in 5,6 seconden. Ze draaien al als het deel
// in beeld schuift en beginnen dan bij de twee ringen. Hetzelfde canvas
// verhuist mee, want bij de open Duo is het leeg.
let since=0;
function rings(dt,film){
  since+=dt;
  const fine=clamp(Math.min(W,H)/570,1,2), {heart,...pose}=welcome(film.reduced?2.8:2.8+since);
  const at=[{x:land?W*.755:W*.5,y:land?H*.5:H*.31,s:land?Math.min(W*.19,H*.36):Math.min(W*.4,H*.25)}];
  L.begin();
  L.threads({a:{form:'welkom',at},...pose,scale:fine});
  L.composite({scale:fine,heart:soft(.15,.85,heart)});
  if(since>.1)L.check('ringen',at[0].y);
}
// Eén gebaar is één halte. De browser zet de pagina vast (scroll-snap in de
// CSS), maar een trackpad kan met zijn uitloop over meer haltes heen schieten.
// Daarom telt hier het gebaar en niet de afstand. Binnen het podium zie je de
// scrollstand niet, dus die gaat stil naar de gekozen halte. Een halte is pas
// klaar als hij in beeld staat. Tot dan telt een volgende veeg dezelfde kant op
// niet mee: zo slaat niemand een deel over. Terug kan altijd meteen. Er wordt
// geen gebaar tegengehouden.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const stops=[0,0,1.56,4.12,5.42,6.72,8.02,9.32,10.62,11.92,13.22,14.52,15.82];
let heading=0,last=-1,clock=0,position=0,scene=0,speed=0,pace=2.5;
let way=1,turnedAt=0,seenY=0,stillSince=0,touching=false;
let from=0,lo=1,hi=1,goal=0,limited=false,chosenAt=-1e9,going=0;
let stamp=-1e9,wheelAt=-1e9,begunAt=0,sum=0,against=0,peak=0,low=0,rises=0,sign=0,inside=false,spent=false,part=0,span=0;
// De kant waar het beeld nog heen beweegt. Nul als de halte in beeld staat.
const moving=()=>{
  const left=stops[scene]-position;
  return Math.abs(left)>.2?Math.sign(left):performance.now()-chosenAt<700?going:0;
};
function begin(){
  const way=moving();
  from=scrollY>end()+3?LAST+1:scene;
  lo=Math.min(LAST,Math.max(1,way<0?from:from-1));
  hi=Math.min(LAST,way>0?from:from+1);
  goal=0;limited=true;
}
const free=()=>{goal=0;limited=false};
function choose(dir){
  // Voorbij het podium stopt de browser zelf.
  if(goal||scrollY>end()+3)return;
  if(from>=LAST&&dir>0)return LAST>3?undefined:free();
  goal=clamp(from+dir,1,LAST);going=dir;chosenAt=performance.now();wake();
}
// Een vinger die traag schuift, laat de browser terugveren. De richting telt.
let finger=null;
for(const type of ['touchstart','touchend','touchcancel'])addEventListener(type,e=>{
  const t=e.changedTouches[0];
  if(type==='touchstart'){
    finger=e.touches.length===1&&!e.target.closest?.('input,select')?{x:t.clientX,y:t.clientY,el:e.target,way:moving(),up:inList(e.target,-1),down:inList(e.target,1)}:null;
    if(e.touches.length===1)begin();
  }else if(type==='touchend'&&finger&&started()&&!((window.visualViewport?.scale||1)>1.05)){
    const dy=finger.y-t.clientY, dir=Math.sign(dy);
    if(Math.abs(dy)>=40&&Math.abs(dy)>Math.abs(finger.x-t.clientX)&&dir!==finger.way&&!(dir>0?finger.down:finger.up))choose(dir);
    finger=null;
  }
  touching=e.touches.length>0;stillSince=performance.now();
},{passive:true});
// Een lange vraag scrolt in het toestel zelf. Dat is geen paginagebaar.
const inList=(el,dir)=>{
  const box=el.closest?.('.vraag');
  return !!box&&(dir>0?box.scrollTop+box.clientHeight<box.scrollHeight-1:box.scrollTop>1);
};
addEventListener('wheel',e=>{
  if(e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return;
  const dir=Math.sign(e.deltaY), d=Math.abs(e.deltaY)*(e.deltaMode?30:1);
  // De tijd van de hand, niet van een haperende pagina.
  const gap=e.timeStamp-stamp;
  stamp=e.timeStamp;wheelAt=performance.now();
  against=dir===sign?0:against+d;
  // Een uitloop wordt alleen zwakker. Twee sterkere signalen na elkaar zijn
  // een nieuwe veeg, net als een pauze of een andere richting. Het gaat om de
  // snelheid: na een hapering komt alles in één keer binnen.
  part+=d;span+=gap;
  let rate=-1;
  if(span>=24){rate=part/span*16;part=span=0;rises=low<peak*.5&&rate>low*2.2+6?rises+1:0}
  if(gap>160||against>=12||(rises>1&&e.timeStamp-begunAt>300)){
    sign=dir;begunAt=e.timeStamp;sum=against=rises=part=span=0;peak=low=rate=d;
    inside=inList(e.target,dir);
    spent=moving()===dir;
    if(!spent)begin();
  }else if(dir!==sign)return;
  if(rate>=peak)peak=low=rate;else if(rate>=0)low=Math.min(low,rate);
  sum+=d;
  if(sum>=30&&!inside&&!spent)choose(sign);
},{passive:true});
addEventListener('keydown',e=>{
  if(e.target.closest?.('input,select,textarea')||e.metaKey||e.altKey||e.ctrlKey)return;
  const space=e.key===' '&&!e.target.closest?.('button,a,summary');
  const dir=e.key==='ArrowDown'||e.key==='PageDown'||(space&&!e.shiftKey)?1:e.key==='ArrowUp'||e.key==='PageUp'||(space&&e.shiftKey)?-1:0;
  if(!dir)return free();
  if((e.repeat&&goal)||moving()===dir)return;
  begin();choose(dir);
});
function arrive(y,now){
  const quiet=now-wheelAt>160&&now-stillSince>170;
  if(!goal){
    if(!quiet||y>end()+3)return;
    // Geen gekozen halte: de dichtstbijzijnde, hooguit één verder.
    let near=1;
    while(near<LAST&&y>=(places[near]+places[near+1])/2)near++;
    goal=limited?clamp(near,lo,hi):near;
    scene=goal;
  }
  const to=hold(goal), off=Math.abs(y-to);
  if(off<=3){
    if(quiet&&now-wheelAt>400)free();
  // Een lange uitloop komt nooit bij de rand van het podium.
  }else if(quiet||(off>H*.5&&(y>end()-H*.6||(goal>1&&y<H*.6))))scrollTo({top:to,behavior:'instant'});
}
function followScroll(now){
  // Tijdens het draaien schuift de browser zelf. Dat is geen veeg.
  if(last>=0&&face.clientHeight!==H){speed=0;stillSince=now;return position}
  const y=Math.max(0,scrollY), nudge=Math.min(H*.09,56);
  if(y!==seenY){seenY=y;stillSince=now}
  if(y>2)startStory();
  if(started()&&!scene)scene=1;
  // Een paar pixels terugveren is nog geen andere richting.
  if((y-turnedAt)*way>0)turnedAt=y;
  else if((turnedAt-y)*way>8){way=-way;turnedAt=y}
  if(goal)scene=started()?goal:scene;
  else if(y>end()+3)scene=LAST;
  else{
    const low=limited?lo:1, high=limited?hi:LAST;
    if(way>0)while(scene&&scene<high&&y>=places[scene]+nudge)scene++;
    else while(scene>low&&y<=places[scene]-nudge)scene--;
  }
  if(now-stillSince>90)rest=y>end()+3?marks().findIndex((m,i)=>i>LAST&&Math.abs(y-m)<3):scene;
  if(!touching&&started()){
    if(now-stillSince>170&&now-wheelAt>160&&!root.classList.contains('begonnen')){
      // De aanloop is alleen voor de eerste veeg. Haal hem stil weg, zodat een
      // volgende veeg altijd iets laat zien. Het podium staat vast in beeld.
      const past=y>end()+3?y-places[1]:-1;
      // Safari onthoudt haltes op volgnummer en springt anders één halte door.
      root.style.scrollSnapType='none';
      root.classList.add('begonnen');
      places=halts.map(el=>el.offsetTop);
      const back=past<0?hold(scene):past;
      if(y)scrollTo({top:back,behavior:'instant'});
      seenY=turnedAt=back;
      setTimeout(()=>root.style.scrollSnapType='',120);
    }else arrive(y,now);
  }
  const target=stops[scene], delta=target-position;
  // Een veeg over meer delen wordt één snellere beweging, geen rij overgangen.
  if(scene!==heading){
    heading=scene;
    // Tussen de film en de gesloten Duo is er meer te zien: neem daar de tijd.
    const calm=Math.max(target,position)<=stops[2], slide=Math.min(target,position)>=stops[3]-.2;
    pace=Math.max(calm?1.2:slide?1.7:2.5,Math.abs(delta)/(calm?1.3:1.05));
  }
  // Bij een directe link, buiten het podium of met Verminder beweging is er
  // geen reden om tussenliggende scènes af te spelen.
  if(last<0||reduced.matches||y>=end()+stage.clientHeight||!delta){
    speed=0;
    return target;
  }
  // Behoud snelheid bij omkeren en rem voor de ruststand. Een haperende
  // frameklok slaat nooit een hele scène over.
  const dt=clamp((now-last)/1000,0,.05);
  const accel=Math.max(24,6*pace);
  const desired=Math.sign(delta)*Math.min(pace,Math.sqrt(2*accel*Math.abs(delta)));
  speed+=clamp(desired-speed,-accel*dt,accel*dt);
  const step=speed*dt;
  if(step*delta>0&&(delta-step)*delta<=0){
    speed=0;
    return target;
  }
  return clamp(position+step,0,stops[LAST]);
}
let lit=-1, settled=false;
function frame(now){
  raf=0;
  position=followScroll(now);
  const q=position;
  if(back?q<.02||(q>=1.56&&scene!==1):scene===1&&q>=1.5&&q<1.8&&!reduced.matches){
    back=!back;
    if(back)freeze();
    still.hidden=!back||!still.width;
    demo.style.opacity=still.hidden?'':0;
  }
  const film=movie(q,now,back);
  if(q===stops[2]||q===stops[3])prepare();
  const dt=last<0?0:Math.min(.05,(now-last)/1000);
  if(!film.paused&&!film.reduced)clock+=dt;
  last=now;
  const away=scrollY-end(), tall=stage.clientHeight;
  let top, stageOn=away<tall, pairOn;
  if(LAST>3){
    let s=0;
    for(let k=3;k<LAST;k++)s+=ease(stops[k],stops[k+1],q)*(depth[k+1]-depth[k]);
    top=(1-s)*tall;
    if(s!==slid){
      slid=s;
      [face,pair,clocks,tail].forEach((el,i)=>el.style.transform=s===i?'none':'translate3d(0,'+((i-s)*tall).toFixed(2)+'px,0)');
      face.inert=s>.5;
    }
    stageOn&&=s<1;pairOn=s>0&&s<2;
  }else{
    top=pair.offsetTop-scrollY;
    pairOn=away>2&&q>1.8&&top>-tall;
  }
  // Na een sprong is het podium al uit beeld. Teken het dan nog één keer, anders
  // blijft de film achter de latere delen staan.
  if(stageOn||!settled){
    settled=!stageOn;
    hero.forEach(el=>show(el,1-soft(.02,.32,q)));
    show(sw,1-soft(.10,.40,q),q<.2);
    // De film blijft staan tot het toestel ervoor staat en wijkt dan in het donker.
    show(cinema,back?1-soft(.35,1.42,q):1-soft(.16,change,q),false);
    cinema.style.transform=film.reduced||!q?'':'scale('+(1+.06*soft(0,1.2,q))+')';
    phone(q,film);
  }
  // Zolang de ringen of horloges in beeld zijn, hoort het licht bij de ringen.
  const home=pairOn||(LAST>3&&top<tall)?pair:stage;
  if(L.canvas.parentNode!==home)home.insertBefore(L.canvas,home===pair?pair.firstChild:face);
  if(pairOn)rings(dt,film);
  else{since=0;if(stageOn)light(q,clock,film)}
  // De lijnen gaan na elkaar aan terwijl het laatste deel in beeld schuift.
  const seen=LAST>3?slid-2:1-tail.getBoundingClientRect().top/tall;
  if(seen!==lit&&(seen>0||lit>0)){
    lit=seen;
    benefits.forEach((el,i)=>{
      el.style.setProperty('--aan',soft(.4+.05*i,.72+.05*i,seen));
      // Op de laatste halte blijft bovenaan geen half voordeel staan.
      el.style.opacity=seen>1?soft(0,.03,el.offsetTop/tall-seen+1):'';
    });
  }
  const unrest=goal||q!==stops[scene]||(away<=3&&Math.abs(scrollY-hold(scene))>3);
  if(!document.hidden&&(stageOn||pairOn||unrest||(LAST===3&&top>-tall))&&!film.reduced)wake();
}
// Een stilstaand beeld van de demo. Zo spelen er nooit twee video's tegelijk.
function freeze(){
  still.width=0;
  if(demo.readyState<2)return;
  still.width=demo.videoWidth;still.height=demo.videoHeight;
  still.getContext('2d').drawImage(demo,0,0);
}
function wake(){if(!raf)raf=requestAnimationFrame(frame)}
new ResizeObserver(measure).observe(face);
let settle=0;
addEventListener('scroll',()=>{wake();clearTimeout(settle);settle=setTimeout(wake,200)},{passive:true});
// Met Verminder beweging loopt er geen beeldklok. Wek hem na het laatste signaal.
addEventListener('wheel',()=>{clearTimeout(settle);settle=setTimeout(wake,240)},{passive:true});
document.addEventListener('visibilitychange',wake);
$('.pijl').onclick=()=>{startStory();begin();from=1;choose(1)};
// Direct naar een halte, zonder de delen ertussen af te spelen.
function jump(k){
  free();startStory();position=stops[k];scene=heading=goal=k;speed=0;
  // Haal de aanloop in dezelfde stap weg, zodat de pagina maar één keer springt.
  if(!root.classList.contains('begonnen')){
    root.classList.add('begonnen');
    places=halts.map(el=>el.offsetTop);
  }
  scrollTo({top:hold(k),behavior:'instant'});
  cancelAnimationFrame(raf);frame(performance.now());
}
$('.skip').onclick=e=>{
  e.preventDefault();jump(3);
  $('.status select').focus({preventScroll:true});
};
all('.skip')[1].onclick=e=>{
  if(LAST===3)return;
  e.preventDefault();jump(END);
  tail.querySelector('.download').focus({preventScroll:true});
};
// Met de tabtoets kom je ook in het laatste deel. Breng dat dan in beeld.
tail.addEventListener('focusin',e=>{
  if(LAST===3)return;
  const r=e.target.getBoundingClientRect(), b=tail.getBoundingClientRect();
  if(scene>=END&&r.top>=0&&r.bottom<=H)return;
  jump(r.bottom-b.top<=H?END:LAST);
});
more.addEventListener('toggle',()=>{
  if(LAST===3)return;
  const old=LAST;
  measure();
  // De lijst komt helemaal in beeld. Dicht: terug naar het gewone einde.
  if(LAST>old&&scene>=END){goal=LAST;going=1;chosenAt=performance.now();scrollTo({top:hold(LAST),behavior:'instant'})}
  else if(scene>=END)jump(Math.min(scene,LAST));
  wake();
});
document.addEventListener('click',wake);
reduced.addEventListener('change',wake);
fine.addEventListener('change',()=>{lay();H=0;measure()});
// Na herladen of terugkomen sta je bij hetzelfde deel. De browser zelf zou de
// aanloop meetellen en één deel te vroeg uitkomen.
history.scrollRestoration='manual';
function kept(){
  const type=performance.getEntriesByType('navigation')[0]?.type;
  try{return type==='reload'||type==='back_forward'?+sessionStorage.getItem('halte')||0:0}catch{return 0}
}
addEventListener('pagehide',()=>{
  let k=scene;
  if(LAST===3&&scrollY>end()+3)marks().forEach((m,i,all)=>{if(i>LAST&&Math.abs(m-scrollY)<=Math.abs(all[k]-scrollY))k=i});
  try{sessionStorage.setItem('halte',started()?k:0)}catch{}
});
const first=kept()||(location.hash==='#voordelen'?END:location.hash==='#vragen'?3:0);
if(first>1)root.classList.add('begonnen');
lay();measure();
if(first>1){
  const k=Math.min(first,marks().length-1);
  jump(Math.min(k,LAST));
  if(k>LAST){free();scrollTo({top:marks()[k],behavior:'instant'})}
}

