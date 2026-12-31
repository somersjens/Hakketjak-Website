// De schakelaar van het icoon, zoals op de voorpagina. Hier gaat hij bij het
// openen één keer aan en blijft daarna stil.
import {Light, clamp, soft, drawSwitch} from './licht.js';
const canvas=document.querySelector('.hartje canvas'), box=canvas.parentNode;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let L, first=0;
const stop=()=>{L=null;box.classList.add('stil')};
function draw(now){
  if(!L)return;
  first||=now;
  const t=reduced.matches?1:clamp((now-first-250)/1150);
  L.begin();
  drawSwitch(L,{x:L.w/2,y:L.h/2,h:L.h/2.6,s:t,bloom:.6*soft(.55,.8,t)*(1-soft(.8,1,t))});
  if(t<1)requestAnimationFrame(draw);
}
try{
  L=new Light(canvas);
  canvas.addEventListener('webglcontextlost',stop);
  new ResizeObserver(()=>{if(L){L.resize(canvas.clientWidth,canvas.clientHeight,devicePixelRatio);requestAnimationFrame(draw)}}).observe(canvas);
}catch{stop()}
