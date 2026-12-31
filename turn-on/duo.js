import {clamp, soft, mix, HALO} from './licht.js';

// Eén projectie voor het hele toestel. Glas, rand, reflectie en het moment
// waarop de vraag zichtbaar wordt volgen uit dezelfde punten.
// Coördinaten van het toestel: scharnier op x=0, vaste helft op x 0…b.
const $=s=>document.querySelector('.duo '+s);
const cover=$('.buiten'), profile=$('#vragen'), list=$('.vraag');
const glass=$('.glas'), shade=$('.schaduw'), inner=$('.glans-binnen'), outer=$('.glans-buiten');
const halo=el=>[...HALO.map(([w,o])=>{
  const ring=el.cloneNode();
  ring.style.strokeWidth='calc(var(--lijn)*'+w.toFixed(3)+')';ring.style.strokeOpacity=o.toFixed(4);
  el.before(ring);return ring;
}),el];
const rims=halo($('.rand-achter')), lids=halo($('.rand-voor'));
const ink=$('#inkt'), gleam=$('#glans'), fall=$('#val');
const start=1.6, end=3.92, LAST=1.08, wide=951/2/669;
// Hier staat het blad op zijn kant. De appdemo is dan al gedoofd.
export const handover=mix(start,end,.5);
let previous=-1, leaf=false, size, parts=null;

export function sizeDuo(closed,open,W,H){
  release();previous=-1;size={closed,open,W,H,land:W>H};
  cover.style.width=closed.w+'px';
  cover.style.height=closed.h+'px';
  // De vragen staan buiten de projectie. Alleen een ander vensterformaat
  // verandert hun afmetingen.
  profile.style.left=open.x-open.w/2+'px';
  profile.style.top=open.y-open.h/2+'px';
  profile.style.width=open.w+'px';
  profile.style.height=open.h+'px';
}

function softMin(a,b,band){
  const k=Math.max(0,band-Math.abs(a-b));
  return band>0?Math.min(a,b)-k*k/(4*band):Math.min(a,b);
}

function pose(p){
  const {closed,open,W,H,land}=size;
  // De kwartslag loopt voor, zodat de vaste helft al op zijn plek ligt
  // wanneer het blad openvalt. Samen vormen ze één beweging.
  const turn=soft(0,.54,p), theta=Math.PI*soft(.08,1,p), mid=4*p*(1-p);
  const h=closed.h, b=h*mix(closed.w/closed.h,wide,turn);
  const a=turn*Math.PI/2, c=Math.cos(a), s=Math.sin(a), ct=Math.cos(theta), st=Math.sin(theta);
  const tilt=.15*mid*mid, cl=Math.cos(tilt), sl=Math.sin(tilt), eye=(land?5.5:7.5)*b;
  const cx=mix(closed.x,open.x,turn), cy=mix(closed.y,open.y-open.h/4,turn);
  // Tijdens de kwartslag wijkt het toestel iets terug, zodat de hoeken
  // binnen het venster blijven.
  const r=.1*b, ex=(b/2-r)*c+(h/2-r)*s+r, ey=(b/2-r)*s+(h/2-r)*c+r;
  const room=softMin((Math.min(cx,W-cx)-6)/ex,(Math.min(cy,H-cy)-6)/ey,.08*mid);
  const scale=softMin(mix(h,open.w,turn)/h,room,.3*mid);
  return {turn,theta,h,b,r,cx,cy,at(x,y,lid){
    let X=(lid?x*ct:x)-b/2, z=lid?x*st:0;
    const u=X*c+y*s, v=y*c-X*s;
    const k=scale*eye/(eye-z*cl+v*sl);
    return [cx+u*k,cy+(v*cl+z*sl)*k];
  }};
}

// Drie zijden van een helft, van scharnier naar scharnier.
function side({h,b,r,at},lid){
  const points=[at(0,-h/2,lid)];
  for(const [y,from] of [[-h/2+r,-90],[h/2-r,0]])for(let i=0;i<=8;i++){
    const a=(from+i*90/8)*Math.PI/180;
    points.push(at(b-r+r*Math.cos(a),y+r*Math.sin(a),lid));
  }
  points.push(at(0,h/2,lid));
  return points;
}
const path=points=>'M'+points.map(([x,y])=>x.toFixed(2)+' '+y.toFixed(2)).join('L');
const set=(el,o)=>{for(const k in o)el.setAttribute(k,o[k])};
const line=(el,[x1,y1],[x2,y2])=>set(el,{x1,y1,x2,y2});

// Zet de platte voorkant op de vier geprojecteerde hoeken.
function pin(w,h,[p0,p1,p2,p3]){
  const x1=p1[0]-p2[0],x2=p3[0]-p2[0],sx=p0[0]-p1[0]+p2[0]-p3[0];
  const y1=p1[1]-p2[1],y2=p3[1]-p2[1],sy=p0[1]-p1[1]+p2[1]-p3[1], d=x1*y2-x2*y1;
  const g=(sx*y2-x2*sy)/d, k=(x1*sy-sx*y1)/d;
  return 'matrix3d('+[(p1[0]-p0[0]+g*p1[0])/w,(p1[1]-p0[1]+g*p1[1])/w,0,g/w,
    (p3[0]-p0[0]+k*p3[0])/h,(p3[1]-p0[1]+k*p3[1])/h,0,k/h,0,0,1,0,p0[0],p0[1],0,1].map(n=>+n.toFixed(9)).join()+')';
}

// De vaste helft ligt vroeg stil, dus daar komt de inhoud al op terwijl het blad
// nog openvalt. Daarna volgt kaart voor kaart naar beneden, steeds als één
// geheel en pas waar het blad zo goed als plat ligt. Niets vervormt mee: kleine
// cijfers worden dan om en om scherp en wazig en lijken te trillen.
function release(){
  if(!parts)return;
  for(const {el} of parts)for(const k of ['opacity','transform','clipPath'])el.style[k]='';
  parts=null;
}
function gather(){
  list.dispatchEvent(new Event('vouw'));
  const line=profile.querySelector('.voortgang'), top=profile.getBoundingClientRect().top;
  parts=[line,...list.children,...profile.querySelectorAll('.stappen button')].map(el=>{
    const r=el.getBoundingClientRect(), f=clamp((r.top+r.height/2-top)/size.open.h);
    return {el,from:f<.45?.56+.2*f:.70+.36*(f-.45),line:el===line&&!profile.classList.contains('opgerold')};
  });
}
function lay(run){
  const dot=devicePixelRatio||1;
  for(const {el,from,line} of parts){
    const k=soft(from,from+.17,run);
    el.style.opacity=k;
    // De voortgangslijn wordt getrokken. De rest komt een klein stukje omhoog,
    // in hele beeldpunten, zodat de letters scherp blijven.
    if(line)el.style.clipPath='inset(-20px '+((1-k)*100).toFixed(1)+'% -20px -20px)';
    else el.style.transform='translate3d(0,'+Math.round((1-k)*size.open.h*.028*dot)/dot+'px,0)';
  }
}

/** Tekent de stand bij q. `open`: het profiel is te bedienen. `voor`: de appdemo is te zien. */
export function unfold(q,reduced){
  // De laatste regels komen op als het glas al stil ligt.
  const run=reduced?LAST*Number(q>=handover):clamp((q-start)/(end-start),0,LAST), p=Math.min(1,run);
  if(run===previous)return {open:p>=.86,front:leaf};
  previous=run;
  const m=pose(p), {at,h,b,theta,turn}=m;
  const base=side(m), lid=side(m,true);
  const quad=[at(0,-h/2,true),at(b,-h/2,true),at(b,h/2,true),at(0,h/2,true)];
  const area=(quad[1][0]-quad[0][0])*(quad[3][1]-quad[0][1])-(quad[1][1]-quad[0][1])*(quad[3][0]-quad[0][0]);
  leaf=area>h*b*.004;

  // Voorkant en binnenkant zijn elk één doorlopende vorm. Zo kan er bij het
  // scharnier geen naad of losse lijn ontstaan.
  const whole=path(leaf?base:[...base,...lid.slice(1,-1).reverse()]);
  // Op zijn kant valt de bladrand precies over de rug. Daar neemt de ene lijn
  // de andere over, zonder te vervagen.
  const rim=whole+(leaf?'':'Z'), front=path(lid)+'Z';
  set(glass,{d:whole+'Z'});set(inner,{d:whole+'Z'});
  // Dicht liggen beide randen op elkaar. Teken er dan één.
  const apart=leaf?soft(.02,.3,theta):1;
  for(const el of rims)set(el,{d:rim,opacity:apart});
  for(const el of lids)set(el,{d:leaf?front:''});
  set(outer,{d:leaf?front:''});
  set(shade,{d:leaf?'':front,opacity:.2*Math.sin(theta)});
  if(!leaf)line(fall,at(0,0,true),at(b,0,true));

  if(leaf)cover.style.transform=pin(size.closed.w,size.closed.h,quad);
  cover.style.visibility=leaf?'visible':'hidden';
  cover.style.setProperty('--inhoud',1-soft(.2,.475,p));
  if(cover.inert!==(p>.06))cover.inert=p>.06;

  const far=at(b*mix(0,1,theta/Math.PI),-h/2,true);
  line(ink,far,at(b,h/2));

  // De lichtbaan heeft een vaste richting in de kamer. Het toestel draait
  // eronderdoor, dus het licht schuift over het glas en stopt bij de rand.
  const reach=Math.hypot(h,b)*.5, along=mix(-1.4,1.55,clamp((p-.03)/.74))*reach, half=.8*reach;
  const [mx,my]=[m.cx,m.cy], n=[.79,.613];
  line(gleam,[mx+n[0]*(along-half),my+n[1]*(along-half)],[mx+n[0]*(along+half),my+n[1]*(along+half)]);
  const shine=soft(.03,.16,p)*(1-soft(.52,.78,p));
  set(outer,{opacity:shine});set(inner,{opacity:shine*.55});

  // Het openvallende blad legt de vraag bloot. De inhoud verschijnt pas als
  // de vaste helft op zijn uiteindelijke maat en bijna recht ligt.
  const seen=soft(.88,.97,turn), done=p>=.86;
  profile.style.opacity=seen;
  profile.style.visibility=seen?'visible':'hidden';
  if(seen&&run<LAST){
    if(!parts)gather();
    lay(run);
  }else release();
  profile.classList.toggle('vlak-open',done);
  return {open:done,front:leaf};
}
