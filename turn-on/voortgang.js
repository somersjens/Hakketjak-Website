import {mix,soft,clamp} from './licht.js';
import {t as tekst} from './taal.js';

// Dezelfde draad als ProgressThread.swift. De rechte lijn krult rechts
// omlaag. De tekst beweegt achter het begin van de lijn de ring in.
const root=document.querySelector('#vragen'),button=root.querySelector('.voortgang');
const canvas=button.querySelector('canvas'), ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let fold=0, share=0, frame=0, lastIndex=-1, furthest=0;
// De balk rolt één keer op: bij de eerste wissel van vraag. Daarna blijft hij
// een cirkel. Alleen een tik rolt hem uit, tot de volgende vraag.
let rolled=false, opened=false;
const folded=()=>rolled&&!opened;
function draw(){
  const t=fold, x=358, y=mix(38,8,soft(.18,1,t)), radius=21;
  const start=mix(3-x,0,soft(.02,.72,t));
  const end=mix(19,2*Math.PI*radius,soft(.2,1,t));
  const curvature=soft(0,.42,t)/radius;
  const feather=18*(1-soft(.4,.8,t));
  const step=(end-start)/140;
  let px=x+start,py=y;
  const track=new Path2D(), fill=new Path2D();
  track.moveTo(px,py);fill.moveTo(px,py);
  for(let i=0;i<140;i++){
    const d=start+(i+.5)*step;
    const u=feather?(d+feather)/(2*feather):0;
    const angle=curvature*(Math.abs(d)<feather?2*feather*u**3*(1-u/2):Math.max(0,d));
    const dx=Math.cos(angle)*step,dy=Math.sin(angle)*step;
    const part=clamp(share*140-i);
    if(part>0)fill.lineTo(px+dx*part,py+dy*part);
    px+=dx;py+=dy;track.lineTo(px,py);
  }
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.scale(3,3);ctx.translate(10,6);
  ctx.fillStyle='rgba(12,14,30,'+soft(.55,1,t)+')';
  ctx.beginPath();ctx.arc(x,y+radius,radius,0,2*Math.PI);ctx.fill();
  ctx.lineWidth=mix(6,2.6,soft(.05,.9,t));ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle='#ffffff25';ctx.stroke(track);
  const c=soft(.42,1,t);
  const gradient=ctx.createLinearGradient(mix(0,x,c),mix(38,y+2*radius,c),mix(380*share,x,c),mix(38,y,c));
  gradient.addColorStop(0,'#5edbff');gradient.addColorStop(.5,'#375dff');gradient.addColorStop(1,'#a777ff');
  ctx.strokeStyle=gradient;ctx.shadowColor='#3866ff';ctx.shadowBlur=14;ctx.stroke(fill);
  ctx.shadowBlur=0;ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='600 '+mix(16,share>=.995?11:12,soft(.1,.5,t))+'px -apple-system,system-ui,sans-serif';
  const text=Math.round(share*100)+'%';
  ctx.fillText(text,mix(ctx.measureText(text).width/2,x,soft(.13,.72,t)),mix(14,y+radius,soft(.2,.74,t)));
  ctx.restore();
}
canvas.width=1200;canvas.height=240;
function update(){
  cancelAnimationFrame(frame);
  const target=Number(folded()), from=fold, old=share;
  const start=performance.now();
  button.setAttribute('aria-expanded',String(!folded()));
  button.setAttribute('aria-label',tekst.voortgang+' '+Math.round(furthest*100)+'%, '+(folded()?tekst.uitrollen:tekst.oprollen));
  function tick(now){
    const time=reduced.matches?1000:now-start;
    const k=clamp((time-(target?50:0))/800);
    fold=mix(from,target,soft(0,1,k));
    share=mix(old,furthest,soft(0,530,time));
    draw();
    if((from!==target&&k<1)||(old!==furthest&&time<530))frame=requestAnimationFrame(tick);
  }
  tick(start);
}
/** De vraag schuift pas naar zijn nieuwe plek als hij zelf aan de beurt is. De
    indeling verandert in één keer en het geheel schuift bij. Zo verspringen de
    cijfers niet ten opzichte van hun bollen. */
const list=root.querySelector('.vraag');
export function place(){
  if(root.classList.contains('opgerold')===folded())return;
  const old=list.offsetTop;
  root.classList.toggle('opgerold',folded());
  const by=old-list.offsetTop;
  if(reduced.matches||!by)return;
  // Bij het oprollen is de lijn eerst voorbij. Tot dan blijft de onderkant vrij voor de knoppen.
  const edge=n=>`inset(-40px -40px ${Math.max(0,n)}px -40px)`;
  list.animate({translate:['0 '+by+'px','0 0'],clipPath:[edge(by),edge(0)]},
    {duration:520,delay:folded()?360:0,easing:'cubic-bezier(.16,.78,.28,1)',fill:'backwards'});
}
button.onclick=()=>{
  if(rolled)opened=!opened;else rolled=true;
  update();place();
};
export function progress(index,count){
  if(index===lastIndex)return;
  if(lastIndex<0)share=furthest=index/count;
  else{rolled=true;opened=false}
  // Opnieuw beginnen telt weer vanaf nul.
  if(lastIndex===count)furthest=0;
  lastIndex=index;
  // Net als in de app blijft de verst bereikte vraag staan bij Terug.
  furthest=Math.max(furthest,index/count);
  update();
}
export function restart(){lastIndex=-1;rolled=opened=false;fold=0}
