// Shared by the glass, atomiser, airborne particles and detail lenses.
export const summer = { value: 0 };
export const daylight = { value: new Float32Array(3) };
export function atmosphere(sky){
 daylight.value.set([Number(sky.auto), sky.warmth, sky.west]);
 const html=document.documentElement;
 html.dataset.sky=sky.auto?sky.phase:'manual';
 html.style.setProperty('--sun-x', (50+sky.west*40)+'%');
 html.style.setProperty('--sun-warmth', String(sky.warmth));
 season(sky.bright)
}
export function season(isSummer){
 summer.value=isSummer?1:0;
 const next=isSummer?'summer':'winter';
 if(document.documentElement.dataset.season===next)return;
 document.documentElement.dataset.season=next;
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',isSummer?'#f6e9dc':'#070707')
}
