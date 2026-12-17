import {initLevel,consumeSpray} from './level';
import {mountSillage} from './sillage';
import {director} from './director.js';
import {facets} from './facets.js';
import {engine} from './scene.js';
import {arm,cut,cue} from './sound.js';
import {summer,atmosphere} from './season.js';
import {lightMode,localTime,skyAt} from './daylight';
const poster=()=>summer.value?'/archive/summer.webp':'/archive/poster.webp';
const params=new URLSearchParams(location.search);
let savedSeason=null;
try{savedSeason=localStorage.getItem('din-archive.season')}catch{}
let lighting=lightMode(params.get('season')||savedSeason);
atmosphere(skyAt(new Date(),lighting));
const $=s=>document.querySelector(s);
const [stage,bottle,identity,nav,direct,skip,reset,sound,pause,panel,close]=['stage','bottle','identity','nodes','direct','skip','reset','sound','pause','panel','close'].map(id=>$('#'+id));
const salon=$('#salon');
const links=[
 ['Classic portfolio','/classic'],
 ['Portfolio source','https://github.com/DinSab/portfolio'],
 ['Sticky Navbar','https://github.com/DinSab/sticky-navbar'],
 ['Full work history','/classic#experience'],
 ['GitHub','https://github.com/DinSab'],
 ['LinkedIn','https://www.linkedin.com/in/din-sabic/']
];
const sections=[
 ['Selected Work','The portfolio and a small study of how a navigation marker follows a click or a scroll.',[1,2]],
 ['Experience','My work includes internal reporting and interface development at St.Galler Kantonalbank, and work on a Shopify storefront at Mystery Vision.',[3,5]],
 ['Engineering','React, Next.js and TypeScript. The portfolio source shows how the page is assembled from individual components.',[1,4]],
 ['AI & Automation','An area of interest alongside software engineering. My public repositories are on GitHub.',[4]],
 ['Personal Archive','Niche fragrances, the lines of the Corvette C5 and C6, American V8s and the way light moves across worked silver.',[5]]
];
const citrus=['Bergamot','Lemon zest','Mandarin'];
const smooth=x=>{const a=Math.min(1,Math.max(0,x));return a*a*(3-2*a)};
const notes=['Citrus trio','Saffron','Cedarwood','Cardamom','Vanilla & amber'];
const link=i=>'<a target="_blank" rel="noopener noreferrer" href="'+links[i][1]+'">'+links[i][0]+'</a>';
const perf=window.__perf={state:'idle',frame:0,ready:false};
const motion=matchMedia('(prefers-reduced-motion: reduce)');

// Only remember an explicit answer for devices requesting reduced motion.
const motionKey='din-archive.reduced-motion';
const motionSettings=$('#motionSettings'),question=$('#motionQuestion'),decline=$('#motionDecline');
function readMotion(){
 try{return localStorage.getItem(motionKey)}catch{return null}
}
function saveMotion(value){
 try{
   if(value===null)localStorage.removeItem(motionKey);
   else localStorage.setItem(motionKey,value)
 }catch{ /* A private browser can still use the choice for this visit. */ }
}
const choice=motion.matches?readMotion():null;
let askMotion=motion.matches&&choice===null;
let queued=false,booting=false;
let scene,state='idle',t=-1,time=0,hover=-1,inside=false,quiet=motion.matches&&choice!=='on',playing=false,lost=false,raf=0,prev=0,slow=0,init=true;
const themeButton=$('#season');
const menu=$('#lightMenu');
function cityUrl(){
 return '/sg-live?lang='+tour.language+(params.has('season')?'&season='+lighting:'')
}
function closeLight(){
 menu.hidden=true;
 themeButton.setAttribute('aria-expanded','false')
}
function seasonUI(){
 const de=tour.language==='de';
 const sky=document.documentElement.dataset.sky;
 const phase=({dawn:['Morgenlicht','Dawn'],day:['Tageslicht','Daylight'],dusk:['Abendlicht','Dusk'],night:['Nacht','Night']})[sky];
 const title=de?'Lichtstimmung':'Lighting';
 themeButton.lang=menu.lang=de?'de':'en';
 themeButton.title=title+(phase?' · '+phase[de?0:1]:'');
 themeButton.setAttribute('aria-label',themeButton.title);
 menu.setAttribute('aria-label',title);
 menu.querySelector('span').textContent=de?'Automatisch':'Automatic';
 menu.querySelector('small').textContent='St. Gallen · '+localTime(new Date())+(phase?' · '+phase[de?0:1]:'');
 menu.children[1].textContent=de?'Sommer':'Summer';
 menu.children[2].textContent=de?'Winter':'Winter';
 for(const item of menu.children)item.setAttribute('aria-pressed',String(item.dataset.mode===lighting));
 $('#featured').href=cityUrl();
 $('#featured').title=de?'St. Gallen erkunden':'Explore St. Gallen';
}
function refreshSky(){
 atmosphere(skyAt(new Date(),lighting));
 seasonUI();
 if(lost||init)stage.style.backgroundImage='url('+poster()+')';
 else {paint(0);wake()}
}
function positionLight(){
 const r=themeButton.getBoundingClientRect();
 menu.style.top=(r.bottom+5)+'px';
 menu.style.right=Math.max(12,Math.min(innerWidth-r.right,innerWidth-menu.offsetWidth-12))+'px'
}
themeButton.onclick=()=>{
 if(!menu.hidden)return closeLight();
 seasonUI();menu.hidden=false;positionLight();
 themeButton.setAttribute('aria-expanded','true');
 menu.querySelector('[aria-pressed=true]').focus({preventScroll:true})
};
for(const item of menu.children)item.onclick=()=>{
 lighting=item.dataset.mode;
 try{localStorage.setItem('din-archive.season',lighting)}catch{}
 if(params.has('season')){
   params.delete('season');
   history.replaceState(null,'',location.pathname+(params.size?'?'+params:'')+location.hash)
 }
 closeLight();themeButton.focus({preventScroll:true});
 if(!quiet&&document.startViewTransition)document.startViewTransition(refreshSky);
 else refreshSky()
};
function dismissLight(e){
 if(!menu.hidden&&!menu.contains(e.target)&&!themeButton.contains(e.target))closeLight()
}
document.addEventListener('pointerdown',dismissLight);
document.addEventListener('focusin',dismissLight);
window.addEventListener('resize',()=>{if(!menu.hidden)positionLight()});
function updateClock(){
 if(document.hidden||lighting!=='auto')return;
 const change=skyAt(new Date()).bright!==Boolean(summer.value);
 if(change&&!quiet&&!tour.active&&document.startViewTransition)document.startViewTransition(refreshSky);
 else refreshSky()
}
setInterval(updateClock,60000);
document.addEventListener('visibilitychange',updateClock);
const world=$('#world'),reading=$('#reading'),ret=$('#return'),touch=$('#touch');
const d={id:-1,zoom:0,part:0,rx:0,ry:0,mobileY:180};
let travel=0,direction=0,drag=null,held=null,rotX=0,rotY=0,over=null,lastBrush=-1e6;
function fx(name,i=0,part=0){
 if(playing&&!document.hidden)cue(name,i,part)
}
function hush(){clearTimeout(over);cut()}
function brush(i){
 clearTimeout(over);
 if(!playing||quiet||document.hidden)return;
 over=setTimeout(()=>{
   const now=performance.now();
   if(now-lastBrush<850||panel.open||d.id>=0)return;
   if(i<0?state!=='idle'||!inside:state!=='index'||hover!==i)return;
   lastBrush=now;fx(i<0?'bottle':'hover',Math.max(0,i))
 },145)
}
const buttons=sections.map(([name],i)=>{
 const b=document.createElement('button');
 b.innerHTML='<span class="dot"></span><span class="stem"></span><span class="copy"><span class="label">'+name+'</span><span class="note">'+notes[i]+'</span></span>';
 b.onpointerenter=b.onfocus=()=>{hover=i;brush(i);wake()};
 b.onpointerleave=b.onblur=()=>{hover=-1;wake()};
 b.onclick=e=>{if(!e.detail||performance.now()>suppressTap)enter(i)};
 nav.append(b);return b;
});
function directView(){
 if(tour.active)tour.finish('exit');restorePointer();
 if(state==='release')finish(false);
 $('article').innerHTML='<div class="chapter">Direct mode</div><h2 id="title">Din Sabic</h2><p>Software Developer · St. Gallen, Switzerland</p><h3>Selected Work</h3><a href="'+cityUrl()+'">SG-Live · St. Gallen</a>'+link(0)+link(1)+link(2)+'<h3>Experience</h3>'+facets[1].map(([name,role])=>'<p><strong>'+name+'</strong><br>'+role+'</p>').join('')+link(3)+'<h3>Engineering</h3><p>'+sections[2][1]+'</p><h3>Contact</h3>'+link(4)+link(5);
 panel.showModal();tour.idle();panel.scrollTop=0;perf.state='direct';hush();fx('open');
}
panel.onclose=()=>{tour.idle();perf.state=state;prev=0;fx('close');if(init)boot();else wake()};
panel.onclick=e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()};
direct.onclick=directView;close.onclick=()=>panel.close();
const atoms=Array.from({length:3},(_,j)=>{
 const b=document.createElement('button');b.innerHTML='<span>0'+(j+1)+'</span>';
 b.onclick=e=>{if(!e.detail||!held)select(j)};
 $('#atoms').append(b);return b;
});
function label(){
 const [head,role,text,cta,where]=facets[d.id][d.part];
 $('#area').textContent=sections[d.id][0];$('#noteName').textContent=d.id===0?citrus[d.part]:notes[d.id];
 $('#words').innerHTML='<h2>'+head+'</h2><p class="type">'+role+'</p><p class="description">'+text+'</p>'+
 (where<0?'<button id="home">'+cta+' ↺</button>':'<a target="_blank" rel="noopener noreferrer" href="'+links[where][1]+'">'+cta+' ↗</a>');
 if(where<0)$('#home').onclick=restart;
 if(d.id===0)$('#words').insertAdjacentHTML('beforeend','<a class="cityLink" href="'+cityUrl()+'">SG-Live ↗</a>');
 $('#counter').textContent='0'+(d.part+1)+'　/　03';
 atoms.forEach((b,j)=>{b.setAttribute('aria-label',facets[d.id][j][0]);b.title=facets[d.id][j][0]+(d.id===0?' · '+citrus[j]:'');b.setAttribute('aria-pressed',d.part===j)});
 reading.scrollTop=0;
 perf.note=d.id===0?citrus[d.part]:notes[d.id];perf.detail=head;
}
function select(j){
 if(state!=='detail'||direction)return;
 const next=(j+3)%3;if(next===d.part)return;
 d.part=next;label();fx('focus',d.id,d.part);
 if(!quiet)$('#words').animate([{opacity:.12,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:400,easing:'cubic-bezier(.17,.74,.25,1)'});
 wake()
}
$('#prev').onclick=()=>select(d.part-1);
$('#next').onclick=()=>select(d.part+1);
function enter(i,part=0){
 if(state!=='index')return;
 d.id=i;d.part=part;d.rx=d.ry=rotX=rotY=0;hover=i;
 state='detail';direction=1;travel=0;
 sync();label();ret.focus({preventScroll:true});hush();fx(quiet||lost?'open':'enter',i);
 if(quiet||lost)settle();
 wake()
}
function leave(){
 if(state!=='detail'||direction===-1)return;
 hush();fx(quiet||lost?'close':'back',d.id);direction=-1;
 world.inert=true;ret.focus({preventScroll:true});rotX=rotY=0;
 if(quiet||lost)settle();
 wake()
}
ret.onclick=leave;
function settle(){
 const j=d.id;
 if(direction===-1){
   direction=0;d.zoom=travel=0;d.id=-1;state='index';perf.detail=perf.note=null;sync();
   buttons[j].focus({preventScroll:true});clearTimeout(over);
 }else{
   travel=d.zoom=1;direction=0;hover=-1;sync();
 }
 paint(0)
}
for(const target of [touch,...atoms]){
target.onpointerdown=e=>{
 held=null;
 if(quiet||direction||lost)return;
 drag={x:e.clientX,y:e.clientY,rx:rotX,ry:rotY};target.setPointerCapture(e.pointerId);
};
target.onpointermove=e=>{
 if(!drag)return;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8)held=true; if(!drag.sounded&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>30){drag.sounded=true;fx('turn',d.id)}
 rotX=Math.max(-.67,Math.min(.67,drag.rx+(e.clientX-drag.x)*.006));
 rotY=Math.max(-.47,Math.min(.47,drag.ry+(e.clientY-drag.y)*.006));
};
target.onpointercancel=target.onpointerup=target.onlostpointercapture=()=>{drag=null};
}
function sync(){
 const guided=tour.active;
 if(state!=='index'||quiet||guided){restorePointer();downAt=null}
 if(!guided)tour.idle();
 themeButton.hidden=init||guided||state==='release';
 if(themeButton.hidden)closeLight();
 $('#featured').hidden=guided||state!=='index';
 $('#director').hidden=init||guided||!['idle','index'].includes(state);
 $('#voiceTools').hidden=init||!guided&&$('#director').hidden;
 document.body.dataset.state=perf.state=state;
 document.body.classList.toggle('still',quiet);
 bottle.hidden=state!=='idle';
 reset.hidden=guided||state!=='index';
 skip.hidden=guided||state!=='release';
 identity.hidden=nav.hidden=t<2.67;
 nav.inert=guided||state!=='index';identity.inert=state!=='index';
 sound.hidden=!window.AudioContext;
 world.hidden=state!=='detail';ret.hidden=guided||world.hidden;
 world.inert=!!direction||guided&&d.zoom<1;
 if(state!=='detail'){nav.style.opacity=identity.style.opacity='1';nav.style.transform='';drag=null}

 if(guided||state!=='idle'||lost)askMotion=false;
 pause.hidden=guided||lost||state==='release';
 motionUI();
 pause.setAttribute('aria-pressed',quiet);
 pause.querySelector('path').setAttribute('d',quiet?'M6 4l9 6-9 6z':'M7 4v12m6-12v12');
}
function finish(focus=true){
 hush();state='index';t=4;sync();paint();
 if(focus)$('h1').focus({preventScroll:true});
 wake()
}
function launch(){
 if(state!=='idle')return;
 if(init){queued=true;return}
 spritz();inside=false;hush();
 if(quiet||lost){finish();fx('open');return}
 state='release';t=0;sync();skip.focus({preventScroll:true});
 fx('spray');
 prev=performance.now();wake()
}
// Distinguish a tap on the atomiser from a deliberate drag across the glass.
let grip=null,swiped=false;
bottle.onpointerdown=e=>{
 swiped=false;
 if(quiet||lost||!e.isPrimary)return;
 grip={x:e.clientX,y:e.clientY};bottle.setPointerCapture(e.pointerId)
};
bottle.onpointermove=e=>{
 if(grip&&Math.hypot(e.clientX-grip.x,e.clientY-grip.y)>8)swiped=true
};
bottle.onlostpointercapture=bottle.onpointerup=bottle.onpointercancel=()=>{grip=null};
bottle.onclick=e=>{if(!swiped||!e.detail)launch()};

bottle.onpointerenter=bottle.onfocus=()=>{inside=true;brush(-1);wake()};
bottle.onpointerleave=bottle.onblur=()=>{inside=false;wake()};
skip.onclick=()=>finish();
function restart(){
 hush();fx('reset');d.id=-1;d.zoom=direction=travel=0;perf.detail=perf.note=null;
 state='idle';t=-1;hover=-1;sync();bottle.focus({preventScroll:true});clearTimeout(over);wake();
};
reset.onclick=restart;
document.addEventListener('keydown',e=>{
 if(panel.open||salon.open||tour.active)return;
 if(!menu.hidden){
   if(e.key==='Escape'){closeLight();themeButton.focus()}
   return
 }
 if(e.key==='Escape'&&!question.hidden){
   const focused=motionSettings.contains(document.activeElement);
   askMotion=false;motionUI();
   if(focused)pause.focus({preventScroll:true});
   return
 }
 if(state==='detail'){
   if(e.key==='Escape')leave();
   if(e.key==='ArrowRight')select(d.part+1);
   if(e.key==='ArrowLeft')select(d.part-1);
 }
 if(e.key==='Escape'&&!panel.open&&state==='release')finish()
});
function setQuiet(value){
 if(tour.active)tour.finish('exit');scene?.trail.clear();
 quiet=value;if(quiet){hush();if(direction)settle()}
 if(state==='release'&&quiet)finish();
 sync();wake()
}
function motionUI(){
 const de=tour.language==='de';
 const ask=askMotion&&quiet&&!init&&!pause.hidden;
 motionSettings.lang=de?'de':'en';
 motionSettings.setAttribute('aria-label',de?'Animationen':'Animations');
 motionSettings.classList.toggle('asking',ask);
 question.hidden=decline.hidden=!ask;
 $('#motionReason').textContent=de?'Bewegung reduziert':'Reduced motion';
 $('#motionAsk').textContent=ask?(de?'Animationen aktivieren?':'Enable animations?'):'';
 decline.textContent=de?'Nein, danke':'Keep off';
 const label=pause.querySelector('span');
 label.hidden=!quiet;
 label.textContent=ask?(de?'Aktivieren':'Enable'):(de?'Animationen aus':'Motion off');
 pause.setAttribute('aria-label',quiet?(de?'Animationen aktivieren':'Enable animations'):(de?'Animationen pausieren':'Pause motion'));
 pause.title=pause.getAttribute('aria-label');
}
function chooseMotion(off){
 askMotion=false;
 if(motion.matches)saveMotion(off?'off':'on');
 setQuiet(off)
}
pause.onclick=()=>chooseMotion(!quiet);
decline.onclick=()=>{
 chooseMotion(true);
 pause.focus({preventScroll:true})
};
motion.onchange=e=>{
 saveMotion(null);
 askMotion=e.matches&&state==='idle'&&!tour.active;
 setQuiet(e.matches)
};
let context=null,explicitMute=false,savedAudio=false,token=0;
function soundUI(){
 seasonUI();
 motionUI();
 const de=tour.language==='de',german=de&&tour.active;
 sound.setAttribute('aria-pressed',playing);
 const caption=playing?(german?'Ton an':'Sound on'):tour.active?(german?'Stimme an':'Hear voice'):'Sound off';
 sound.querySelector('span').textContent=caption;
 sound.setAttribute('aria-label',playing?(german?'Ton ausschalten':'Mute sound'):tour.active?(german?'Dins KI-Stimme hören':'Hear Din’s AI narration'):'Enable sound');
 $('#playHint').textContent=window.AudioContext&&!explicitMute?(de?'Mit Dins KI-Stimme':'Play · Din’s AI voice'):(de?'Mit Untertiteln':'Play with captions');
 $('#director').lang=de?'de':'en';$('#modeLabel').textContent=de?'Führung':'Director mode';
 $('#exit').lastChild.textContent=de?' Beenden':' End tour';
 $('#tourPrev').setAttribute('aria-label',de?'Vorige Note':'Previous note');
 $('#tourNext').setAttribute('aria-label',de?'Nächste Note':'Next note');
 $('#legend span').textContent=de?'Führung':'Director mode';
 $('#transport').lang=de?'de':'en';
 $('#transport').setAttribute('aria-label',de?'Führung':'Director mode');
 $('#marks').setAttribute('aria-label',de?'Kapitel auswählen':'Jump to a note');
 $('#sound').lang=german?'de':'en';
 $('#identity p').innerHTML=german?'Softwareentwickler <span>·</span> St. Gallen, Schweiz':'Software Developer <span>·</span> St. Gallen, Switzerland';
 $('#identity p').lang=german?'de':'en';$('#exit').lang=de?'de':'en';
 $('#reading').lang=german?'de':'en';
 if(tour.active){
   $('#words').setAttribute('aria-live',playing?'off':'polite');prologue.setAttribute('aria-live',playing?'off':'polite');
 }
}
async function audioMode(on,signal=true){
 const id=++token;
 if(!on){playing=false;hush();tour.audio(null);soundUI();return}
 if(!window.AudioContext)return;
 try{
   context=await arm();if(token!==id)return;
   playing=true;soundUI();tour.audio(context);
   if(!tour.active&&signal)fx('on')
 }catch{sound.hidden=true;playing=false;soundUI()}
}
sound.onclick=()=>{
 explicitMute=playing;savedAudio=!playing;audioMode(!playing)
};

const trace=$('#trace');
let downAt=null,suppressTap=0,manualPass=false,demoPoint=false;
function stopPass(){
 if(d.pass){restorePointer();scene?.trail.clear()}
 d.pass=false;manualPass=demoPoint=false;

}
function sweepScene(age){
 const live=age>=0&&age<6.85;
 if(!live){if(d.pass)stopPass();return}
 d.pass=true;
 if(manualPass||!scene)return;
 const p=(age-.45)/1.62;
 if(p<0||p>1.09){if(demoPoint){restorePointer();demoPoint=false}return}
 const u=-Math.cos(Math.PI*Math.min(1,p)),mobile=innerWidth/innerHeight<1.15;
 const x=innerWidth*(mobile?.304+.26*u:.397+.048*u+.027*Math.sin(u*3.1));
 const y=innerHeight*(mobile?.25+.087*u-.015*Math.sin(u*3.25):.575-.205*u);
 scene.trail.move({clientX:x,clientY:y,timeStamp:performance.now()});
 trace.style.transform='translate3d('+x+'px,'+y+'px,0)';
 trace.style.opacity=Math.max(0,Math.min(1,p*8,(1.09-p)*6));trace.hidden=false;demoPoint=true
}
function restorePointer(){
 trace.hidden=true;trace.style.opacity='1';document.body.classList.remove('tracking');scene?.trail.lift()
}
function pointerCanMove(){
 return !salon.open&&!!scene&&!quiet&&!panel.open&&(!tour.active||d.pass&&!tour.paused)&&(state==='index'||d.pass)
}
window.addEventListener('pointerdown',e=>{
 if(!pointerCanMove()||!e.isPrimary||e.target.closest('.control, #access, #warning, #lightMenu, #featured'))return;
 if(e.pointerType!=='mouse'){
   downAt=[e.clientX,e.clientY];scene.trail.lift();scene.trail.move(e)
 }
},{passive:true});
window.addEventListener('pointermove',e=>{
 if(!pointerCanMove()||!e.isPrimary||e.target.closest('.control, #access, #warning, #lightMenu, #featured, dialog')){if(!trace.hidden)restorePointer();return}
 if(d.pass&&!manualPass){restorePointer();manualPass=true}
 if(e.pointerType==='mouse'){
   trace.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)';
   trace.hidden=false;document.body.classList.add('tracking')
 }else if(downAt&&Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])>9){
   suppressTap=performance.now()+420
 }
 scene.trail.move(e)
},{passive:true});
function contactEnd(e){if(e.pointerType!=='mouse'){downAt=null;scene?.trail.lift()}}
window.addEventListener('pointerup',contactEnd);
window.addEventListener('pointercancel',contactEnd);
document.addEventListener('pointerleave',restorePointer);
window.addEventListener('blur',()=>{restorePointer();drag=null;downAt=null});

let saved=null,storyIndex=-1,depart=null,wasSliding=false,paintedScene=null;
const prologue=$('#prologue');
function trio(de){
 return '<div id="trio">'+(de?['Bergamotte','Zitronenzeste','Mandarine']:citrus).map((n,j)=>'<button data-part="'+j+'" title="'+facets[0][j][0]+'"><small>0'+(j+1)+'</small> '+n+'</button>').join('')+'</div>';
}
function story(i,ch){
 storyIndex=i;
 const de=ch.lang==='de';
 $('#area').textContent=de?['Zitrusakkord','Safran','Zedernholz','Kardamom','Vanille & Amber'][i]:i?notes[i]:'Citrus accord';$('#noteName').textContent=de||i?ch.tier:'Top notes';
 $('#words').innerHTML='<h2>'+ch.name+'</h2>'+(i?'':trio(de))+'<div id="story">'+ch.lines.map(s=>'<span>'+s+'</span>').join(' ')+'</div><button id="explore">'+ch.link+' <span>↗</span></button>';
 $('#explore').onclick=()=>tour.finish('explore');
 document.querySelectorAll('#trio button').forEach((b,j)=>{
   b.setAttribute('aria-label',(de?['Bergamotte','Zitronenzeste','Mandarine']:citrus)[j]+' · '+facets[0][j][0]);
   b.onclick=()=>tour.finish('facet'+j)
 });
 perf.note=notes[i];perf.detail=sections[i][0];reading.scrollTop=0;
}
const tour=director({
 names:sections.map(x=>x[0]),
 available:()=>!init&&!panel.open&&!salon.open&&state!=='release',
 ready:()=>!init&&!panel.open&&!salon.open&&!quiet&&!drag&&!downAt&&state!=='release'&&!direction,
 slow:()=>quiet||lost,audio:()=>playing,
 fx,hush,
 language(){
   storyIndex=-1;paintedScene=null;soundUI()
 },
 start(auto){
   if(!auto&&!quiet&&!lost)spritz();
   savedAudio=playing;saved={id:d.id,part:d.part,rx:d.rx,ry:d.ry,state};
   restorePointer();scene?.trail.clear();hush();d.guided=true;drag=null;downAt=null;
   inside=false;hover=-1;direction=0;rotX=rotY=0;storyIndex=-1;
   $('#director').hidden=true;
   if(auto)audioMode(false);
   else if(!explicitMute&&!playing)audioMode(true);
   else if(playing&&context)tour.audio(context);
   identity.querySelector('.chapter').innerHTML='<i></i>The Anatomy of Identity<i></i>';
   buttons.forEach(b=>b.style.opacity=0);sync();soundUI()
 },
 render(i,ch,at,zoom,dt,phase,line,pass,{p,from,offset,introTime,opening,cue,slow}){
   // In reduced motion, redraw only when the content or viewport changes.
   if(slow){
     const frame=[phase,i,line,cue,ch.lang].join('/');
     if(paintedScene===frame&&!perf.needsPaint)return;
     paintedScene=frame
   }
   const before=state,old=d.zoom,sliding=phase==='pan'&&p<1,sign=from<=i?1:-1;
   if(sliding&&(!wasSliding||depart?.id!==from)){
     depart={id:from,zoom:1,part:d.part,rx:d.rx,ry:d.ry,mobileY:d.mobileY,mix:d.mix};
   }
   if(!sliding)depart=null;
   wasSliding=sliding;
   if(depart){depart.shift=-sign*p*1.03;depart.mobileY=d.mobileY}
   d.previous=depart;
   d.shift=sliding?sign*(1-p)*1.03:0;
   d.route=sliding?from+(i-from)*p:i;
   d.inhale=slow?0:Math.sin(Math.PI*p);
   state=introTime<0?'release':zoom>0?'detail':'index';
   t=introTime<0?Math.max(0,3.99+introTime):4;
   hover=phase==='entry'?i:-1;
   d.zoom=zoom;d.id=zoom>0?i:-1;d.part=ch.part;d.mix=null;
   if(i===0&&!slow&&zoom>0){
     const berg=smooth((offset-ch.cues[1]*.56)/1.06)-smooth((offset-ch.cues[1])/.98);
     const man=smooth((offset-ch.length+4.05)/1.19)-smooth((offset-ch.length+1.87)/1.26);
     d.mix=[berg,1-berg-man,man];d.part=berg>.5?0:man>.5?2:1
   }
   if(!slow){
     time+=dt;d.rx=.28*Math.sin(at*.53-.5);d.ry=.14*Math.cos(at*.38)
   }else d.rx=d.ry=0;
   if(before!==state||old!==zoom&&zoom===1)sync();
   if(storyIndex!==i&&(!sliding||p>=.39||storyIndex<0))story(i,ch);
   sweepScene(pass);

   perf.storyLine=line;perf.needsPaint=false;
   paint(dt);
   if(at<0||phase==='entry'){
     const appear=slow?1:smooth((introTime+1.22)/1.08);
     identity.style.opacity=appear*Math.max(0,1-zoom*3.9);
     buttons.forEach((b,j)=>b.style.opacity=slow?0:smooth((introTime-opening.cues[1]+.23-j*(opening.cues[3]-opening.cues[1])*.115)/1.12));
     const beat=cue,lines=opening.lines;
     const a=opening.cues[beat],z=opening.cues[beat+1]??opening.length;
     prologue.hidden=introTime<0||at>=0;
     if(prologue.textContent!==lines[beat])prologue.textContent=lines[beat];
     const k=slow?1:smooth((introTime-a)/.42)*smooth((z-introTime)/.4);
     prologue.style.opacity=k;
     prologue.style.transform='translate(-50%,'+(1-k)*6+'px)';
     if(!slow)identity.style.transform='scale('+(1+.035*smooth(introTime/opening.length))+')';
   }else{prologue.hidden=true;identity.style.transform=''}
   if(phase==='return'&&identity.querySelector('.chapter').textContent!=='Top notes'){
     identity.querySelector('.chapter').innerHTML='<i></i>Top notes<i></i>';
     buttons.forEach(b=>b.style.opacity=1)
   }
   if(state==='detail'){
     const out=sliding&&p<.39;
     const alpha=!sliding?1:out?1-smooth(p/.32):smooth((p-.54)/.46);
     reading.style.opacity=alpha;
     if(sliding)reading.style.transform='translateX('+((out?-1:1)*sign*(1-alpha)*18)+'%)';
     world.inert=sliding||zoom<1;
     if(i===0&&!sliding)document.querySelectorAll('#trio button').forEach((b,j)=>b.classList.toggle('lit',j===d.part));
   }
 },
 end(how,i,part){
   $('#words').setAttribute('aria-live','polite');prologue.setAttribute('aria-live','polite');
   paintedScene=null;d.mix=d.previous=depart=null;wasSliding=false;d.shift=d.inhale=d.route=0;
   identity.style.transform=reading.style.opacity=reading.style.transform='';
   identity.querySelector('.chapter').innerHTML='<i></i>Top notes<i></i>';
   prologue.hidden=true;buttons.forEach(b=>b.style.opacity=1);
   if(how.startsWith('facet')){part=Number(how.slice(-1));how='explore'}
   stopPass();d.guided=false;direction=0;hover=-1;inside=false;prev=0;storyIndex=-1;perf.phase=null;
   if(playing!==savedAudio||!savedAudio)audioMode(savedAudio,false);
   soundUI();hush();d.rx=d.ry=0;
   const resume=how==='exit'&&saved.state==='detail';
   const browse=how==='explore'||resume;
   if(browse){
     state='detail';t=4;d.zoom=travel=1;
     d.id=resume?saved.id:i;d.part=resume?saved.part:part;
     if(resume){d.rx=saved.rx;d.ry=saved.ry}
     label();sync();ret.focus({preventScroll:true})
   }else{
     state=how==='exit'&&saved.state==='idle'?'idle':'index';
     t=state==='idle'?-1:4;d.id=-1;d.part=0;d.zoom=travel=0;perf.note=perf.detail=null;
     sync();(state==='idle'?bottle:$('h1')).focus({preventScroll:true})
   }
   paint(.016);wake()
 }
});

function fallback(){
 lost=true;scene=null;cut();if(tour.active)tour.finish('exit');
 document.body.classList.remove('boot');stage.replaceChildren();stage.style.backgroundImage='url('+poster()+')';document.body.classList.add('fallback');
 if(state==='release')finish();else if(state==='detail'){settle();sync()}else sync();
 resize();
}
function resize(){
 perf.needsPaint=true;
 d.mobileY=Math.min(innerHeight*.255,innerWidth*.55+46);
 document.body.style.setProperty('--my',d.mobileY+'px');
 const pts=scene?.resize()||(innerWidth/innerHeight<1.15?[[-.65,.21],[-.65,0],[-.65,-.21],[-.65,-.42],[-.65,-.63]]:[[-.77,-.18],[-.39,-.01],[-.02,-.29],[.38,-.09],[.76,-.22]]).map(([x,y])=>({x,y}));
 buttons.forEach((b,i)=>{b.style.left=(pts[i].x+1)*50+'%';b.style.top=(1-pts[i].y)*50+'%'});
 if(tour.paused)paint(0);else wake()
}
function paint(dt=.016){
 if(t>=2.67 && (t<4 || buttons[4].style.opacity!=="1")){
   identity.hidden=nav.hidden=false;
   const show=(el,a)=>{let k=Math.max(0,Math.min(1,(t-a)/.51));k=k*k*(3-2*k);el.style.opacity=k};
   show(identity,2.69);buttons.forEach((b,i)=>show(b,2.99+.09*i));
 }
 if(scene)try{scene.frame(t,time,dt,hover,inside,quiet,d)}catch(e){console.error(e);fallback()}
 perf.zoom=d.zoom;
 if(state==='detail'){
   const k=Math.max(0,1-d.zoom*3.9);
   nav.style.opacity=identity.style.opacity=k;
   const alpha=Math.min(1,Math.max(0,(d.zoom-.58)/.42));
   world.style.opacity=alpha;
   reading.style.transform='translateY('+(1-alpha)*17+'px)';
   if(scene)atoms.forEach((b,j)=>{
     const p=scene.anchors[j];
     b.style.left=(p.x+1)*50+'%';b.style.top=(1-p.y)*50+'%';
   });
 }

}
function tick(now){
 raf=0;if(salon.open||tour.active||document.hidden||panel.open||lost)return;
 const dt=prev?Math.min(.1,Math.max(0,(now-prev)*.001)):.016;prev=now;
 if(!quiet)time+=dt;
 if(state==='detail'){
   if(direction){
     travel=Math.max(0,Math.min(1,travel+dt*direction/(direction>0?1.25:.95)));
     d.zoom=travel*travel*(3-2*travel);
     if(travel===1&&direction===1||travel===0&&direction===-1){settle();wake();return}
   }
   if(!quiet&&scene){
     const p=scene.pointer;
     d.rx+=(rotX+(drag||Math.abs(p.x)>1?0:p.x*.103)-d.rx)*(1-Math.exp(-dt*7.5));
     d.ry+=(rotY+(drag||Math.abs(p.y)>1?0:p.y*.088)-d.ry)*(1-Math.exp(-dt*7.5))
   }
 }
 if(state==='release'){
    t+=dt;
    if(t>=3.93){finish();return}
 }
 if(!quiet&&perf.quality>0&&dt>.022&&dt<.1){if(++slow>=18){scene.level(perf.quality-1);slow=0}}
 else slow=Math.max(0,slow-1);
 paint(dt);
 if(!quiet)wake()
}
function wake(){if(!tour.active&&!raf&&!lost&&!init)raf=requestAnimationFrame(tick)}
window.addEventListener('resize',resize);
window.addEventListener('pointermove',e=>{
 if(scene&&!quiet&&!tour.active&&!salon.open)scene.pointer.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
},{passive:true});
document.addEventListener('pointerleave',()=>scene?.pointer.set(10,10));
document.addEventListener('visibilitychange',()=>{prev=0;if(document.hidden)hush();else wake()});
async function boot(){
 if(booting||panel.open)return;
 booting=true;
 const relief=new Image();
 relief.src='/archive/ds-relief.webp';
 try{
   // Keep the matching poster visible until even a motionless first frame has the DS.
   const light=new Image();
   light.src='/archive/sunlight.webp';
   await Promise.all([relief.decode(),light.decode().catch(()=>null)]);
   scene=engine(perf,stage,fallback,relief,light.naturalWidth?light:null)
 }catch(e){console.warn(e.message);fallback()}
 document.body.classList.remove('boot');
 if(scene)stage.style.backgroundImage='none';
 init=false;soundUI();sync();resize();
 perf.ready=true;perf.readyAt=Math.round(performance.now());
 sillage.start(relief);
 if(location.hash==='#work')finish(false);
 else if(queued)launch()
}
document.body.classList.add('boot');
stage.style.backgroundImage='url('+poster()+')';
sync();resize();
document.fonts.load('100px Instrument','Din Sabic').then(()=>{
 const warm=document.createElement('canvas').getContext('2d');
 for(const el of [$('h1'),...document.querySelectorAll('.label')]){
   warm.font=getComputedStyle(el).fontSize+' Instrument';
   warm.fillText(el.textContent,0,90);
 }
});
// Both flacons use the same local supply, including across tabs.
function onLevel(){
 sillage.updateLevel();
 if(state==='idle'&&!init)paint(0)
}
function spritz(){consumeSpray();onLevel()}
const sillage=mountSillage({
 city(){location.assign(cityUrl())},
 get quiet(){return quiet||lost},
 get busy(){return tour.active||panel.open},
 get en(){return tour.language!=='de'},
 focus(i,j){
   if(state==='idle')finish(false);
   if(state==='detail'){direction=-1;settle()}
   enter(i,j)
 },
 direct(contact){
   directView();
   if(contact){panel.scrollTop=panel.scrollHeight;$('article a:last-child').focus()}
 },
 prime(){if(!playing&&!explicitMute&&window.AudioContext)arm().catch(()=>{})},
 play(){if(!tour.active)$('#director').click()},
 fx,spritz,
 suspend(){
   // A visitor can reopen the guide while a suggested chapter is still zooming in.
   if(direction)settle();
   tour.idle();restorePointer();scene?.trail.clear();drag=downAt=null
 },
 resume(){prev=0;hover=-1;restorePointer();tour.idle();paint(0);wake()}
});
initLevel(onLevel);
if(location.hash==='#direct'||new URLSearchParams(location.search).has('direct'))directView();

else requestAnimationFrame(()=>requestAnimationFrame(boot));
