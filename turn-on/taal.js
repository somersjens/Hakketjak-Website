// Teksten en taal komen uit de pagina zelf (bouw.py), de bestanden liggen naast dit script.
export const taal=document.documentElement.lang;
export const t=JSON.parse(document.querySelector('#teksten').textContent);
export const bestand=naam=>new URL(naam,import.meta.url).href;
