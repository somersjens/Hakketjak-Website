import {handover} from './duo.js';
import {t as tekst, taal, bestand} from './taal.js';
import {clamp, ease, soft} from './licht.js';
// Hier neemt de demo het over van de film. Nooit twee video's tegelijk in
// beeld: dan zakt Chrome naar 30 beelden per seconde.
export const change=.94;
const $ = s=>document.querySelector(s);
const loop=$('#lus'), story=$('#verhaal'), demo=$('#demo'), toggle=$('.schakel');
const title=$('.titels'), pause=$('#pauze'), play=$('#speel');
const chapters=[[0,4,document.title],[4,12,'Live Your Life'],[12,17,'Some Patience'],[17,21,'Get Matched'],[21,27,'Fall in Love']];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let filming=true, blocked=false, on=false, paused=false, demoPaused=reduced.matches, ready=false, desired=null;
let start=0, from=0, drag=null, value=0, moved=false, near=false, begun=false;
const portrait=matchMedia('(orientation:portrait)');
let format=portrait.matches?'smal':'breed';
const activate=video=>{
  if(video===desired)return;
  desired?.pause();
  desired=video;
  if(!video)return;
  video.style.display='';
  video.muted=true;
  video.play().catch(error=>{
    // Een snelle wissel breekt een lopend verzoek af. Dat is geen blokkade.
    if(desired!==video||error.name==='AbortError')return;
    desired=null;
    if(video===demo)demoPaused=true;
    else{paused=true;blocked=true;poster()}
    labels();
  });
};
function labels(){
  for(const [button,stop,label] of [[pause,paused,tekst.film],[play,demoPaused,tekst.demo]]){
    button.textContent=button===play?(stop?(demo.currentTime?tekst.ga_verder:tekst.afspelen):tekst.stop):(stop?'▶':'Ⅱ');
    button.setAttribute('aria-label',label[Number(stop)]);
  }
  // Na afloop kun je alleen nog opnieuw beginnen. De knop houdt zijn plek.
  play.style.visibility=demo.ended?'hidden':'';
  pause.hidden=reduced.matches;
}
function source(video,name){
  if(video.hasAttribute('src'))return;
  video.preload='auto';
  video.src=bestand(name+'-'+format+'.mp4');
}
function sync(){
  const show=filming&&!document.hidden;
  if(!show){
    activate(near&&!demoPaused&&!document.hidden?demo:null);
  }else if(!ready||paused||reduced.matches)activate(null);
  else{
    source(loop,'lus');
    if(on)source(story,'verhaal-direct');
    activate(on?story:loop);
  }
}
// Wissel alleen bij een echte draai. Een inklappende adresbalk verandert de filmklok niet.
portrait.addEventListener('change',()=>{
  format=portrait.matches?'smal':'breed';
  for(const [video,name] of [[loop,'lus'],[story,'verhaal-direct']]){
    if(!video.hasAttribute('src'))continue;
    const time=video.currentTime;
    if(desired===video)activate(null);
    video.classList.remove('zichtbaar');
    video.src=bestand(name+'-'+format+'.mp4');
    if(time>0)video.currentTime=time;
  }
  sync();
});
function poster(){
  $('.cinema').classList.toggle('still',on&&(reduced.matches||blocked||(paused&&!story.classList.contains('zichtbaar'))));
}
function set(next,gesture=false){
  // Een tik of sleep is ook een nieuw afspeelverzoek na een geblokkeerde autoplay.
  if(gesture&&next&&!reduced.matches){ready=true;paused=false;labels()}
  from=value;start=performance.now();on=next;begun||=next;
  toggle.setAttribute('aria-checked',String(on));
  if(on){if(story.currentTime>0)story.currentTime=0;loop.classList.remove('zichtbaar')}
  else{loop.currentTime=0;story.classList.remove('zichtbaar')}
  poster();
  sync();
}
function updateMotion(){
  poster();
  if(reduced.matches){
    demoPaused=true;
    loop.classList.remove('zichtbaar');story.classList.remove('zichtbaar');
  }
  labels();sync();
}
reduced.addEventListener('change',updateMotion);
const last=$('.cinema canvas');
function linger(){
  if(!story.currentTime||story.readyState<2||story.style.display==='none')return;
  last.width=story.videoWidth;last.height=story.videoHeight;
  last.getContext('2d').drawImage(story,0,0);
  last.classList.add('zichtbaar');
  requestAnimationFrame(()=>requestAnimationFrame(()=>last.classList.remove('zichtbaar')));
}
for(const v of [loop,story])v.addEventListener('playing',()=>{
  if(v===desired){
    // Tekent Chrome ook maar even twee video's, dan blijft de hele pagina op 30
    // beelden per seconde. De nieuwe dekt de oude af, dus die kan er meteen uit.
    // Bij het uitzetten vervaagt er een stilstaand beeld over de lus.
    const other=v===loop?story:loop;
    if(v===loop)linger();
    other.style.display='none';
    v.classList.add('zichtbaar');blocked=false;poster();
  }
  if(v===loop&&!reduced.matches)source(story,'verhaal-direct');
});
story.addEventListener('ended',()=>set(false));
// De demo speelt één keer. Daarna blijft het laatste beeld staan.
demo.addEventListener('ended',()=>{demoPaused=true;labels();sync()});
pause.onclick=()=>{paused=!paused;labels();sync()};
$('#opnieuw').onclick=()=>{
  demo.currentTime=0;
  demoPaused=false;
  labels();sync();
};
play.onclick=()=>{demoPaused=!demoPaused;labels();sync()};
toggle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,initial:value,wasOn:on,width:toggle.clientWidth*.3827};
  moved=false;
  toggle.setPointerCapture(e.pointerId);
};
toggle.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return;
  const dx=e.clientX-drag.x;
  if(Math.abs(dx)>5)moved=true;
  if(!moved)return;
  value=clamp(drag.initial+dx/drag.width);
  // Start bij het omslagpunt, ook als de vinger nog even blijft liggen.
  if(!on&&value>=.55)set(true,true);
  else if(on&&value<=.45)set(false,true);
};
toggle.onpointerup=e=>{
  if(e.pointerId!==drag?.id)return;
  drag=null;
  if(moved){const next=value>.5;if(next!==on)set(next,true);else{from=value;start=performance.now()}}
};
toggle.onpointercancel=()=>{
  if(drag&&on!==drag.wasOn)set(drag.wasOn);
  drag=null;from=value;start=performance.now();
};
toggle.onclick=e=>{if(!moved||!e.detail)set(!on,true);moved=false};
document.addEventListener('visibilitychange',sync);
labels();
requestAnimationFrame(()=>requestAnimationFrame(()=>{ready=true;sync()}));

// Alleen het eerste scrollen start de film. Wie hem uitzet of uitkijkt, houdt
// de schakelaar uit. Alleen de gebruiker of het einde zet hem uit.
export function startStory(){
  if(!begun)set(true);
}
export const started=()=>begun;
// Op de terugweg schuift het toestel weg en staat de film er meteen achter.
export function movie(q,now,back){
  if(q>.02&&!demo.hasAttribute('src')){
    demo.poster=bestand('buiten-'+taal+'.jpg');
    demo.src=bestand('buiten-'+taal+'.mp4');
  }
  const film=back||q<change, close=!film&&q<handover;
  if(film!==filming||close!==near){filming=film;near=close;sync()}
  const t=story.currentTime;
  const still=reduced.matches||(!story.classList.contains('zichtbaar')&&paused);
  if(!drag){
    const u=reduced.matches?1:ease(0,420,now-start);
    value=from+(Number(on)-from)*u;
  }
  const [a,b,word]=chapters.find(([a,b])=>t>=a&&t<b)??[27,31,''];
  const mix=on?soft(.12,.6,value):soft(.4,.88,value);
  if(on&&word!==title.textContent)title.textContent=word;
  const fade=1-soft(.02,.32,q);
  title.style.opacity=fade*soft(.61,1,mix)*(still?1:soft(a,a+.36,t)*(1-soft(b-.4,b,t)));
  $('.intro').style.opacity=fade*(1-soft(.05,.58,mix));
  $('#melding').style.opacity=on?soft(17.6,18.3,t)*(1-soft(20.3,20.9,t)):0;
  return {value, time:demo.currentTime, busy:!demoPaused&&!demo.ended, reduced:reduced.matches, paused};
}
