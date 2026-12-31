// Kop en voettekst, op elke pagina en in elke taal hetzelfde.
import {t, taal} from './taal.js';
const all=s=>[...document.querySelectorAll(s)];
// De naam staat op één plek: in de titel van de pagina.
all('.merk').forEach(el=>el.textContent=document.title.split(' · ').pop());
all('.download:not([href]),.qr').forEach(a=>a.href='https://apps.apple.com/app/id6830641479');
all('.kop a:not(.merk)').forEach(a=>document.querySelector('footer nav').append(a.cloneNode(true)));
for(const [name,path] of t.apps){
  const a=document.createElement('a'); a.textContent=name;
  a.href='https://www.hakketjak.com/'+path+'/#'+taal;
  document.querySelector('footer details div').append(a);
}
// Een gekozen taal geldt ook op de rest van hakketjak.com.
document.querySelector('footer select').onchange=e=>{
  const o=e.target.selectedOptions[0];
  try{localStorage.setItem('hakketjakLocale',o.value)}catch{}
  location.href=o.dataset.href;
};
