// Botanical plates · the line work is calculated once from cubic contour pairs.
// Ink density, vein lengths and stipples vary with a local repeatable seed.
let state=8473;
const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
const n=x=>Math.round(x*10)/10;
const dot=p=>n(p[0])+' '+n(p[1]);

const rep=(num,f)=>Array.from({length:num},(_,i)=>f(i,(i+.5)/num)).join('');
const edge=(d,c='#f4c77c',w=.82,a=1,f='none')=>`<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" opacity="${n(10*a)/10}"/>`;
const ink=(d,c='#edb965',a=1)=>edge(d,'none',0,a,c);
const group=(t,inner)=>`<g transform="${t}">${inner}</g>`;
const pose=(x,y,r,s=1,f=1)=>`translate(${x} ${y}) rotate(${r}) scale(${s} ${f*s})`;
const gold='#e8ad5d',honey='#ffc977',light='#ffe4a6',rust='#af6024',bronze='#a67137',black='#170f09';
const line=(a,b)=>'M'+dot(a)+'L'+dot(b);
const arc=(a,b,c)=>'M'+dot(a)+'Q'+dot(b)+' '+dot(c);
const bdot=(x,y,r)=>`M${n(x-r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2*r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2*r)} 0`;
const bez=(c,t)=>{
 const u=1-t;
 return [0,1].map(i=>u*u*u*c[i]+3*t*u*u*c[i+2]+3*t*t*u*c[i+4]+t*t*t*c[i+6]);
};
const stroke=c=>'M'+dot(c)+'C'+c.slice(2).map(n).join(' ');
const shape=(a,b)=>stroke(a)+'C'+[b[4],b[5],b[2],b[3],b[0],b[1]].map(n).join(' ')+'Z';
const between=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const seg=(c,start,end)=>arc(bez(c,start),[
 2*bez(c,(start+end)*.5)[0]-(bez(c,start)[0]+bez(c,end)[0])*.5,
 2*bez(c,(start+end)*.5)[1]-(bez(c,start)[1]+bez(c,end)[1])*.5
],bez(c,end));
let uid=0;
function clipped(d,inner){
 const id='da-note-'+(++uid);
 return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
}
function plate(inner){
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 170" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}
// Fine parallel striations on a continuous leaf, petal or ribbon.
function silk(a,b,count=18,brightness=1,fill=black){
 const body=shape(a,b);
 const h=rep(count,(i,t)=>{
  const c=between(a,b,t+.027*Math.sin(8*t));
  return seg(c,.04+.25*random(),.43+.54*random())+seg(c,.78+random()*.14,.98);
 });
 const cross=rep(Math.floor(count*.72),(i,t)=>{
   const s=.03+.76*t;
   return arc(bez(a,s),bez(between(a,b,.14),s+.028),bez(between(a,b,.28+.17*random()),s+.12));
 });
 return edge(body,gold,.91,1,fill)+edge(h,honey,.59,.54*brightness)+edge(cross,bronze,.49,.74)
 +edge(seg(a,.25,.93)+seg(b,.56,.94),light,1.04,.8)
 +edge(seg(between(a,b,.75),.14,.77)+seg(between(a,b,.67),.62,.93),light,.77,.73*brightness);
}
function leaf(a,b){
 const center=between(a,b,.52);
 return edge(shape(a,b),gold,.97,1,black)+edge(stroke(center),light,1)
 +edge(rep(16,(i,t)=>[a,b].map((e,k)=>{
    const v=t*.78+.025;
    return arc(bez(center,v),bez(between(center,e,.54),v+.023),bez(e,v+.18-.06*t-k*.019));
 }).join('')),gold,.63,.79)
 +edge(rep(16,(i,t)=>seg(between(a,b,t),.1+.59*random(),.7+.26*random())),honey,.43,.58)
 +edge(seg(a,.24,.89),light,1.14);
}
// Yellow citron, waxy leaf, and a continuous peel turning back on itself.
function citron(){
 const peelBack=silk([153,81,236,52,279,56,273,77],[153,81,166,121,234,60,273,77],13,.75,'#281507');
  ;
 const stem=edge('M115 64Q92 47 61 47Q94 44 118 58Z',gold,.94,1,black);
 const blades=leaf([112,55,89,40,102,18,41,16],[112,55,78,57,74,27,41,16])
  +leaf([108,53,71,36,58,73,20,60],[108,53,75,55,67,95,20,60])
  +leaf([100,49,130,3,153,30,204,10],[100,49,146,53,173,48,204,10]);
 const fruit='M-66 -2C-62 -10 -55 -7 -51 -17C-41 -42 -13 -51 18 -45C40 -41 54 -24 58 -12C62 -5 70 -6 70 0C70 6 62 7 59 12C46 40 25 47 -8 46C-33 45 -50 30 -55 13Q-58 8 -64 8Q-69 4 -66 -2Z';
 const grooves=rep(25,(i,t)=>{
   let q=47*(1-t)+2;
   return `M-63 ${n(q-4)} C-39 ${n(q+7)} 14 ${n(q+7)} 62 ${n(q-10)}`;
 });
 const dots=rep(390,()=>{
   const a=random()*Math.PI*2,r=Math.sqrt(random()),x=-4+Math.cos(a)*r*60,y=-3+Math.sin(a)*r*46;
   return random()<.54?bdot(x,y,.24+random()*.48):arc([x,y],[x+.9,y+.48],[x+1.48,y-.74]);
 });
 let body=edge(fruit,honey,1.3,1,'#33200b')+clipped(fruit,
  ink('M-61 -15 C-28 -71 30 -67 53 -27 C-9 -41 -38 16 -61 -15Z',gold,.24)
  +edge(grooves,gold,.69,.73)+edge(rep(38,(i,t)=>`M${n(182*t-89)} 55l47 -48`),bronze,.58,.82)
  +edge(rep(10,(i,t)=>`M-61 ${n(4-25*t)} C-38 ${n(-29-29*t)} 17 ${n(-46-17*t)} 52 ${n(-14-16*t)}`),honey,.72,.71)
  +edge(dots,light,.78,.88))
  +edge('M-52 -13Q-45 -1 -55 8Q-48 0 -42 4M-60 6Q-53 4 -48 13M59 -6Q56 0 63 3M-31 -36Q-16 -48 11 -42',light,1.1)
  +edge('M-48 -18Q-30 -40 -11 -38M-49 -15Q-34 -33 -14 -35M-39 -16Q-25 -32 -9 -32M-32 -17Q-26 -27 -5 -31 M-44 -20Q-19 -42 3 -38 M-43 -18Q-11 -38 6 -36',light,.92,.89);
 const ribbon='M156 137C162 115 185 107 210 99C241 90 269 79 273 73C275 88 266 98 249 105C225 116 169 119 156 137Z';
 const roll='M157 135C159 119 202 117 212 135C217 145 249 153 274 129C288 115 299 101 316 108C294 110 289 132 273 142C244 163 212 156 194 140C186 132 166 129 157 135Z';
 const texture=(d,x,y,dy)=>clipped(d,edge(rep(53,(i,t)=>`M${n(x+t*170)} ${y}l-14 ${dy}`),light,.75,.66)
   +edge(rep(6,(i,t)=>`M154 ${n(132+t*12)} Q190 ${n(107+t*13)} 220 ${n(99+t*17)} T276 ${n(73+t*29)}`),bronze,.5,.74));
 return plate(peelBack+stem+blades+group(pose(128,91,24),body)
 +edge(ribbon,honey,1,1,'#603210')+texture(ribbon,160,73,66)
 +edge('M165 123C185 102 266 97 272 78',light,1.34)
 +edge(roll,honey,1,1,'#4d290d')+texture(roll,160,104,59)
 +edge('M158 133 C166 117 196 121 206 134 C235 166 271 142 282 126 M285 125 Q298 106 311 108',light,1.12));
}
// Saffron perianth folds and three deeply coloured stigmas.
function crocus(){
 const leaves=rep(6,(i,t)=>{
   const left=i%2===0,tip=left?32+79*t:300-65*t, y=[76,56,53,89,78,25][i];
   return silk([151,153,149,127,left?89:227,92,tip,y],[151,153,left?121:189,128,left?105:221,101,tip,y],5,.9);
 });
 const petal=(a,b,k=21,shade=1)=>silk([155,125,...a],[155,125,...b,a[4],a[5]],k,shade,'#211206');
 const bloom=petal([154,67,117,40,160,10],[195,19,164,81],24,.85)
  +petal([93,101,130,63,77,33],[148,20,143,93])
  +petal([171,87,184,25,232,27],[223,55,231,85],22,.86)
  +petal([140,96,108,16,119,15],[165,23,156,73],21,.94)
  +petal([159,113,152,32,208,17],[218,38,191,90],23,.88);
 const stigmas=[[154,102,157,63,126,41,136,26],[159,105,157,58,164,48,173,17],[165,106,164,63,188,58,202,36]]
   .map(a=>{
    const b=[a[0]+1,a[1],a[2]+1,a[3],a[4]+2,a[5]+1,a[6]+4,a[7]+2];
    return edge(shape(a,b),'#ff9951',1,1,'#db6321')+edge(stroke(a),'#ffcf85',1.12)
     +edge(arc(bez(a,.78),[a[6]-5,a[7]+6],[a[6]-1,a[7]-2]),'#ff8437',1.8)
     +edge(seg(b,.82,1),'#f85f21',1.84);
   }).join('');
 const stamens=rep(3,i=>group(pose(162,106,-38+i*34),
   edge('M0 0 Q-3 -28 0 -53',honey,1.08)+edge('M-1 -41 Q-7 -48 0 -58 Q6 -56 2 -43Z',light,.74,1,'#eca03f')+edge('M0 -43V-55',rust,.92)));
 const front=petal([129,120,67,94,63,54],[103,53,141,89],21,.92)
 +petal([188,117,222,84,250,67],[199,51,178,107],19,.87)
 +petal([115,104,124,69,109,62],[158,65,159,96],18,1)
 +petal([170,126,192,86,213,71],[155,77,160,110],18,.87);
 return plate(leaves+edge('M152 111Q160 125 150 156L158 158Q167 132 160 112Z',honey,.85,1,black)
 +edge('M153 154 Q161 129 157 115M156 154Q164 129 160 114',bronze,1)
 +bloom+stamens+stigmas+front
 +silk([151,156,198,118,264,137,305,102],[151,156,227,136,280,150,305,102],7,1.02)
 +silk([156,157,140,130,84,99,35,117],[156,157,118,144,104,107,35,117],6,.9));
}
// Cedar rosettes follow the slope of the bark. Scales overlap from crown to stem.
function cedar(){
 const bark=[36,133,94,103,221,49,296,39];
 const branches=edge(shape(bark,[36,133,104,114,230,53,296,39]),gold,1,1,'#402109')
  +edge(rep(8,(i,t)=>seg(between(bark,[36,133,104,114,230,53,296,39],t),.02+random()*.29,.51+random()*.49)),honey,.48,.84)
  +edge('M97 105Q108 64 157 38M96 104Q102 67 147 41M90 109Q84 85 59 64M194 68Q235 87 278 75M142 88Q149 113 120 122M226 56Q252 62 283 102',gold,1.4);
 function needles(x,y,angle,s){
  const blades=[[],[],[]];
  for(let i=0;i<20;i++){
    const theta=(-1.21+i*.126)+(random()-.5)*.25, len=20+17*random();
    const ax=Math.sin(theta)*len,ay=-Math.cos(theta)*len;
    const bx=ax*.39+random()*3, by=ay*.51+3;
    blades[i%3].push(arc([0,0],[bx,by],[ax,ay])+'Q'+dot([bx+Math.cos(theta)*2.1,by+Math.sin(theta)*2.1])+' 0 0Z');
  }
  return group(pose(x,y,angle,s),blades.map((str,i)=>ink(str.join(''),[bronze,gold,light][i],.83)).join('')+
   edge('M-4 -8Q-2 3 3 0L7 -8Q1 -2 -4 -8Z',gold,.71,1,black));
 }
 const fronds=[[140,104,168,1.14],[166,83,132,1.16],[278,98,118,1.1],[260,83,116,1.04],[83,108,-65,1.34],[66,78,-43,1.21],[104,78,-31,1.37],[121,61,-9,1.28],[146,46,9,.99],[141,87,16,1.4],[178,76,5,1.04],[204,60,24,1.26],[243,51,51,1.14],[273,43,63,1.03],[267,74,107,.94],[239,76,118,.91],[116,99,125,1.13],[79,115,146,1.08],[56,126,-87,.91]].map(v=>needles(...v)).join('');
 const cone='M-1 0C-22 1 -38 46 -33 69C-30 88 -13 94 0 97C13 96 29 90 33 69C38 46 20 1 -1 0Z';
 let scales='';
 for(let i=0;i<9;i++){
   let w=[9,16,22,26,29,32,32,29,20][i],y=[7,16,26,36,47,58,69,79,88][i],k=[2,3,4,5,4,5,4,5,4][i];
   scales+=rep(k,(j,t)=>{
     const x=w*(2*t-1),s=(1.1-.51*Math.abs(2*t-1))*(i<2?.74:1);
     let ridge='M-11 3Q-11 -7 -2 -9Q4 -11 11 -2L13 6Q4 15 -11 7Z';
     return group(pose(n(x),n(y-x*x*.005),n(-x*.8),n(s)),
       edge(ridge,gold,.92,1,'#251507')
       +edge('M-10 0Q-6 -9 3 -8Q9 -6 11 -2M-8 2Q-2 -2 8 -1M-11 3Q-6 7 9 4',light,.91)
       +edge('M-8 -1L-4 -5M-7 1L-2 -5M-4 0L1 -6M0 0L4 -5M2 1L6 -4M5 0L8 -3M-6 4L-3 1M-3 5L0 1M1 6L4 1M5 6L9 2',gold,.68,.92)
       +ink('M-9 3Q4 5 10 2Q5 8 -9 3Z',gold,.83));
   });
 }
 return plate(group(pose(10,7,0,.93),branches+fronds+group(pose(194,153,-165),edge(cone,gold,1.3,1,black)+clipped(cone,scales)
 +edge('M-26 27Q-39 56 -30 79M-22 19Q-9 0 1 1M21 19Q25 27 29 38',light,1.28))));
}
function seed(x,y,r,s=1){
 return group(pose(x,y,r,s),edge('M-7 0Q-8 -4 -3 -5L3 -6Q7 -5 7 0Q6 6 -2 5L-6 3Z',gold,.85,1,'#321c0e')
  +edge('M-6 1Q-6 -4 -1 -4L2 -5M-4 0L0 -3M-3 2L1 -1M0 3L5 -3M3 3L6 0',honey,.79)+ink('M-5 -1Q-3 -5 2 -4L-1 -2Z',light));
}
function cardamom(){
 function pod(x,y,r,s,opened=false){
   const top=[-52,0,-36,-18,14,-38,49,-5],bot=[-52,0,-36,23,21,36,49,-5];
   let fruit=silk(top,bot,25,.93,'#321c0b')
    +edge('M46 -8L56 -4L49 -1L45 -3M47 -5L60 -1M-47 -3Q-54 2 -58 -2L-54 2L-46 4',gold,1.2,1,black)
    +edge(rep(5,(i,t)=>stroke(between(top,bot,t))),bronze,2.39,.66)
    +edge(rep(6,(i,t)=>seg(between(top,bot,t-.025),.05,.95)),light,1.01)
    +edge(rep(42,(i,t)=>line(bez(bot,t),bez(between(bot,top,.28),t*.99))),gold,.49,.7);
   if(opened){
    fruit+=edge(shape(between(top,bot,.19),between(top,bot,.86)),gold,.78,1,'#120c08')
     +rep(6,i=>seed(-31+i*12,-4+Math.sin(i*4)*2,30-i*12,.92))
     +rep(5,i=>seed(-24+i*12,6+Math.cos(i*3)*1.4,24-i*15,.83))
     +silk([-52,0,-35,-25,27,-40,49,-5],[-52,0,-25,-10,22,-22,49,-5],11,1,'#45270f')
     +silk([-52,0,-34,16,25,13,49,-5],[-52,0,-22,27,20,37,49,-5],12,.82,'#45270f');
   }
   return group(pose(x,y,r,s),fruit);
 }
 return plate(silk([61,119,103,67,188,31,283,36],[61,119,118,77,181,49,283,36],12,.88)
 +silk([86,128,126,91,232,98,297,59],[86,128,182,113,261,116,297,59],13,.94)
 +pod(123,61,-38,1.13)+pod(185,77,-21,1.02)+pod(91,100,46,1.15)+pod(167,112,18,1.28,true)
 +[[239,116,14],[250,132,-22],[261,108,56],[228,143,-37],[283,120,19],[97,149,6,.88],[69,141,10,.76],[256,119,32,.71]].map(z=>seed(...z)).join(''));
}
// Long curved vanilla beans and an orchid with a folded lip. A translucent
// multi-faceted amber shard is picked out in the same line weights.
function vanilla(){
 function bean(a,b){
  const tip=a.slice(-2);
  return edge(shape(a,b),gold,.94,1,'#301705')
   +edge(rep(6,(i,t)=>stroke(between(a,b,t))),bronze,.59,.98)
   +edge(rep(29,(i,t)=>line(bez(a,t),bez(between(a,b,.5),t+.011))),gold,.43,.77)
   +edge(stroke(between(a,b,.79))+seg(a,.68,.96),light,.8)
   +edge(arc(tip,[tip[0]-7,tip[1]-1],[tip[0]-6,tip[1]-7]),gold,1.28);
 }
 const beans=bean([246,47,198,126,91,150,32,91],[246,47,220,127,69,167,32,91])
  +bean([243,57,180,99,81,127,51,67],[243,57,199,105,69,144,51,67])
  +bean([222,53,217,110,127,164,69,135],[222,53,218,121,113,178,69,135])
  +bean([239,70,256,114,152,158,122,151],[239,70,255,125,169,166,122,151]);
 const flower=group(pose(207,70,-9),
   silk([0,2,-27,-14,-14,-50,1,-60],[0,2,22,-20,16,-42,1,-60],17,1.07)
   +silk([0,0,-29,-10,-59,20,-65,48],[0,0,-12,38,-47,40,-65,48],18,1.08)
   +silk([0,0,21,-6,55,16,61,58],[0,0,1,35,44,45,61,58],18,1.08)
   +silk([0,1,-21,-40,-69,-17,-81,-41],[0,1,-36,25,-68,-11,-81,-41],26,1.27,'#44240a')
   +silk([0,1,23,-45,54,-12,85,-36],[0,1,49,29,76,-12,85,-36],26,1.27,'#44240a')
   +edge('M-9 -5Q-22 1 -14 15Q-12 19 -23 27Q-23 40 -13 36Q-6 46 -3 40Q8 52 13 39Q29 44 24 29C17 17 16 31 17 6Q10 -14 -9 -5Z',honey,1.13,1,'#54240a')
   +edge(rep(24,(i,t)=>arc([0,4],[-16+31*t,17],[-21+42*t,31+random()*6])),gold,.64,.87)
   +edge('M-15 8Q-4 -6 11 4L15 10Q3 37 -15 8Z',gold,.9,1,black)
   +edge('M-12 10Q-2 24 12 10M-15 16Q0 33 15 18M-16 24Q3 37 14 26',light,.78)
   +edge('M-4 12Q-15 -3 -1 -7Q12 -3 5 11Q3 16 -4 12Z',light,1,1,'#e6a541')
   +edge('M-2 10Q-6 1 0 -4M1 11Q5 3 2 -4',rust,.8));
 const gem=group(pose(261,126,-13),edge('M-27 -2L-17 -18L6 -24L28 -9L34 9L18 22L-7 23L-24 15Z',honey,1.15,1,'#592400')
  +ink('M-17 -18L-12 -8L13 -13L6 -24Z','#ffad41',.65)+ink('M-27 -2L-12 -8L-19 7Z',light,.78)
  +ink('M-19 7L-12 -8L13 -13L21 0L7 13L-5 15Z','#b5530c')
  +ink('M-7 23L-5 15L21 0L18 22Z','#ed8118',.76)
  +ink('M21 0L28 -9L34 9Z','#f8b248')
  +ink('M-12 -8L13 -13L-8 -3L-19 7Z',light,.83)
  +edge('M-17 -18L-12 -8L-27 -2M6 -24L13 -13L28 -9L21 0L34 9L7 13L18 22L21 0L13 -13L-12 -8L-19 7L-5 15L7 13L21 0M-7 23L-5 15M-19 7L-24 15',honey,.9)
  +edge(rep(8,(i,t)=>line([-10+20*t,-4-5*t],[-17+12*t,7+6*t])),gold,.62,.78)
  +edge('M-25 -3L-17 -18L6 -24M-12 -8L12 -13M18 22L31 11',light,1.24)+edge(rep(6,(i,t)=>line([-10+21*t,-11-5*t],[-15+19*t,-17-5*t])+line([0+16*t,21],[8+11*t,13-8*t])+line([14+5*t,-11+9*t],[24+3*t,-10])),gold,.66,.93));
 return plate(beans+flower+gem);
}
export const art=[citron(),crocus(),cedar(),cardamom(),vanilla(),rind(false),rind(true)];


// A bergamot cross-section and a pair of mandarin segments.
function rind(orange){
 const flesh=orange?'#ef8a2e':'#dec764';
 const twig=leaf([162,79,118,77,100,8,23,35],[162,79,92,114,75,67,23,35])+
 leaf([171,96,211,54,232,3,314,33],[171,96,236,99,287,43,314,33]);
 const slice=edge(bdot(0,0,65),gold,1.3,1,'#241306')+edge(bdot(0,0,60)+bdot(0,0,56),light,1.1)+
 rep(10,j=>group('rotate('+36*j+')',edge('M7 0Q3 0 8 -3L49 -15Q55 -15 54 0Q55 15 49 15L8 3Z',flesh,1.15,1,'#3b200b')+
 edge(rep(16,(k,t)=>line([12+random()*14,(t-.5)*6],[50-random()*10,(t-.5)*23])),honey,.68,.77)));
 const segment=edge('M-72 0C-52 88 54 88 72 0Q0 -12 -72 0Z',light,1.55,1,'#391c0a')+
 edge(rep(54,(i,t)=>arc([(t-.5)*139,-3],[30*(t-.5),55*Math.sin(t*3.14)],[(t-.5)*126,10+49*Math.sin(t*3.14)**.79])),flesh,1.15,.82);
 return plate(twig+(orange?group(pose(142,64,-28),segment)+group(pose(212,80,23),segment):group(pose(165,88,-13),slice)));
}
