import {art} from './notes.js';
import * as T from 'three';
// The ink of every engraving supplies destinations, not a textured plane.
// Stable point identities allow an interrupted hover to turn back mid-flight.
const vertexShader=`
 uniform float time,travel,ratio,span,side;
 uniform vec2 knot,screenSize;
 varying vec3 lit;
 void main(){
   float phase=fract(position.z*43.779);
   float wind=fract(position.z*110.27)-.5;
   float k=smoothstep(.0,.74,travel-phase*.25);
   float lift=side*(.51+position.y*.5*side);
   float swirl=sin(k*3.14159);
   vec2 d=vec2(position.x,lift)*k;
   d.x+=swirl*(.54*wind+.064*sin(phase*6.28+k*5.))+.14*wind*(1.-k);
   d.y+=swirl*.19*wind+(.009*sin(time*1.51+phase*6.28)+.018*wind)*(1.-k);
   d+=.004*vec2(sin(5.*position.y+time),cos(time+3.*position.x))*k;
   gl_Position=vec4(knot+d*span*2./screenSize,0.,1.);
   gl_PointSize=max(1.2,(1.16+phase*.85)*ratio*span/222.);
   float flux=smoothstep(0.,.24,k)*(.45+.47*phase)*(.56+.41*k)*(.88+.12*sin(time*1.92+position.z*53.));
   lit=mix(vec3(.76,.33,.083),vec3(1.,.827,.535),smoothstep(.23,1.,position.z))*flux;
 }`;
const fragmentShader=`
 varying vec3 lit;
 void main(){
   vec2 p=2.*gl_PointCoord-1.;
   float alpha=max(0.,1.-dot(p,p));
   gl_FragColor=vec4(lit*alpha,alpha);
 }`;
function sample(svg){
 const image=new Image();
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ','<svg width="510" height="255" '));
 return image.decode().then(()=>{
   const c=document.createElement('canvas');c.width=510;c.height=255;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(image,0,0,510,255);
   const pixels=ctx.getImageData(0,0,510,255).data,values=[];
   let seed=778;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(let i=0;i<pixels.length;i+=4){
     const w=pixels[i]*pixels[i+3]/65025;
     if(w>.17 && rand()<w+.18)values.push(i);
   }
   const count=Math.min(13400,values.length),a=new Float32Array(count*3);
   for(let i=0;i<count;i++){
      const j=i+Math.floor(rand()*(values.length-i)),idx=values[j];values[j]=values[i];
      a[3*i]=(idx/4%510+.5)/510-.5;
      a[3*i+1]=.5-(Math.floor(idx/2040)+.5)/255;
      a[3*i+2]=pixels[idx]*pixels[idx+3]/65026*.88+.12*rand();
   }
   return a
 })
}
export function botanical(scene){
 const patterns=[],g=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(13400*3),3).setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',a);g.setDrawRange(0,1);
 const u={time:{value:0},ratio:{value:1},span:{value:1},knot:{value:new T.Vector2()},screenSize:{value:new T.Vector2(1,1)},side:{value:1},travel:{value:0}};
 const m=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneMinusDstColorFactor,blendDst:T.OneFactor});
 const points=new T.Points(g,m);points.name='Ink';points.renderOrder=1001;points.frustumCulled=false;
 scene.add(points);
 let prev=-1,current=-1,flight=0;
 const load=i=>{if(i>=5)return;sample(art[i]).then(buf=>patterns[i]=buf).catch(()=>{}).finally(()=>setTimeout(()=>load(i+1),30))};
 setTimeout(()=>load(0),40);
 return (item,time,nodes,width,height,ratio,frozen,warm)=>{
   const last=prev,dt=last<0?0:Math.max(0,Math.min(.08,time-last));prev=time;
   if(width/height<1.15||!patterns[item])item=-1;
   if(frozen){item=-1;flight=0}
   if(current!==item&&item>=0){
     current=item;flight=0;const samples=patterns[item];
     a.array.set(samples);a.needsUpdate=true;g.setDrawRange(0,samples.length/3);
   }
   flight=T.MathUtils.clamp(flight+dt*(item<0?-3.8:1.62),0,1);
   if(!flight&&item<0)current=-1;
   points.visible=warm||current>=0;
   if(!points.visible)return;
   u.time.value=time;u.ratio.value=ratio;u.span.value=Math.min(width*.169,height*.30,328);
   u.knot.value.copy(nodes[Math.max(current,0)]);u.screenSize.value.set(width,height);
   u.side.value=current%2===0?1:-1;u.travel.value=flight;
 }
}
