// Shared by the glass, atomiser, airborne particles and detail lenses.
export const summer = { value: 0 };
export function season(isSummer){
 summer.value=isSummer?1:0;
 document.documentElement.dataset.season=isSummer?'summer':'winter';
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',isSummer?'#f6e9dc':'#070707')
}
