// Finite, close-miked foley studies. Short gestures and damped resonances, no samples or loops.
// Live playback and the edit use the same Web Audio graph and timing in seconds.
let live;
const rand = initial => {
  let seed = initial >>> 0;
  return () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
};
const names = ['on','bottle','hover','spray','enter','focus','back','reset','open','close','turn'];
// Lemon zest, saffron threads, cedar, cardamom seeds, vanilla & amber.
// Each material has a grain, a lower body and a distinct contact rhythm.
const materials = [
  [5220,485,[0,.017,.045,.105]],
  [2910,335,[0,.062,.096]],
  [1320,182,[0,.031]],
  [3830,390,[0,.019,.037,.082,.136]],
  [1960,226,[0,.081]]
];

function studio(ctx) {
  const sr=ctx.sampleRate, random=rand(72831);
  const grain=ctx.createBuffer(1,Math.ceil(5*sr),sr);
  const samples=grain.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=random()*2-1;

  // Two short finite, decorrelated room responses. Sparse first reflections
  // transition to an absorbent, rapidly darkening tail.
  const room=ctx.createBuffer(2,Math.ceil(.205*sr),sr);
  for(let ch=0;ch<2;ch++) {
    const ir=room.getChannelData(ch);
    let memory=0;
    for(let i=Math.floor(sr*.014);i<ir.length;i++){
      const t=i/sr;
      memory += (.54-.35*t/.205)*(random()*2-1-memory);
      ir[i]=memory*.018*Math.exp(-t*29)*Math.sqrt(48000/sr);
    }
    [.0071,.0112,.0183,.026,.035].forEach((t,i)=>{
      ir[Math.floor((t+.002*random())*sr)]+=[.125,-.091,.08,.053,-.048][i];
    });
  }
  const gain=(volume=1)=>{
    const node=ctx.createGain(); node.gain.value=volume; return node;
  };
  const filter=(kind,freq,q)=>{
    const node=ctx.createBiquadFilter();
    node.type=kind;node.frequency.value=freq;node.Q.value=q;return node;
  };
  let bus;
  function route(){
    const input=gain(),output=gain(1.90),reflections=ctx.createConvolver();
    reflections.normalize=false; reflections.buffer=room;
    const dry=filter('highpass',42,-3),tone=filter('lowpass',Math.min(10900,.43*sr),-3);
    input.connect(dry);
    input.connect(reflections).connect(dry);
    dry.connect(tone).connect(output).connect(ctx.destination);
    return {input,output,active:new Set(),latest:new Map()};
  }
  function fade(group,t){
    if(group.cut)return;
    group.cut=true;
    const f=group.output.gain;
    f.setValueAtTime(f.value,t);
    f.linearRampToValueAtTime(0,t+.022);
    for(const src of group.active)src.stop(Math.min(t+.023,src.endTime));
  }
  function stop(t){
    if(!bus)return;
    fade(bus,t);
    bus=null;
  }
  function play(name,key,at,part=0){
    const id=names.indexOf(name);
    if(id<0)return;
    const index=Math.max(0,Math.trunc(key)||0)%materials.length;
    const [grainHz,bodyHz,rhythm]=materials[index];
    const pick=rand(119357+973*id+index*4951+part*3553);
    const master=(bus??=route());
    const family=['hover','bottle'].includes(name)?'hover':name;
    const last=master.latest.get(family);
    if(last)fade(last,at);
    const voice={output:gain(),active:new Set()};
    master.latest.set(family,voice);
    voice.output.connect(master.input);
    const side=(index-2)*.16;
    // A filtered cloud with a frequency trajectory and asymmetric contour.
    // Parameter 'level' is approximately the target RMS in a centred channel.
    function brush(start,duration,level,from,to,attack,pan=0,endPan=pan,q=.92,hold=.32){
      const t=at+start,end=t+duration;
      const source=ctx.createBufferSource();
      source.buffer=grain;
      const band=filter('bandpass',from,q);
      band.frequency.setValueAtTime(from,t);
      band.frequency.exponentialRampToValueAtTime(to,end);
      const top=filter('lowpass',Math.min(.43*sr,from*2.75),-4);
      top.frequency.setValueAtTime(Math.min(.43*sr,from*2.75),t);
      top.frequency.exponentialRampToValueAtTime(Math.min(.43*sr,to*2.75),end);
      const motion=ctx.createStereoPanner();
      motion.pan.setValueAtTime(pan,t);motion.pan.linearRampToValueAtTime(endPan,end);
      const amp=gain(0);
      const strength=level*Math.sqrt(6*q*sr/(Math.PI*from));
      const release=t+attack+(duration-attack)*hold;
      amp.gain.setValueAtTime(0,t);
      amp.gain.linearRampToValueAtTime(strength,t+attack);
      // Pressure is almost steady in the nozzle, with small folds of air.
      if(duration>.53) {
        const modulation=rand(Math.round(from+41*duration));
        for(let x=.062;x<1;x+=.094) {
          const weight=1-.34*x+.21*(modulation()-.5);
          amp.gain.linearRampToValueAtTime(strength*weight,t+attack+(release-t-attack)*x);
        }
      }
      amp.gain.linearRampToValueAtTime(strength*.66,release);
      amp.gain.exponentialRampToValueAtTime(strength*.012,end-.001);
      amp.gain.linearRampToValueAtTime(0,end);
      source.connect(band).connect(top).connect(amp).connect(motion).connect(voice.output);
      source.endTime=end;
      master.active.add(source);voice.active.add(source);
      source.onended=()=>{
        master.active.delete(source);voice.active.delete(source);
        if(!voice.active.size && master.latest.get(family)===voice)master.latest.delete(family);
      };
      source.start(t,pick()*(4.95-duration),duration);
    }
    function touch(t,amount,pan=0,hz=1040){
      brush(t,.057,.017*amount,hz,hz*.54,.002,pan,pan,1.45,.07);
      brush(t+.003,.11,.025*amount,239,123,.005,pan*.5,0,1.24,.03);
      brush(t+.012,.03,.006*amount,3120,2050,.001,pan,pan,.9,.02);
    }
    function texture(t,amount){
      rhythm.forEach((delta,i)=>{
        const hz=grainHz*(.89+pick()*.28);
        const pan=side+(pick()-.5)*.28;
        const scale=amount/(1+.41*i);
        brush(t+delta,index===3 ? .043 : .092,.008*scale,hz,hz*.68,.003,pan,pan,1.29,.11);
      });
      brush(t,.20,.012*amount,bodyHz*1.18,bodyHz*.76,.021,side,.08,1.17,.12);
    }
    function air(t,length,amount,from,to,pan,panEnd){
      brush(t,length,.013*amount,from,to,length*.29,pan,panEnd,.94,.24);
      brush(t+.023,length*.91,.0075*amount,from*1.56,to*1.12,length*.34,-pan*.91,-panEnd,.68,.17);
      brush(t+.01,length*.86,.017*amount,156,76,length*.26,0,0,1.11,.12);
    }
    // A soft, finite glass resonance below the texture. The partials have
    // separate decay rates and a slight stereo spread.
    function body(start,length,amount,hz){
      const at0=at+start;
      [1,1.004,2.007,3.02,4.15].forEach((ratio,i)=>{
        const osc=ctx.createOscillator(),env=gain(0),pan=ctx.createStereoPanner();
        const life=length*[1,.95,.78,.58,.47][i],t=at0+.009*i,end=t+life;
        const level=amount*[.010,.009,.008,.004,.002][i];
        osc.frequency.setValueAtTime(hz*ratio*1.022,t);
        osc.frequency.exponentialRampToValueAtTime(hz*ratio,t+.13*life);
        env.gain.setValueAtTime(0,t);
        env.gain.linearRampToValueAtTime(level,t+life*.16);
        env.gain.setTargetAtTime(0,t+life*.16,life*.166);
        env.gain.linearRampToValueAtTime(0,end);
        pan.pan.value=[-.65,.65,side,.38,-.3][i];
        osc.connect(env).connect(pan).connect(voice.output);
        osc.endTime=end;master.active.add(osc);voice.active.add(osc);
        osc.onended=()=>{master.active.delete(osc);voice.active.delete(osc);if(!voice.active.size&&master.latest.get(family)===voice)master.latest.delete(family)};
        osc.start(t);osc.stop(end)
      });
    }
    const tone=[110,98,82.41,123.47,73.42][index];
    switch(name){
      case 'turn':
        brush(.01,.51,.0036,bodyHz*2.4,bodyHz*.84,.15,-.34,.33);break;
      case 'on':
        touch(0,.36,.04,730);air(.008,.39,.29,650,1460,-.16,.29);break;
      case 'hover':
        texture(0,.40);brush(.005,.215,.004,grainHz*.37,grainHz,.074,side,side*.3);break;
      case 'bottle':
        brush(0,.33,.006,1040,2440,.072,-.17,.21);
        brush(.011,.27,.007,402,250,.05,.07,-.09);break;
      case 'spray':
        // Finger contact, sliding seal and the much firmer seat at full travel.
        touch(.003,.82,.03,830);
        brush(.025,.283,.012,1180,360,.084,.05,-.08,.86,.57);
        brush(.04,.314,.019,196,109,.087,0,0,1.13,.56);
        touch(.263,1.22,-.08,1470);touch(.294,.46,-.12,810);
        // Hiss at the aperture, lower back-pressure, then two opening flanks.
        brush(.318,.936,.016,4980,3020,.044,-.12,.31,.68,.71);
        brush(.324,.85,.015,2460,1540,.053,-.09,.17,1.18,.77);
        brush(.318,.96,.014,610,224,.067,-.1,.13,.82,.56);
        brush(.41,.931,.010,4790,1980,.135,.13,.68,.97,.60);
        brush(.515,.921,.010,3580,1120,.24,-.27,-.71,.86,.44);
        brush(.52,1.14,.014,166,85,.30,0,.06,.91,.38);
        touch(1.203,.47,-.32,1060);
        // Shift from the incisive nozzle into the air within the cloud.
        body(.94,2.76,.88,73.42);air(.89,1.95,.67,840,425,-.45,.55);
        brush(1.21,1.57,.010,2420,1080,.40,.68,-.39,.91,.19);
        brush(1.48,1.26,.006,790,1460,.46,-.68,.27,.97,.20);
        air(2.20,1.55,.40,560,230,.38,-.16);
        brush(2.70,1.07,.005,2110,690,.38,-.56,.54,.7,.17);
        brush(3.095,.64,.009,154,82,.112,0,0,1.12,.06);
        break;
      case 'enter':
        body(.28,1.74,1,tone);texture(.006,.73);air(0,1.21,.79,507,1230,side,.49);
        brush(.27,.87,.009,1880,704,.22,-.31,.18);
        touch(.93,.43,side,bodyHz*2);break;
      case 'focus':
        body(.016,.90,.68,tone*[1,1.5,1.25][part]);texture(0,.55);air(.003,.54,.36,bodyHz*1.55,grainHz*.32,side,-.27);
        brush(.087,.411,.005,bodyHz*1.73,bodyHz*.65,.075,.14,0);break;
      case 'back':
        body(.24,1.02,.57,73.42);air(0,.93,.64,1250,412,-.44,side);texture(.56,.48);break;
      case 'reset':
        air(0,.67,.59,1270,300,.45,-.31);touch(.39,.53,-.08,920);break;
      case 'open':
        brush(0,.265,.012,620,1420,.05,.53,.18);touch(.067,.44,.18,685);break;
      case 'close':
        brush(0,.236,.01,1190,390,.038,.23,.55);touch(.134,.43,.27,660);break;
    }
  }
  return {play,stop};
}

export async function arm(){
  if(!live||live.ctx.state==='closed') {
    const ctx=new AudioContext({latencyHint:'interactive'});
    live={ctx,...studio(ctx)};
  }
  await live.ctx.resume();return live.ctx;
}
export function cut(){ if(live)live.stop(live.ctx.currentTime); }
export function cue(name,index=0,part=0){
  if(live?.ctx.state==='running')live.play(name,index,live.ctx.currentTime,part);
}
export async function renderTrack(events,duration){
  const ctx=new OfflineAudioContext(2,Math.ceil(duration*48000),48000);
  const edit=studio(ctx);
  for(const {at,name,index=0,part=0} of [...events].sort((a,b)=>a.at-b.at)){
    if(at<0 || at>=duration)continue;
    if(name==='cut')edit.stop(at);
    else edit.play(name,index,at,part);
  }
  return await ctx.startRendering();
}
