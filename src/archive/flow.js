import * as T from 'three';
// Motion in CSS pixels, Y up. Ribbon recovery and the picked up grains use
// separate channels. Time is in seconds, travel in normalised CSS pixels.
function stroke(){
 let nx,ny,dx,dy,unit,tex,map,motion,reduced;
 const count=1024,table=new Float32Array(count*2*4);
 const path=new T.DataTexture(table,count,2,T.RGBAFormat,T.FloatType);
 const data={flow:{value:null},pathLUT:{value:path},live:{value:0}};
 let samples=[],last=-10,lastPos=null,previous=-1,total=0,epoch=0;
 function resize(w,h){
   unit=Math.max(.56,Math.min(w/1000,h*.00135,1.45));
   if(w/h<1.15)unit*=.83;
   nx=Math.ceil(w/(unit*7.8))+1;ny=Math.ceil(h/(unit*7.8))+1;
   dx=w/(nx-1);dy=h/(ny-1);
   map=new Float32Array(nx*ny*4);motion=new Float32Array(nx*ny*3);
   tex?.dispose();tex=new T.DataTexture(map,nx,ny,T.RGBAFormat,T.FloatType);
   data.flow.value=tex;reset()
 }
 function reset(){
   map.fill(0);motion.fill(0);samples=[];lastPos=null;last=-10;data.live.value=0;
   tex.needsUpdate=true;previous=-1;total=0;epoch=0
 }
 function impulse(x,y,ax,ay,ds,dt,at){
   const radius=53*unit,R=radius*1.92;
   const l=Math.max(0,Math.ceil((x-R)/dx)),r=Math.min(nx-1,Math.floor((x+R)/dx));
   const b=Math.max(0,Math.ceil((y-R)/dy)),t=Math.min(ny-1,Math.floor((y+R)/dy));
   const speed=ds/(Math.max(dt,.00001)*unit);
   const force=(.48+.64*(1-Math.exp(-Math.min(speed,870)/440)))*(reduced?.55:1);
   for(let j=b;j<=t;j++)for(let i=l;i<=r;i++){
     const u=(i*dx-x)/radius,v=(j*dy-y)/radius,q=u*u+v*v;
     if(q>3.65)continue;
     const side=ax*v-ay*u,along=ax*u+ay*v;
     const influence=force*ds*(Math.exp(-q*1.13)-.016);
     const split=1.01*Math.tanh(side*5.4);
     const pull=.43*Math.exp(-side*side*2.2);
     const p=j*nx+i,k=4*p,g=p*3;
     const sx=influence*(ax*pull-ay*split),sy=influence*(ay*pull+ax*split);
     const atten=1/(1+(map[k]*map[k]+map[k+1]*map[k+1])/(radius*radius*3.5));
     map[k]+=sx*.73*atten;map[k+1]+=sy*.73*atten;
     motion[g]+=sx*2.95*atten;motion[g+1]+=sy*2.95*atten;
     // Only pick grains up as the crossing passes them. The longitudinal
     // envelope is much narrower than the lateral displacement field.
     if(along>.12||along<-.52||Math.abs(side)>1.6)continue;
     const a=1-Math.exp(-force*ds*6.7/radius*Math.exp(-side*side*1.47-32*(along+.12)**2));
     const old=map[k+2],strength=old+(1-old)*a;
     // Store the weighted contact time. A second passage on the same
     // gesture must not rewind grains already following its first bend.
     const keep=old*Math.max(0,1-a*(1-Math.min(1,old*1.65)));
     map[k+3]=map[k+3]*(old>0?keep/old:0)+(strength-keep)*(at-epoch);
     map[k+2]=strength;
     motion[g+2]*=1-a;
   }
 }
 function move(x,y,t,begin=false){
   if(begin||!lastPos){
     if(samples.length){
       // A pen lift or re-entry starts a new path. No interpolation
       // across the discontinuity. The displaced ribbon keeps relaxing.
       for(let j=2;j<map.length;j+=4){map[j]=map[j+1]=0;motion[(j-2)/4*3+2]=0}
     }
     lastPos={x,y,t,s:0};epoch=t;total=0;samples=[lastPos];return
   }
   const a=lastPos,ux=x-a.x,uy=y-a.y,L=Math.hypot(ux,uy);
   if(L<.05)return;
   const before=Math.max(a.t,t-.05);
   if(before>a.t+.001)samples.push({...a,t:before});
   const n=Math.ceil(L/(5.5*unit));
   for(let k=0;k<n;k++){
     const f=(k+.5)/n;
     impulse(a.x+ux*f,a.y+uy*f,ux/L,uy/L,L/n,(t-before)/n,before+(t-before)*f)
   }
   total+=L/unit;lastPos={x,y,t,s:total};last=t;samples.push(lastPos);data.live.value=1
 }
 function lookup(t){
   // Row zero maps elapsed time to distance. Row one maps distance back to
   // a point on the actual gesture. Both rows use linear interpolation.
   let j=samples.length-1;
   for(let i=0;i<256;i++){
     const when=t-i/120;
     while(j>0&&samples[j].t>when)j--;
     const a=samples[j],b=samples[j+1]||a,f=Math.min(1,Math.max(0,(when-a.t)/Math.max(1e-6,b.t-a.t)));
     table[i*4]=total-a.s-(b.s-a.s)*f;
   }
   table[1]=t-epoch;table[2]=total;
   j=samples.length-1;
   for(let i=0;i<count;i++){
     const at=total-6*i;
     while(j>0&&samples[j].s>at)j--;
     const a=samples[j],b=samples[j+1]||a,p=Math.min(1,Math.max(0,(at-a.s)/Math.max(1e-6,b.s-a.s)));
     const k=(count+i)*4;
     table[k]=a.x+(b.x-a.x)*p;table[k+1]=a.y+(b.y-a.y)*p;
     if(j===0&&at<=0){
       if(i<count-1){table[k+4]=a.x;table[k+5]=a.y}
       break
     }
   }
   path.needsUpdate=true;
   while(samples.length>2&&samples[1].t<t-2.2)samples.shift();
 }
 function tick(t,quiet=false){
   const dt=previous<0?0:Math.max(0,t-previous);previous=t;reduced=quiet;
   if(!data.live.value)return;
   if(t-last>(quiet?1.35:3.6)){reset();return}
   const rates=quiet?[8,8,10]:[3.02,3.02,3.55],decay=rates.map(s=>Math.exp(-s*dt));
   for(let k=0,g=0;k<map.length;k+=4,g+=3){
     if(map[k+2]===0&&map[k]===0&&map[k+1]===0)continue;
     const old=map[k+2];
     for(let j=0;j<3;j++){
       const x=map[k+j],v=motion[g+j],a=rates[j],e=decay[j],p=(v+a*x)*dt;
       map[k+j]=(x+p)*e;motion[g+j]=(v-p*a)*e;
     }
     if(old>0)map[k+3]*=map[k+2]/old
   }
   tex.needsUpdate=true;lookup(t)
 }
 return {resize,reset,move,tick,data,table,get active(){return data.live.value>0}}
}

// Independent histories for a pass, its return, and a subsequent pass.
// No data is reprojected onto a new direction when the pointer turns.
export function field(){
 const tracks=[stroke(),stroke(),stroke()];
 const pixels=new Float32Array(1024*6*4);
 const path=new T.DataTexture(pixels,1024,6,T.RGBAFormat,T.FloatType);
 const mask=new T.Vector3();
 const data={flowA:tracks[0].data.flow,flowB:tracks[1].data.flow,flowC:tracks[2].data.flow,
   pathLUT:{value:path},live:{value:0},mask:{value:mask}};
 let slot=-1,origin=null,ux=0,uy=0,dist=0,scale=1;
 function reset(){for(const line of tracks)line.reset();origin=null;slot=-1;mask.set(0,0,0);data.live.value=0}
 function resize(w,h){
   for(const l of tracks)l.resize(w,h);
   scale=Math.max(.56,Math.min(w/1000,h*.00135,1.45))*(w/h<1.15?.83:1);
   reset()
 }
 function begin(x,y,t){
   slot=(slot+1)%3;
   const s=tracks[slot];s.reset();s.move(x,y,t,true);
   origin={x,y,t};ux=uy=dist=0
 }
 function move(x,y,t,fresh){
   if(fresh||!origin){origin={x,y,t,start:true};return}
   const a=origin,dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy);
   if(d<.25)return;
   const nx=dx/d,ny=dy/d;
   if(a.start||t-a.t>.16||slot<0||!tracks[slot].active||
     (dist>34*scale && ux*nx+uy*ny<-.40 && d>=1.5*scale)){
     if(t-a.t>.16&&d>130*scale){origin={x,y,t,start:true};return}
     begin(a.x,a.y,Math.max(a.t,t-.05))
   }
   const f=dist<.01?1:1-Math.exp(-d/(28*scale));
   ux+=(nx-ux)*f;uy+=(ny-uy)*f;
   const norm=Math.max(.001,Math.hypot(ux,uy));ux/=norm;uy/=norm;dist+=d;
   tracks[slot].move(x,y,t);origin={x,y,t}
 }
 function tick(t,quiet){
   let alive=false;
   for(let i=0;i<3;i++){
     const s=tracks[i];s.tick(t,quiet);
     mask.setComponent(i,s.active?1:0);
     if(s.active){pixels.set(s.table,i*8192);alive=true}
   }
   if(alive)path.needsUpdate=true;
   data.live.value=alive?1:0;
 }
 return {data,resize,move,tick,reset,end(){origin=null},get active(){return data.live.value>0}}
}
