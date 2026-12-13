import {chapters as skeleton} from './chapters.js';
import english from './voice/en/timing.json';
import german from './voice/de/timing.json';
const audio=['01','02','03','04','05','intro'];
const germanNames=['Projekte','Erfahrung','Engineering','KI & Automation','Persönliches Archiv'];
const germanLinks=['Sticky Navbar entdecken','Zum Reporting-Projekt','Zum Partikelsystem','Zur Designfrage','Zum persönlichen Archiv'];
const germanTiers=['Kopfnoten','Herznote','Basisnote','Herznote','Basisnoten'];
const by=id=>document.getElementById(id);
const clamp=n=>Math.min(1,Math.max(0,n)),ease=n=>clamp(n)**2*(3-2*clamp(n));
const listen=()=>document.hasFocus()&&!document.hidden;
const seq=n=>'0'+(n+1);
const buffers=new Map(),pending=new Set();let silenceUntil=0;
let source,volume;
function fade(){
 if(!source)return;
 const now=source.context.currentTime;
 volume.gain.cancelScheduledValues(now);volume.gain.setTargetAtTime(0,now,.006);
 silenceUntil=now+.035;source.stop(silenceUntil);source=null
}
function play(ctx,i,offset,gain){
 fade();const buf=buffers.get(i);if(!buf||ctx.state!=='running')return false;
 if(offset>=buf.duration)return true;
 source=ctx.createBufferSource();source.buffer=buf;volume=ctx.createGain();
 volume.gain.value=0;volume.gain.setTargetAtTime(gain,ctx.currentTime,.008);
 source.connect(volume).connect(ctx.destination);
 const when=Math.max(ctx.currentTime,silenceUntil);source.start(when,Math.max(0,offset+when-ctx.currentTime));return true
}
export function director(app){
 const start=by('director'),exit=by('exit'),bar=by('transport'),toggle=by('tourPlay'),warning=by('warning');
 const perf=window.__perf;
 let active=false,paused=false,seen=false,auto=false,at=0,i=0,clock=0,raf=0,spoken=-1,lastPhase='',lastLine=-1;
 let ctx=null,slow=false,deadline=0,timer=0,countdown=0;
 let language=new URLSearchParams(location.search).get('lang')==='de'?'de':'en',opening,timings,chapters;
 let captions=true,granted=false,waitSince=0;
 const isDE=()=>language==='de';
 function setup(){
   [opening,...timings]=isDE()?german:english;
   chapters=timings.map((segment,j)=>({...skeleton[j], ...segment,lang:language,
     ...(isDE()?{name:germanNames[j],tier:germanTiers[j],link:germanLinks[j]}:{name:app.names[j]})}));
   document.body.dataset.language=language;perf.language=language;
   for(const btn of document.querySelectorAll('#speechLocale button'))btn.setAttribute('aria-pressed',btn.dataset.lang===language);
   by('voiceCredit').textContent=isDE()?'Dins KI-Stimme':'Din’s AI voice';
   by('prologue').lang=language;by('speechLocale').setAttribute('aria-label',isDE()?'Sprache der Führung':'Narration language');
 }
 setup();
 const buttons=chapters.map((ch,j)=>{
   const b=document.createElement('button');
   b.setAttribute('aria-label',(isDE()?'Gehe zu ':'Go to ')+ch.name);b.title=ch.name;
   b.innerHTML='<i></i>';b.onclick=()=>jump(j);
   by('marks').appendChild(b);return b
 });
 let from=-1;
 const lead=()=>2.42;
 const length=()=>lead()+timings[i].length+(i===4?1.85:.58);
 const status=()=>{Object.assign(perf,{tour:active,chapter:active?i+1:0,automatic:auto,tourPaused:paused,voice:granted&&app.audio()&&(spoken===i||spoken===5)&&!!source,elapsedTour:at})};
 function key(index){return index===6?'breath':language+index}
 function prepare(context){
   if(!context||!active||!granted)return;
   ctx=context;
   const list=at<0?[5,6,0]:i===4?[6,4]:[6,i,i+1];
   for(const j of list){
     const id=key(j);
     if(buffers.get(id)===null&&j===(at<0?5:i)){showCaptions(true);by('voiceCredit').textContent=isDE()?'Nur Text':'Text only'}
     if(pending.has(id)||buffers.has(id))continue;
     const url='/archive/audio/'+(j===6?'inhale':language+'/'+audio[j])+'.mp3';
     pending.add(id);
     fetch(url).then(response=>{
       if(!response.ok)throw new Error('Audio unavailable');
       return response.arrayBuffer()
     }).then(bytes=>context.decodeAudioData(bytes)).then(buf=>buffers.set(id,buf)).catch(()=>{
       buffers.set(id,null);perf.voiceUnavailable=true;
       if(active&&id===key(j)){by('voiceCredit').textContent=isDE()?'Nur Text':'Text only';showCaptions(true)}
     }).finally(()=>pending.delete(id));
   }
 }
 function showCaptions(on){
   captions=on;
   document.body.classList.toggle('noCaptions',active&&!captions&&granted&&app.audio());
   by('cc').setAttribute('aria-pressed',String(captions));
   by('cc').disabled=!(granted&&app.audio());
   by('cc').title=isDE()?'Untertitel':'Captions';
   by('cc').setAttribute('aria-label',by('cc').title)
 }
 function restartLine(){
   if(at<0){
     const t=at+opening.length;
     if(t>=0)at=opening.cues.filter(x=>x<=t).pop()-opening.length;
   }else if(at>=lead()&&at<lead()+timings[i].length){
     at=lead()+timings[i].cues.filter(x=>x<=at-lead()).pop();
   }
 }
 function switchTo(code){
   if(code===language)return;
   const prev=at+opening.length,elapsed=at-lead(),oldLen=timings[i].length;
   const index=at<0?opening.cues.filter(x=>x<=prev).length-1:timings[i].cues.filter(x=>x<=elapsed).length-1;
   language=code;waitSince=0;setup();app.language(code);
   if(active&&!isDE())by('tourNext').setAttribute('aria-label',at<0?'Skip introduction':i===4?'Finish tour':'Next note');
   buttons.forEach((b,j)=>{
     b.title=chapters[j].name;
     b.setAttribute('aria-label',(isDE()?'Gehe zu ':'Go to ')+chapters[j].name)
   });
   if(!active)return;
   if(at<0)at=(prev<0?prev:opening.cues[index])-opening.length;
   else if(elapsed>=oldLen)at=lead()+timings[i].length+elapsed-oldLen;
   else if(elapsed>=0)at=lead()+timings[i].cues[index];
   if(lastPhase!=='spray'&&lastPhase!=='bottle'&&at!==0&&(at<0||at>=lead())){
     fade();spoken=-1;
   }
   if(granted)prepare(ctx);
   lastLine=-1;clock=performance.now();showCaptions(captions);pauseUI();display(0)
 }
 for(const b of document.querySelectorAll('#speechLocale button'))b.onclick=()=>switchTo(b.dataset.lang);
 by('cc').onclick=()=>showCaptions(!captions);
 function clearTimer(){
   clearTimeout(timer);clearInterval(countdown);timer=0;warning.hidden=true;deadline=0;perf.pending=false
 }
 function armIdle(){
   if(active||seen||!app.ready()||!listen())return;
   deadline=performance.now()+35000;
   if(timer&&!perf.pending)return;
   clearTimer();deadline=performance.now()+35000;
   timer=setTimeout(count,30000)
 }
 function count(){
   timer=0;
   if(!app.ready()||!listen()||active||seen){clearTimer();return}
   if(deadline-performance.now()>5050){timer=setTimeout(count,deadline-performance.now()-5000);return}
   const update=()=>{
     if(!listen()||!app.ready()){clearTimer();return}
     let left=Math.ceil((deadline-performance.now())/1000);
     if(left<=0){clearTimer();begin(true);return}
     warning.hidden=false;by('seconds').textContent=left;perf.pending=true
   };
   countdown=setInterval(update,150);update()
 }
 function pauseUI(){
   toggle.setAttribute('aria-label',isDE()?(paused?'Fortsetzen':'Pausieren'):paused?'Resume tour':'Pause tour');
   toggle.title=toggle.getAttribute('aria-label');
   toggle.querySelector('path').setAttribute('d',paused?'M6 4l9 6-9 6z':'M7 4v12m6-12v12');
   document.body.classList.toggle('tourPaused',paused);status()
 }
 function stopPlayback(){
   cancelAnimationFrame(raf);raf=0;spoken=-1;fade();app.hush()
 }
 function pause(value){
   if(!active||value===paused)return;
   paused=value;stopPlayback();pauseUI();
   if(!paused){clock=performance.now();raf=requestAnimationFrame(run)}
 }
 function display(dt){
   const introTime=at+opening.length,offset=at-lead(),duration=timings[i].length;
   const phase=introTime<-3.99?'bottle':introTime<0?'spray':at<0?'intro':
      offset<0?(from<0?'entry':'pan'):i===4&&offset>duration+.45?'return':'story';
   if(phase!==lastPhase){
     if(phase==='story')lastLine=-1;
     if(phase==='spray'&&app.audio())app.fx('spray');
     lastPhase=phase;perf.phase=phase;
     by('chapterId').textContent=at<0?(isDE()?'Prolog':'Prologue'):seq(i)+' / 05';
     by('tourNext').setAttribute('aria-label',at<0?'Skip introduction':i===4?'Finish tour':'Next note');
   }
   const p=slow?1:ease((at-.09)/2.11);
   const zoom=at<0?0:phase==='return'&&!slow?1-ease((offset-duration-.45)/1.4):from<0?p:1;
   const pass=i===2&&!slow?offset-timings[2].cues[2]:-99;
   const line=offset>=timings[i].cues[2]?2:offset>=timings[i].cues[1]?1:0;
   const cue=introTime>=opening.cues[3]?3:introTime>=opening.cues[2]?2:introTime>=opening.cues[1]?1:0;
   app.render(i,chapters[i],at,zoom,dt,phase,line,pass,{p,from,offset,introTime,opening,cue,slow});
   if(line!==lastLine||phase==='pan'&&p>=.39){
     for(const [j,el] of [...document.querySelectorAll('#story span')].entries())el.classList.toggle('current',j===line);
     lastLine=line
   }
   if(isDE()){
     const announcement=at<0?'Einleitung überspringen':i===4?'Führung beenden':'Nächste Note';
     if(by('tourNext').getAttribute('aria-label')!==announcement)by('tourNext').setAttribute('aria-label',announcement);
     if(at<0&&by('chapterId').textContent!=='Prolog')by('chapterId').textContent='Prolog'
   }else if(at<0&&by('chapterId').textContent!=='Prologue')by('chapterId').textContent='Prologue';
   const track=introTime<0?-1:at<0?5:offset<0?6:offset<duration?i:-1;
   if(!paused&&track!==spoken){
     if(track<0){fade();spoken=-1}
     else if(granted&&app.audio()&&ctx&&play(ctx,key(track),track===5?introTime:track===6?at:offset,track===6?(from<0?1.34:1.01):1))spoken=track;
   }
   buttons[i].style.setProperty('--amount',clamp(at/length())*100+'%');
   status()
 }
 function run(now){
   raf=0;
   if(!active||paused)return;
   if(!listen()){pause(true);return}
   const dt=Math.max(0,(now-clock)/1000);
   clock=now;
   // Keep a newly selected spoken phrase aligned on slower connections.
   const target=at<0?(at+opening.length>=0?5:-1):at<lead()?6:i;
   if(granted&&target>=0&&pending.has(key(target))){
     if(!waitSince)waitSince=now;
     if(now-waitSince<3500){raf=requestAnimationFrame(run);return}
     showCaptions(true)
   }else waitSince=0;
   at+=dt;
   if(at>=length()){
     const extra=at-length();
     if(i===4){finish('end');return}
     set(i+1,Math.min(.25,extra),i)
   }
   display(Math.min(.1,dt));
   if(active&&!paused)raf=requestAnimationFrame(run)
 }
 function set(j,startAt=0,origin=-1){
   from=origin;waitSince=0;
   i=j;at=startAt;lastPhase='';lastLine=-1;spoken=-1;if(granted)prepare(ctx);
   by('chapterId').textContent=seq(i)+' / 05';
   by('tourNext').setAttribute('aria-label',i===4?'Finish tour':'Next note');
   for(let k=0;k<5;k++){
     buttons[k].style.setProperty('--amount',k<i?'100%':'0%');
     if(k===i)buttons[k].setAttribute('aria-current','step');else buttons[k].removeAttribute('aria-current')
   }
 }
 function jump(j){
   if(!active)return;if(j>=5){finish('end');return}
   stopPlayback();paused=false;pauseUI();const next=Math.max(0,j);
   const origin=at<0||lastPhase==='entry'? -1 : lastPhase==='pan'&&at<1.13?from:i;
   set(next,origin===next?lead():0,origin);clock=performance.now();
   display(0);raf=requestAnimationFrame(run)
 }
 function finish(how='exit'){
   if(!active)return;
   active=false;paused=false;stopPlayback();pauseUI();
   granted=false;ctx=null;document.body.classList.remove('tour','noCaptions');
   exit.hidden=bar.hidden=true;status();app.end(how,i,chapters[i].part);
 }
 function begin(automatic){
   if(active||!app.available())return;
   clearTimer();auto=automatic;seen=true;active=true;paused=false;slow=app.slow();

   document.body.classList.add('tour');bar.hidden=exit.hidden=false;
   set(0,-opening.length-(slow?0:4.83));
   app.start(automatic);showCaptions(true);pauseUI();clock=performance.now();display(0);
   if(!automatic)toggle.focus({preventScroll:true});
   raf=requestAnimationFrame(run)
 }
 function activity(event){
   if(perf.pending&&event?.type==='keydown'&&event.key==='Escape'){seen=true;clearTimer();return}
   if(event?.target?.closest?.('#warning'))return;
   if(active||seen)return;
   if(perf.pending){clearTimer();timer=0}
   armIdle()
 }
 function away(){
   clearTimer();timer=0;if(active)pause(true);app.hush()
 }
 function focus(){if(listen())activity()}
 for(const ev of ['pointermove','pointerdown','keydown','touchstart','wheel','scroll'])document.addEventListener(ev,activity,{capture:true,passive:true});
 window.addEventListener('blur',away);
 window.addEventListener('focus',focus);
 document.addEventListener('visibilitychange',()=>listen()?focus():away());
 start.onclick=()=>begin(false);exit.onclick=()=>finish();
 warning.onclick=()=>{seen=true;clearTimer();timer=0};
 toggle.onclick=()=>pause(!paused);
 by('tourPrev').onclick=()=>jump(i-1);by('tourNext').onclick=()=>jump(at<0?0:i+1);
 document.addEventListener('keydown',ev=>{
   if(!active){
     if(perf.pending&&ev.key==='Escape'){seen=true;clearTimer()}
     return
   }
   if(ev.key==='Escape')finish();
   if(ev.key==='ArrowRight')jump(at<0?0:i+1);
   if(ev.key==='ArrowLeft')jump(i-1);
   if(ev.key===' '&&!ev.target.closest('button,a')){ev.preventDefault();pause(!paused)}
 });
 status();
 return {get language(){return language},get hasVoice(){return granted},get active(){return active},get paused(){return paused},get auto(){return auto},
  audio(context){
   if(!context){fade();granted=false;ctx=null;spoken=-1;showCaptions(true);status();return}
   if(!active)return;
   granted=true;restartLine();prepare(context);showCaptions(captions);if(active&&lastPhase==='spray'&&at+opening.length< -3.85)app.fx('spray')
  },
  idle(){clearTimer();timer=0;armIdle()},
  finish,activity,begin,pause};
}
