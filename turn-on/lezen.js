import './kader.js';
import './hartje.js';

// Privacy: de inhoudsopgave staat op een breed scherm open en loopt mee.
const index=document.querySelector('.inhoud');
if(index){
  const wide=matchMedia('(min-width:1000px)'), links=[...index.querySelectorAll('a')];
  const parts=links.map(a=>document.getElementById(a.hash.slice(1))), list=index.querySelector('ol');
  const fit=()=>{index.open=wide.matches;mark()};
  let current=-1, frame=0;
  function mark(){
    frame=0;
    const end=innerHeight+scrollY>=document.querySelector('.beleid').getBoundingClientRect().bottom+scrollY-2;
    const i=end?parts.length-1:Math.max(0,parts.findLastIndex(p=>p.getBoundingClientRect().top<innerHeight*.3));
    const a=links[i], row=a.parentNode;
    list.style.setProperty('--y',row.offsetTop+'px');list.style.setProperty('--h',row.offsetHeight+'px');
    if(i===current)return;
    links[current]?.removeAttribute('aria-current');a.setAttribute('aria-current','true');current=i;
    if(index.scrollHeight>index.clientHeight)index.scrollTo({top:row.offsetTop-index.clientHeight/2});
  }
  const later=()=>{frame||=requestAnimationFrame(mark)};
  addEventListener('scroll',later,{passive:true});addEventListener('resize',later);
  wide.addEventListener('change',fit);fit();
  // Op een telefoon klapt de lijst dicht zodra je gekozen hebt.
  list.addEventListener('click',e=>{if(e.target.closest('a')&&!wide.matches)index.open=false});
}
