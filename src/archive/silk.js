import {summer} from './season.js';
import * as T from 'three';

// The finest grains stay in the air longer than the bulk of the ribbon.
// Record points along the actual post-contact stroke at even distances.
// Earlier samples never teleport to a newly selected cursor position.
const vert=`
attribute vec4 stroke;
attribute vec4 path;
attribute vec4 seed;
uniform vec2 viewport;
uniform float pixel,unit,now,travel,reach;
varying vec3 energy;
varying float lens;
void main(){
 float age=now-path.x;
 float back=(travel-path.z);
 if(path.y<.001||age>2.3||back>850.){
   gl_Position=vec4(3.,3.,0.,1.);gl_PointSize=1.;return;
 }
 float phase=seed.y*6.28318;
 float life=(.71+.66*seed.x)*pow(reach,.7);
 float u=age/life;
 float fade=(1.-smoothstep(.08,1.,u))*(1.-smoothstep(160.,432.,back/reach));
 float grain=seed.w;
 vec2 along=stroke.zw, normal=vec2(-along.y,along.x);
 float width=3.1+9.*smoothstep(0.,.30,age)+14.*age+min(9.,back*.033);
 float spin=path.z*.025-3.1*age+floor(seed.z*3.)*2.094;
 float swirl=sin(spin)*.5+.23*sin(spin*1.83+seed.x);
 float fuzz=.53+seed.x*.65;
 float lateral=width*(swirl+position.x*fuzz+sin(phase+2.*age)*age*.75);
 float forward=position.y*width*.45+min(.52*back,(.45+seed.z)*min(19.,path.w*.041)*(1.-exp(-age*6.)));
 vec2 pos=stroke.xy+unit*(along*forward+normal*lateral+vec2(0.,age*age*(20.+13.*seed.y)));
 vec2 ndc=pos*2./viewport-1.;
 gl_Position=vec4(ndc,0.,1.);
 lens=smoothstep(.984,.999,grain);
 float glow=1.-smoothstep(.015,.090,grain);
 float size=1.34+2.25*pow(grain,4.)+lens*(2.8+3.35*seed.y)+glow*(11.+10.*seed.z);
 float diameter=unit*pixel*size;
 gl_PointSize=max(1.6,diameter);
 float sub=diameter/gl_PointSize;
 float power=(.09+.84*pow(grain,3.))*(.72+.28*cos(phase+4.*now));
 power=mix(power,.012,glow);
 float amount=path.y*fade*sub*sub;
 energy=mix(vec3(1.,.44,.128),vec3(1.,.83,.565),seed.x*seed.x)*power*amount;
 lens*=amount;
}`;
const frag=`
uniform float summer;
varying vec3 energy;
varying float lens;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float r=dot(q,q);
 float glow=max(1.-r,0.);
 vec3 col=energy*glow*glow;
 if(lens>.001){
   vec2 key=q+vec2(.43,.48);
   float rim=exp(-62.*(r-.61)*(r-.61));
   float glint=exp(-22.*dot(key,key));
   col+=lens*vec3(1.,.84,.60)*(.23*rim+.76*glint)*(1.-smoothstep(.74,1.,r));
 }
 gl_FragColor=summer>.5?vec4(.055,.417,.442,min(.9,col.r*2.)):vec4(col,col.r);
}`;

export function plume(scene){
 const batch=34,N=320*batch,geo=new T.BufferGeometry();
 function attr(key,num,dynamic=false){
   const a=new T.BufferAttribute(new Float32Array(N*num),num);
   if(dynamic)a.setUsage(T.DynamicDrawUsage);
   geo.setAttribute(key,a);return a
 }
 const pos=attr('position',3),seed=attr('seed',4),line=attr('stroke',4,true),meta=attr('path',4,true);
 let r=18743;
 function rand(){r=Math.imul(1664525,r)+1013904223|0;return (r>>>0)/4294967296}
 for(let j=0;j<N;j++){
   const a=rand()*Math.PI*2,l=Math.sqrt(-2*Math.log(.0001+rand()*.9999))*(.31+.49*rand());
   pos.setXYZ(j,l*Math.cos(a),l*Math.sin(a),0);seed.setXYZW(j,rand(),rand(),rand(),rand())
 }
 const uniforms={summer,viewport:{value:new T.Vector2()},unit:{value:1},pixel:{value:1},now:{value:0},travel:{value:0},reach:{value:1}};
 const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false,transparent:true,
    blending:T.CustomBlending,blendSrc:T.OneMinusDstColorFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation,toneMapped:false});
 const layer=new T.Points(geo,mat);
 layer.frustumCulled=false;layer.renderOrder=1002;layer.visible=false;scene.add(layer);
 let curve=[],unit=1,spacing=4.25,carry=0,total=0,index=0,last=null,remain=0,touched=-10,used=-10,dirty=false;
 function reset(){
   layer.visible=false;used=touched=-10;total=remain=index=carry=0;last=null;meta.array.fill(0);dirty=true
 }
 function resize(w,h,dpr,knots){
   reset();const portrait=w/h<1.15;
   unit=Math.max(.56,Math.min(w/1000,h*.00135,1.45))*(portrait?.83:1);
   uniforms.unit.value=unit;uniforms.viewport.value.set(w,h);uniforms.pixel.value=dpr;
   curve=[];
   const P=knots.map(p=>new T.Vector2((p.x+1)*w*.5,(p.y+1)*h*.5));
   for(let j=0;j<=600;j++){
     const s=j*.01-1,i=Math.max(0,Math.min(3,Math.floor(s))),u=Math.max(0,Math.min(1,s-i));
     const b=P[i],c=P[i+1],a=P[i-1]||b.clone().multiplyScalar(2).sub(c),d=P[i+2]||c.clone().multiplyScalar(2).sub(b);
     const start=b.clone().lerp(c,u*u*(3-2*u));
     start.addScaledVector(c.clone().sub(a),.5*u*(1-u)*(1-u));
     start.addScaledVector(d.clone().sub(b),-.5*u*u*(1-u));
     start.addScaledVector(c.clone().sub(b),s-Math.max(0,Math.min(4,s)));
     curve.push(start)
   }
 }
 function pickup(x,y){
   let best=1e15;
   for(let j=0;j<curve.length;j++){
     const p=curve[j],u=x-p.x,v=y-p.y;best=Math.min(best,u*u+v*v)
   }
   return 1-T.MathUtils.smoothstep(Math.sqrt(best)/unit,9,34)
 }
 function emit(x,y,dx,dy,at,strength,speed){
   for(let j=0;j<batch;j++){
     const k=index++%N;
     const jitter=(seed.getY(k)-.5)*spacing*unit;
     line.setXYZW(k,x+jitter*dx,y+jitter*dy,dx,dy);
     meta.setXYZW(k,at,strength,total,speed)
   }
   dirty=true;used=at
 }
 function move(x,y,t,begin=false){
   if(begin||!last||t-last.t>.36){
     if(begin||!last||Math.hypot(x-last.x,y-last.y)>unit*85)carry=remain=0;
     last={x,y,t};return
   }
   const length=Math.hypot(x-last.x,y-last.y);if(length<.12)return;
   const dx=(x-last.x)/length,dy=(y-last.y)/length;
   const dur=Math.min(.10,Math.max(.001,t-last.t));
   const speed=Math.min(2300,length/unit/dur);
   let travelled=0;
   while(travelled<length-1e-6){
     const ds=Math.min((spacing-remain)*unit,length-travelled);
     travelled+=ds;remain+=ds/unit;total+=ds/unit;
     if(remain<spacing-1e-5)break;
     remain=0;
     const X=last.x+dx*travelled,Y=last.y+dy*travelled,at=t-dur*(1-travelled/length);
     const c=pickup(X,Y);
     if(c>.18)touched=at;
     carry=carry*Math.exp(-spacing/(764*uniforms.reach.value))+(1-carry)*(1-Math.exp(-c*spacing/21));
     const strength=carry*(1-T.MathUtils.smoothstep((at-touched)/uniforms.reach.value,1.04,2.28));
     if(strength>.015)emit(X,Y,dx,dy,at,strength*.82,speed)
   }
   last={x,y,t}
 }
 function tick(t){
   mat.blendSrc=summer.value?T.SrcAlphaFactor:T.OneMinusDstColorFactor;
   mat.blendDst=summer.value?T.OneMinusSrcAlphaFactor:T.OneFactor;
   uniforms.now.value=t;uniforms.travel.value=total;
   if(dirty){line.needsUpdate=meta.needsUpdate=true;dirty=false}
   layer.visible=t-used<2.3
 }
 return {move,tick,resize,reset,adjust(k){uniforms.reach.value=k},end(){last=null;carry=remain=0}}
}
