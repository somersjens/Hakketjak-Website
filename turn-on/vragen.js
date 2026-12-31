import {progress,place,restart} from './voortgang.js';
import {t as tekst, taal} from './taal.js';
import {LANGUAGE_CODES} from './talen.js';
const $=s=>document.querySelector(s), box=$('#vraag'), picker=$('.status select'), next=$('#volgende'), back=$('#terug');
const data=JSON.parse($('#gegevens').textContent), ui=data.ui, groups=[{title:ui.basics,questions:data.basics},...data.sections];
const questions=groups.flatMap(g=>g.questions);
let index=data.basics.length;
const answers=new Map();
function make(parent,tag,text='',cls=''){
  const el=document.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el;
}
function option(parent,text,n){const o=make(parent,'option',text);o.value=n}
for(const g of groups){
  const group=make(picker,'optgroup');group.label=g.title;
  for(const q of g.questions)option(group,q.title,questions.indexOf(q));
}
function button(parent,text,selected,action){
  const b=make(parent,'button',text);
  b.setAttribute('aria-pressed',String(selected));
  b.onclick=()=>{
    if(leaving)return;
    const k=[...box.querySelectorAll('button')].indexOf(b),offset=box.scrollTop;
    const wasImportance=parent.dataset.dimension==='importance';
    const scaleIndex=[...box.querySelectorAll('.getallen button')].indexOf(b);
    action();render();box.scrollTop=offset;
    const choices=box.querySelectorAll('button');
    const target=scaleIndex>=0&&wasImportance ? choices[choices.length-5+scaleIndex%5] : choices[k];
    target?.focus({preventScroll:true});
  };
  return b;
}
function scale(q,a){
  for(const [id,title] of [['own',ui.own],['partner',ui.ideal],['importance',ui.importance]]){
    if(id==='partner'&&a.importance===1)continue;
    const card=make(box,'div','','schaal'), row=make(card,'div',title);
    const group=make(card,'div','','getallen');
    group.dataset.dimension=id;group.setAttribute('role','group');group.setAttribute('aria-label',row.textContent);
    const lo=id==='importance'?ui.notImportant:q.low,hi=id==='importance'?ui.veryImportant:q.high;
    for(let n=1;n<=5;n++){
      const b=button(group,n,a[id]===n,()=>{
        a[id]=n;
        if(id==='partner')a.custom=true;
        if(id==='own'&&!a.custom)a.partner=n;
      });
      b.setAttribute('aria-label',n+(n===1?' '+lo:n===5?' '+hi:''));
    }
    const ends=make(card,'div','','polen');make(ends,'span',lo);make(ends,'span',hi);
  }
}
function choices(q,a){
  const pair=q.kind==='pair';
  let opts=q.options;
  if(q.systems){
    const select=make(box,'select');select.setAttribute('aria-label',ui.whereSchool);
    q.systems.systems.forEach((s,i)=>option(select,s.place,i));
    select.value=a.country??0;
    select.onchange=()=>{a.country=+select.value;a.own=[];a.partner=[];render()};
    opts=q.systems.systems[+select.value].options.map(x=>x.private&&a.other?ui.educationNotGiven:x.title);
  }
  if(pair){
    const tabs=make(box,'div','','tabs');
    button(tabs,ui.you,!a.other,()=>a.other=false);
    button(tabs,ui.partner,!!a.other,()=>a.other=true);
  }
  const key=a.other?'partner':'own', multi=a.other||q.ownMulti||q.kind==='multi';
  const list=make(box,'div','','lijst');
  // Zoals in de app: alles staat aangevinkt en de lijst is nooit leeg. Leeg betekent hier alles.
  if(a.other)button(list,ui.openToAll,!a.partner.length,()=>a.partner=[]);
  opts.forEach((name,i)=>button(list,name,a[key].includes(i)||!!a.other&&!a.partner.length,()=>{
    if(!multi){a[key]=[i];return}
    const set=new Set(a.other&&!a.partner.length?opts.keys():a[key]);
    if(set.has(i))set.delete(i);
    else{
      if(q.id==='pets'&&!a.other){
        if(i===opts.length-1)set.clear();else set.delete(opts.length-1);
      }
      set.add(i);
    }
    a[key]=a.other&&set.size===opts.length?[]:[...set];
  }));
}
function range(q,a){
  const age=q.kind==='ageRange', loc=q.kind==='location', two=q.kind.endsWith('Range');
  const min=age?18:loc?5:50, max=age?100:loc?200:250, unit=age?tekst.jaar:loc?'km':'cm';
  if(loc){
    const map=make(box,'button','','kaart');
    map.setAttribute('aria-label',tekst.kaart);
    const pin=make(map,'span','●');
    function place(){pin.style.left=a.x+'%';pin.style.top=a.y+'%'}
    a.x??=50;a.y??=50;place();
    map.onclick=e=>{
      const r=map.getBoundingClientRect();
      a.x=e.detail?(e.clientX-r.left)/r.width*100:50;
      a.y=e.detail?(e.clientY-r.top)/r.height*100:50;place();
    };
    make(box,'p',tekst.kaart_tekst);
  }
  a.values??=age?[25,35]:loc?[50]:two?[50,250]:[175];
  const out=make(box,'output','','bereik'), bars=[];
  if(two){
    const chart=make(box,'div','','grafiek');
    const {men,women,menHeight,womenHeight}=data.population;
    const values=age?men.map((n,i)=>n+women[i]):Array.from({length:101},(_,i)=>
      [menHeight,womenHeight].reduce((s,v)=>s+Math.exp(-.5*((50+2*i-v.at(-1))/7)**2),0));
    values.forEach(n=>{const bar=make(chart,'i');bar.style.height=n/Math.max(...values)*100+'%';bars.push(bar)});
  }
  function update(){
    out.textContent=a.values.join(' – ')+' '+unit;
    bars.forEach((bar,i)=>{
      const value=min+i*(max-min)/(bars.length-1);
      bar.classList.toggle('lit',value>=a.values[0]&&value<=a.values[1]);
    });
  }
  a.values.forEach((v,i)=>{
    const label=make(box,'label',two?(age?[ui.youngest,ui.oldest]:[ui.shortest,ui.tallest])[i]:loc?ui.searchRadius:ui.height);
    const input=make(label,'input');input.type='range';input.min=min;input.max=max;input.value=v;
    input.oninput=()=>{
      a.values[i]=two?(i?Math.max(+input.value,a.values[0]):Math.min(+input.value,a.values[1])):+input.value;
      input.value=a.values[i];update();
    };
  });update();
}
// Wat blijft staan: de kiezer, de voortgang en de knoppen. Die gaan meteen mee.
function state(){
  picker.value=index;
  $('.status output').textContent=index<questions.length?index+1+' / '+questions.length:ui.doneButton;
  progress(index,questions.length);
  back.disabled=!index;next.textContent=index<questions.length?ui.continue:ui.restart;
}
function render(){
  const q=questions[index];
  box.replaceChildren();box.scrollTop=0;place();
  const header=make(box,'h3',q?.title??ui.done);
  header.tabIndex=-1;
  if(!q)return;
  make(box,'p',q.subtitle);
  if(!answers.has(q.id))answers.set(q.id,{own:[],partner:[],importance:3});
  const a=answers.get(q.id);
  if(!q.kind)scale(q,a);
  else if(q.kind==='birth'){
    const label=make(box,'label',q.title),date=make(label,'input');
    date.type='date';date.max=new Date().toISOString().slice(0,10);
    date.value=a.date??'';date.onchange=()=>a.date=date.value;
  }else if(q.kind==='languages'){
    const names=new Intl.DisplayNames(taal,{type:'language'});
    const list=make(box,'div','','lijst');
    a.codes??=[taal];
    for(const code of a.codes)button(list,names.of(code)+' ×',true,()=>a.codes.splice(a.codes.indexOf(code),1));
    const select=make(box,'select');select.setAttribute('aria-label',ui.addLanguage);option(select,ui.addLanguage,'');
    LANGUAGE_CODES.filter(c=>!a.codes.includes(c)).map(c=>[names.of(c),c]).sort(([x],[y])=>x.localeCompare(y,taal)).forEach(([n,c])=>option(select,n,c));
    select.onchange=()=>{if(select.value)a.codes.push(select.value);render()};
  }else if(q.options||q.systems)choices(q,a);
  else range(q,a);
}

// Dezelfde wissel als in de app (OnboardingMotion.step): de oude vraag schuift
// onscherp weg, daarna veert de nieuwe op zijn plaats. Er is steeds één vraag
// in de pagina. Wie doorklikt, wacht nergens op: de laatste keuze telt.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
// Alleen schuiven, niet schalen of doorveren: dan tekent de browser de letters
// één keer en blijft elk cijfer midden in zijn bol.
const spring=t=>{const w=2*Math.PI/.56;return 1-Math.exp(-w*t)*(1+w*t)};
const beats=Array.from({length:37},(_,i)=>i<36?spring(i/50):1);
let leaving=null, coming=null;
const step=(far,rest,seen)=>{
  const unit=box.parentNode.clientWidth/393;
  return {opacity:Math.min(1,seen),transform:`translateX(${far*unit*rest}px)`,filter:`blur(${12*unit*rest}px)`};
};
function arrive(dir){
  leaving?.cancel();leaving=null;box.style.pointerEvents='';
  render();box.querySelector('h3').focus({preventScroll:true});
  coming=calm.matches
    ?box.animate({opacity:[0,1]},{duration:200,easing:'ease-out'})
    :box.animate(beats.map(k=>step(64*dir,1-k,k)),{duration:720});
}
function visit(i,dir=Math.sign(i-index)){
  if(i>questions.length){answers.clear();i=0}
  index=i;state();
  const {opacity,transform,filter}=getComputedStyle(box), fresh=!leaving;
  coming?.cancel();coming=null;
  if(!fresh){leaving.onfinish=()=>arrive(dir);return}
  box.style.pointerEvents='none';
  const away=calm.matches?{opacity:0}:step(-44*dir,1,0);
  leaving=box.animate([calm.matches?{opacity}:{opacity,transform:transform==='none'?'translateX(0)':transform,filter:filter==='none'?'blur(0)':filter},away],
    {duration:130,easing:calm.matches?'ease-out':'ease-in',fill:'forwards'});
  leaving.onfinish=()=>arrive(dir);
}
// Gaat de Duo dicht tijdens een wissel, dan ligt de nieuwe vraag er meteen.
box.addEventListener('vouw',()=>{
  if(leaving){leaving.cancel();leaving=null;box.style.pointerEvents='';render()}
  for(const a of box.getAnimations())a.finish();
});
addEventListener('pagehide',()=>{answers.clear();index=data.basics.length;restart();state();box.dispatchEvent(new Event('vouw'));render()});
picker.onchange=()=>visit(+picker.value);
next.onclick=()=>visit(index+1,1);
back.onclick=()=>visit(index-1);
state();render();
