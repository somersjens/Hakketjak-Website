// Offline matchen op twee horloges. Alles volgt uit één tijd: ze schuiven van
// opzij binnen, Alex stuurt een verzoek en Sam accepteert het. Dan gaat het
// zoals bij een offline match op de telefoon: de helixen glijden bovenuit hun
// horloge, kruisen elkaar en dalen in het andere, waar hun draden vanuit de
// inkeping het hart tekenen. Van tik tot score duurt het vijf seconden.
// Het begint opnieuw zodra je er weer naartoe scrolt.
import {Glow, clamp, soft, welcome, arch, notch, HALO} from './licht.js';

const $=s=>document.querySelector(s);
const section=$('.klokken'), face=$('.klokvlak'), svg=$('.horloges'), plates=[...document.querySelectorAll('.plaat')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const ASK=1.5, REQUEST=1.9, ACCEPT=3.4, SWAP=3.95, HEART=5.8, SCORE=6.5, DONE=7.4, RAMP=.3;
let L=null, W=0, H=0, land=false, box, t=0, last=0, raf=0, seen=false, begun=false, clock=0;

/* ---------------------------------------------------------- het horloge */

// Recht van voren, in kastbreedtes.
const TALL=1.2;
function outline(w,h,r){
  const out=[];
  for(const [sx,sy,from] of [[1,-1,-90],[1,1,0],[-1,1,90],[-1,-1,180]])for(let i=0;i<=12;i++){
    const a=(from+i*7.5)*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    out.push([sx*(w-r)+Math.sign(c)*Math.abs(c)**.8*r, sy*(h-r)+Math.sign(s)*Math.abs(s)**.8*r]);
  }
  return out;
}
const stops=(id,extra,list)=>`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${extra}>${list.map(([o,c,a=1])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
function build(w){
  const h=w*TALL, n=v=>(v*w).toFixed(2), shape=p=>'M'+p.map(([x,y])=>n(x)+' '+n(y)).join('L')+'Z';
  const body=shape(outline(.5,TALL/2,.29)), glass=shape(outline(.448,TALL/2-.052,.245));
  // De band loopt uit de kast en wordt iets smaller. Hij vervaagt in het donker.
  const side=(sx,sy)=>`M${n(sx*.405)} ${n(sy*(TALL/2-.03))}C${n(sx*.395)} ${n(sy*(TALL/2+.16))} ${n(sx*.35)} ${n(sy*(TALL/2+.22))} ${n(sx*.35)} ${n(sy*(TALL/2+.8))}`;
  const strap=sy=>`${side(-1,sy)}L${n(.35)} ${n(sy*(TALL/2+.8))}C${n(.35)} ${n(sy*(TALL/2+.22))} ${n(.395)} ${n(sy*(TALL/2+.16))} ${n(.405)} ${n(sy*(TALL/2-.03))}Z`;
  const end=h/2+box.strap, at=(y1,y2)=>`x1="0" x2="0" y1="${y1}" y2="${y2}"`;
  svg.innerHTML=`<defs>${stops('kl',`x1="${-w/2}" y1="${-h/2}" x2="${w/2}" y2="${h/2}"`,[[0,'#7ce8ff'],[.27,'#249cff'],[.6,'#4a50ff'],[1,'#ac75ff']])}
${stops('kb',at(-end,-h/2),[[0,'#4a50ff',0],[.5,'#2f8dff',.5],[1,'#6fd6ff',.9]])}${stops('ko',at(h/2,end),[[0,'#ac75ff',.9],[.5,'#6a5cff',.5],[1,'#4a50ff',0]])}
${stops('kv',at(-end,-h/2),[[0,'#0a0d1d',0],[1,'#0b0f22']])}${stops('kw',at(h/2,end),[[0,'#0b0f22'],[1,'#0a0d1d',0]])}</defs>`+
  '<g>'.concat([-1,1].map(s=>`<path d="${strap(s)}" style="fill:url(#${s<0?'kv':'kw'})"/><path class="band" d="${side(-1,s)}${side(1,s)}" style="stroke:url(#${s<0?'kb':'ko'})"/>`).join(''),
   `<path class="kroon" style="stroke:url(#kl)" d="M${n(.49)} ${n(-.33)}h${n(.045)}q${n(.03)} 0 ${n(.03)} ${n(.03)}v${n(.13)}q0 ${n(.03)} ${n(-.03)} ${n(.03)}h${n(-.045)}M${n(.505)} ${n(.03)}q${n(.018)} 0 ${n(.018)} ${n(.03)}v${n(.19)}q0 ${n(.03)} ${n(-.018)} ${n(.03)}"/>`,
   `<path class="kast" d="${body}"/><path class="glas" d="${glass}"/>`,[...HALO,[1,1]].map(([w,o])=>`<path class="lijn" d="${body}" style="stroke:url(#kl);stroke-width:calc(var(--lijn)*${w.toFixed(3)});stroke-opacity:${o.toFixed(4)}"/>`).join(''),'</g>').repeat(2);
}

/* --------------------------------------------------------------- opbouw */

function measure(){
  W=face.clientWidth;H=face.clientHeight;land=W>H*1.02;
  section.classList.toggle('breed',land);
  const small=land&&H<530;
  // Boven de kast is plek nodig voor de boog. Die plek is ook de lengte van de band.
  const w=land?Math.min(H*(small?.38:.36),W*.25):Math.min(H*.25,W*.385);
  const y=land?H*(small?.63:.64):H*.395, gap=land?w*.70:Math.min(W*.235,w*.62), rim=y-w*TALL/2;
  const room=land?rim-H*(small?.245:.268):rim-8;
  const size=w*.27, lift=-w*.06, s=w*.40, heart=y+w*.055, cut=notch();
  box={w,y,gap,strap:Math.max(w*.16,Math.min(w*.62,room)),size,lift,heart,s};
  const rise=Math.min(w*.62,(room-size*.31)/.89), seats=[W/2-gap,W/2+gap];
  box.routes=[1,.5].map((k,i)=>arch({from:seats[i],to:seats[1-i]+cut.x*s,y:y+lift,rim,rise:rise*k,end:heart+cut.y*s}));
  build(w);
  L?.resize(W,section.clientHeight,devicePixelRatio);
  for(const p of plates){p.style.width=w*.896+'px';p.style.height=w*(TALL-.104)+'px'}
  face.style.setProperty('--onder',y+w*(TALL/2+.62)+'px');
  svg.style.setProperty('--lijn',clamp(Math.min(W,H)*.0038,1.6,3)*(land?.95:.8)+'px');
  wake();
}

/* -------------------------------------------------------------- tijdlijn */

const settle=u=>1-(1-clamp(u))**4;
function seatAt(i,t){
  const s=i?1:-1, away=W/2+box.w*.8-box.gap, since=t-REQUEST;
  const nudge=i&&since>0?Math.sin(since*46)*Math.exp(-since*7)*box.w*.02:0;
  return {x:W/2+s*(box.gap+away*(1-settle((t-i*.08)/1.5)))+nudge,y:box.y};
}
const press=(el,since)=>{
  el.setProperty('--druk',soft(0,.16,since)*(1-soft(.26,.5,since)));
  el.setProperty('--vinger',since<0?0:clamp(since/.1)*(1-clamp((since-.24)/.3)));
  el.setProperty('--duim',since<0?1.35:1.35-.47*settle(since/.22));
};
function paint(){
  const now=reduced.matches?DONE+1:t, seats=[0,1].map(i=>seatAt(i,now)), groups=svg.querySelectorAll('g');
  const asked=soft(REQUEST,REQUEST+.35,now)*(1-soft(ACCEPT+.2,ACCEPT+.42,now));
  // Sams helix maakt eerst plaats voor het verzoek en komt pas terug als de tekst weg is.
  const away=soft(REQUEST-.28,REQUEST,now)*(1-soft(ACCEPT+.38,ACCEPT+.62,now));
  plates.forEach((p,i)=>{
    const {x,y}=seats[i], s=p.style;
    groups[i].setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    s.transform=`translate(${(x-box.w*.448).toFixed(2)}px,${(y-box.w*(TALL/2-.052)).toFixed(2)}px)`;
    s.setProperty('--van',1-(i?soft(REQUEST-.28,REQUEST,now):soft(ASK+.26,ASK+.42,now)));
    s.setProperty('--knop',i?1-soft(REQUEST-.28,REQUEST,now):1-soft(ASK+.3,ASK+.5,now));
    // Alex kan het verzoek intrekken zolang Sam niet heeft geantwoord.
    const over=1-soft(ACCEPT+.2,ACCEPT+.42,now);
    s.setProperty('--grijs',i?0:soft(ASK+.26,ASK+.34,now)*over);
    s.setProperty('--wacht',i?0:soft(ASK+.46,ASK+.7,now)*over);
    s.setProperty('--verzoek',i?asked:0);
    s.setProperty('--naar',soft(HEART+.35,HEART+.7,now));
    s.setProperty('--klaar',soft(SCORE,SCORE+.6,now));
    press(s,now-(i?ACCEPT:ASK));
  });
  light(now,seats,away);
}
function light(now,seats,away){
  if(!L)return;
  L.begin();
  const fine=clamp(Math.min(W,H)/620,.72,1.7), beat=reduced.matches?1.2:clock, {size,s,heart,routes}=box;
  // Rustig op gang, dan één vaste snelheid tot de draden in de inkeping staan.
  const u=Math.max(0,now-SWAP), gone=u<RAMP?u*u/(2*RAMP):u-RAMP/2;
  for(const i of [0,1]){
    const {x}=seats[i], calm=i?1-away:1, route=routes[i], tip=size*.92;
    const at=gone*(route.length-tip)/(HEART-SWAP-RAMP/2);
    if(calm<.01||at>route.length+size*1.05)continue;
    L.threads({a:{form:'helix',at:[{x,y:box.y+box.lift,s:size}]},clock:beat*1.12,light:beat*1.12,seconds:beat+i*2.1,grow:soft(.1,.9,now),gain:calm*1.05,scale:fine*.8,
      wind:-2.4*at/size,flight:u?{route,at,funnel:size*.8}:null});
  }
  L.composite({filament:1,scale:fine*.8});
  if(now>1.2&&now<REQUEST-.3)L.check('helix',box.y+box.lift);
  if(now<HEART-.05)return;
  const {pose,...form}=welcome(0,beat), k=clamp((now-HEART+.05)/1.3);
  for(const {x} of seats){
    L.threads({a:{form:'welkom',at:[{x,y:heart,s}]},...form,pose,gain:.8,top:1,reveal:1-(1-k)**2,scale:fine*.72});
    L.glow({x,y:heart,rx:s*1.15,color:[.05,.12,.62],a:.30*soft(HEART+.3,SCORE+.5,now)});
  }
  L.composite({scale:fine*.72,mist:.75});
}

function frame(now){
  raf=0;
  const dt=last?Math.min(.05,(now-last)/1000):0, r=section.getBoundingClientRect();last=now;
  // Helemaal uit beeld: de volgende keer begint het verhaal opnieuw.
  if(r.top>=innerHeight-2||r.bottom<=2){t=0;begun=false}
  if(r.top<H*.45&&r.bottom>H*.35)begun=true;
  if(begun)t=Math.min(DONE+2,t+dt);
  clock+=dt;
  if(box)paint();
  if(seen&&!document.hidden&&!reduced.matches)wake();
}
function wake(){if(!raf)raf=requestAnimationFrame(frame)}

/** Zet het licht klaar op een rustig moment, zodat het later niet hapert. */
export function prepare(){
  if(L)return;
  L=new Glow($('.klokken canvas'),256);
  if(W)L.resize(W,section.clientHeight,devicePixelRatio);
}
new ResizeObserver(measure).observe(face);
new IntersectionObserver(([e])=>{seen=e.isIntersecting;if(seen)prepare();last=0;wake()},{rootMargin:'20% 0px'}).observe(section);
document.addEventListener('visibilitychange',()=>{last=0;wake()});
reduced.addEventListener('change',wake);
