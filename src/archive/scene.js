import {readLevel} from './level';
import {wakeField} from './wake.js';
import {createMolecule} from './molecule.js';
import {reservoir} from './tide.js';
import {summer,daylight} from './season.js';
import * as T from 'three';
import {flacon} from './flacon.js';
import {createMist} from './mist.js';
const smooth=(a,b,x)=>{const s=Math.min(1,Math.max(0,(x-a)/(b-a)));return s*s*(3-2*s)};
const mix=(a,b,k)=>a+(b-a)*k;
const bgVert=`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(v,.9999,1.);}`;
const bgFrag=`
varying vec2 v;
uniform vec2 foot;
uniform float asp, mag, fade, idle, veil, route, inhale, age;
uniform sampler2D ribbon,sunlight;
uniform float summer;
uniform vec3 daylight;
vec3 diffuse(vec2 uv,vec2 radius){
 vec3 col=texture2D(ribbon,uv).rgb*.09;
 for(int i=1;i<=22;i++){
  float a=float(i)*2.39996;
  vec2 delta=vec2(cos(a),sin(a))*sqrt(float(i)/22.);
  col+=texture2D(ribbon,uv+radius*delta).rgb*(1.-float(i)/27.)*.072;
 }
 return col;
}
float beam(float d,float w){return exp(-d*d/(w*w));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z)-.5;}
void main(){
 vec2 p=vec2((v.x-foot.x)*asp,v.y-foot.y)/mag;
 float y=p.y,x=p.x;
 float grain=hash(gl_FragCoord.xy);
 vec3 gold=vec3(1.,.547,.187),gray=vec3(.97,.95,.935);
 vec3 col=vec3(.021,.021,.023)+grain*.009;
 float s=hash(vec2(floor(gl_FragCoord.x*.025),gl_FragCoord.y))*.17;
 float glow=beam(x+.095,.66)*beam(y-.39,.67);
 float table=beam(y,.064)*beam(x-.04,.79)*(1.+s);
 float occlusion=beam(y,.04)*beam(x,.428);
 float shimmer=beam(y+.07,.14)*smoothstep(-.012,.054,-y);
 float jitter=grain*(.004-.087*min(0.,y));
 float stripe=beam(x-.354+jitter,.021)+.4*beam(x+.27+jitter,.014)+.29*beam(x+.382+jitter,.054);
 vec3 world=gray*(.023*glow+.091*table-.081*occlusion+.173*shimmer*stripe);
 world+=gold*(beam(y,.026)*beam(x+.42,.22)*.047+shimmer*(.093*beam(x,.34)+.102*beam(x+.148+jitter,.038)));
 float contact=y+.09*sqrt(max(0.,1.-x*x*7.5));
 float pool=beam(x+.01,.384)*beam(contact,.025);
 world-=gray*.042*pool;
 world+=gold*(.097*beam(contact+.018,.051)*beam(x-.17,.069)+.068*beam(contact+.051,.129)*beam(x+.05,.285));
 world+=vec3(.021,.022,.025)*beam(x-.36,.43)*beam(y-.47,.41);
 col+=world*fade;
 col+=gold*(1.-fade)*.017*beam(v.y+.18,.32)*beam(v.x,.99);
 if(summer>.5){
   // Early morning studio. The caustic projection is baked once and
   // advected in two directions in the existing background pass.
   vec2 plane=vec2(v.x*.5*asp,.5+.5*v.y);
   float drift=age*.016;
   vec3 sand=vec3(.989,.918,.824);
   vec3 sky=mix(vec3(1.,.882,.778),vec3(.707,.851,.895),smoothstep(.27,1.03,plane.y));
   sky+=vec3(.048,.063,.052)*beam(plane.x+.36,.58);
   sky=mix(sky,vec3(.99,.775,.696),beam(plane.x+.78,.68)*beam(plane.y-.48,.36)*.83);
   sky=mix(sky,vec3(.48,.774,.801),beam(plane.x-.86,.70)*beam(plane.y-.42,.42)*.77);
   float radius=length(plane-vec2(-.36,.61));
   sky+=vec3(.123,.104,.046)*beam(radius,.35);
   float wash=plane.x+.68*plane.y+.26;
   float shade=.095*beam(wash,.11)+.044*beam(wash-.21,.04)+.077*beam(wash-.45,.09);
   sky-=vec3(1.,.81,.595)*shade*beam(plane.y-.82,.32);
   sky+=vec3(.042,.049,.052)*beam(wash-.14,.07);
   sky+=vec3(.037,.037,.03)*beam(plane.y-.36,.055);
   float beach=1.-smoothstep(.115,.393,plane.y);
   vec2 uv=vec2(plane.x*.73,plane.y*2.04)/(1.+.45*plane.y);
   float sun=texture2D(sunlight,uv+vec2(.49+drift,.14)).r;
   float water=texture2D(sunlight,vec2(-.74*uv.x,uv.y*.8)+vec2(.024,.58+drift*.63)).r;
   float caustic=(sun-.26)*(.56+.86*water)+(water-.28)*.43;
   vec3 floorColor=mix(sand,vec3(.761,.911,.9),smoothstep(-.2,.86,plane.x));
   floorColor+=vec3(.03,.017,.003)*beam(plane.x+.4,.66);
   floorColor+=vec3(.245,.249,.237)*caustic;
   sky=mix(sky,floorColor,beach*.93);
   sky+=vec3(.023,.04,.045)*caustic*beam(plane.x-.88,.37)*beam(plane.y-.6,.39);
   vec3 paper=mix(vec3(1.,.945,.88),vec3(.83,.926,.94),.5+.5*v.x);
   float base=beam(x,.437)*beam(contact+.076,.047);
   float shadow=beam(y+.09+.165*x,.105)*beam(x-.49,.65);
   float bounce=beam(y+.083,.16)*beam(x-.17,.25);
   float reflected=smoothstep(.01,.09,-y)*beam(x,.32)*beam(y+.17,.21);
   sky-=vec3(.218,.161,.15)*shadow;
   sky-=vec3(.32,.267,.2)*beam(x,.504)*beam(y+.079,.091);
   sky-=vec3(.43,.33,.3)*base;
   sky+=vec3(.11,.071,.012)*bounce;
   sky=mix(sky,vec3(1.,.533,.283),(.19+.12*sin(15.*x+caustic))*reflected);
   sky+=vec3(.152,.098,.045)*beam(y+.2,.048)*beam(x-.27,.25);
   vec3 airy=mix(paper,sky,.14)+grain*.013;
   col=mix(airy,sky,fade)+grain*.017;
 }
 if(daylight.x>.5){
   float sun=beam(v.x-daylight.z*.82,.89)*beam(v.y-.47,.94);
   vec3 honey=mix(vec3(1.,.49,.20),vec3(.99,.65,.39),smoothstep(-.6,.5,-daylight.z));
   if(summer>.5){
     col+=sun*vec3(.045,.023,.001);
     col=mix(col,honey,daylight.y*(.12+.32*sun));
   }else{
     col+=vec3(.013,.025,.049)*(.25+.75*sun);
     col+=honey*sun*.23*daylight.y;
   }
 }
 if(veil>0.){
   bool phone=asp<1.15;
   float drift=.024*sin(age*.3)+route*.082;
   vec2 uv=phone?vec2(.24+.24*v.x+drift*.24,(v.y-.5)*.52+.39):vec2(.375+.30*v.x+drift,.5+(v.y-.12)*.352);
   uv.y+=.027*sin(v.x*3.3+age*.32+route*2.);
   vec2 r=vec2(.029/asp,.029)*(1.+.34*inhale);
   vec3 trail=diffuse(uv,r);
   vec3 tail=diffuse(uv+vec2(.03,-.017),r*2.9);
   float vignette=phone?smoothstep(-.1,.48,v.y)*(1.-smoothstep(.75,1.,v.y)):1.-.84*smoothstep(-.35,.29,v.x);
   if(summer>.5)col=mix(col,vec3(.29,.684,.699),vignette*.5*veil*min(1.,length(trail+tail)));
   else col+=veil*(.14+.86*vignette)*(.64+.54*inhale)*(trail*.42+tail*.39)*vec3(1.,.815,.64);
 }
 gl_FragColor=vec4(col,1.);
}`;
const flareFrag=`
 varying vec2 v;uniform float aspect,pulse;
 void main(){
   vec2 q=v*vec2(aspect,1.);
   float r=length(q);
   float f=.58*exp(-r*33.)+.13*exp(-r*7.)+.037*exp(-r*3.4);
   f+=.26*exp(-abs(q.y)*145.-abs(q.x)*6.);
   gl_FragColor=vec4(vec3(1.,.747,.422)*f*pulse*(1.-smoothstep(.76,1.,max(abs(v.x),abs(v.y)))),0.);
 }`;
export function engine(perf,container,contextLost,relief,lightMap){
 const canvas=document.createElement("canvas");
 const ctx=canvas.getContext("webgl2",{alpha:false,antialias:true,powerPreference:'high-performance'});
 if(!ctx)throw new Error('WebGL2 unavailable');
 const renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true});
 const ext=ctx.getExtension("WEBGL_debug_renderer_info");
 perf.renderer=ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):ctx.getParameter(ctx.RENDERER);
 const software=/SwiftShader|llvmpipe|software/i.test(perf.renderer);
 const webkit=/AppleWebKit/i.test(navigator.userAgent)&&!/Chrome|Chromium|Edg\//i.test(navigator.userAgent);
 let failed=false;
 renderer.debug.onShaderError=(gl,p,v,f)=>{failed=true;console.error(gl.getShaderInfoLog(v),gl.getShaderInfoLog(f))};
 renderer.info.autoReset=false;
 const molecule=createMolecule(renderer),departing=createMolecule(renderer);
 const buffer=new T.WebGLRenderTarget(320,180,{depthBuffer:false});
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(31,1,.04,90);
 const {root,pump,emitter,common}=flacon(software,relief);
 scene.add(root);
 const source=new T.Vector3(),pointer=new T.Vector2(10,10),foot=new T.Vector3(),sweep=new T.Vector2();
 const sunlight=new T.Texture();
 sunlight.wrapS=sunlight.wrapT=T.RepeatWrapping;
 if(lightMap){sunlight.image=lightMap;sunlight.needsUpdate=true}
 const water=reservoir(common.swirl.value);
 const env={summer,daylight,sunlight:{value:sunlight},veil:{value:0},route:{value:0},inhale:{value:0},age:{value:0},ribbon:{value:buffer.texture},foot:{value:new T.Vector2()},mag:{value:1},asp:{value:1},fade:{value:1}};
 const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:env,vertexShader:bgVert,fragmentShader:bgFrag,depthWrite:false,depthTest:false}));
 bg.renderOrder=-10;bg.frustumCulled=false;scene.add(bg);
 const star={pulse:{value:0},aspect:{value:1},at:{value:new T.Vector2()}};
 const flare=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:star,transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,vertexShader:`varying vec2 v;uniform vec2 at;uniform float aspect;void main(){v=position.xy;gl_Position=vec4(at+v*.29,0.,1.);}`,fragmentShader:flareFrag}));
 flare.renderOrder=950;flare.frustumCulled=false;scene.add(flare);
 const trail=wakeField(scene,perf),mist=createMist(T,scene,trail.flow);let first=true;
 let width,height,quality,dpr,asp,size;
 const nodes=Array.from({length:5},()=>new T.Vector2());
 function level(n){
   quality=n;
   // Keep the bevel legible on standard and high-density screens. The existing
   // frame-time controller can still step down for the spray and particles.
   const target=Math.max(n===2?1.42:1,devicePixelRatio);
   dpr=Math.max(.65,Math.min(target,[software?.8:1,2.25,2.75][n],Math.sqrt([1400000,3200000,8400000][n]/(width*height))));
   // On WebKit the Windows compositor can detach the surface when the backing store resizes.
   if(webkit && perf.dpr)dpr=Math.sqrt(canvas.width*canvas.height/(width*height));
   else if(canvas.width!==Math.floor(width*dpr)||canvas.height!==Math.floor(height*dpr))renderer.setDrawingBufferSize(width,height,dpr);
   Object.assign(perf,{dpr,quality});
 }
 function resize(){
   width=innerWidth;height=innerHeight;asp=width/height;
   buffer.setSize(Math.round(230*asp),230);
   camera.aspect=env.asp.value=star.aspect.value=asp;
   size=Math.min(.636,asp*1.23);
   level(software?0:(webkit||(navigator.hardwareConcurrency||8)<=4?1:2));
   (asp<1.15?[[-.68,.21],[-.49,0],[-.62,-.21],[-.46,-.42],[-.64,-.63]]:[[-.77,-.18],[-.39,-.01],[-.02,-.29],[.38,-.09],[.76,-.22]]).forEach(([x,y],i)=>nodes[i].set(x,y));
   trail.resize(width,height,dpr,nodes);return nodes;
 }
 function frame(elapsed,time,dt,hover,inside,frozen,d={id:0,zoom:0,part:0,rx:0,ry:0,mobileY:180}){
   common.fillLevel.value=readLevel();renderer.info.reset();
   const t=elapsed<.32?elapsed*.5625:elapsed<1.24?.18+(elapsed-.32)*(.43/.92):.61+(elapsed-1.24)*(.47+.457*smooth(0,.98,elapsed-1.24));
   const follow=smooth(.59,1.31,t),arc=smooth(.03,.641,t),press=smooth(.012,.18,t)*(1-smooth(.606,.799,t));
   const zoom=smooth(.015,.72,t);
   const amp=frozen?0:1;
   const factor=1-Math.exp(-dt*5.4);
   sweep.x+=((Math.abs(pointer.x)>1?0:pointer.x)-sweep.x)*factor;
   sweep.y+=((Math.abs(pointer.y)>1?0:pointer.y)-sweep.y)*factor;
   const idle=amp*(1-arc);
   const attention=common.attention.value+=((inside?1:0)-common.attention.value)*factor;
   const yaw=idle*(sweep.x*.117+Math.sin(time*.41)*.013)+1.22*smooth(.073,.61,t);
   if(elapsed<1.6)water(sweep.x,sweep.y,press,dt,frozen);
   root.rotation.y=yaw;
   pump.position.y=-.091*press;
   common.lift.value=pump.position.y;common.clock.value=time;
   root.updateMatrixWorld();
   emitter.getWorldPosition(source);
   camera.zoom=1+zoom*(asp<1.15?1.43:2.76);
   const z=3.745/(size*2*Math.tan(31*Math.PI/360));
   const dist=z*(1-zoom*.185);
   const half=dist*Math.tan(31*Math.PI/360)/camera.zoom;
   camera.position.set(mix(0,source.x+(.739+2.44*follow)*half*asp,arc),
    mix(2.59+idle*(sweep.y*.169+.029*Math.sin(time*.64)),source.y-.08*half,arc),dist);
   camera.lookAt(camera.position.x,mix(1.88,source.y-.08*half,arc),0);
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   // Keep the actuator in frame as focal length changes. The last part of the
   // movement lets it drift away from the camera with the pulse.
   if(elapsed>=0 && t<1.45){
     const projected=source.clone().project(camera);
     const yTarget=.586-.035*press-(.467*smooth(.115,.575,t));
     camera.projectionMatrix.elements[9]+=(projected.y-yTarget)*smooth(.0,.192,t);
     camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   }
   common.eye.value.copy(camera.position);root.worldToLocal(common.eye.value);
   source.project(camera);
   foot.set(0,0,0).project(camera);
   env.foot.value.copy(foot);env.mag.value=.5/half*2.88;env.fade.value=1-smooth(.07,.63,t);
   star.at.value.copy(source);
   star.pulse.value=.16+amp*(1.35*Math.pow(.5+.5*Math.cos(time*2.11-2.1),5)+.59*attention)*(1-press)+press*.68;
   root.visible=t<1.49;flare.visible=t<1.05;
   if(elapsed<1.6)perf.slope=common.swirl.value.x;
   const pivot=nodes[Math.max(0,d.id)];
   trail.update(time,dt,elapsed>=3.93&&(d.id<0&&!d.guided||d.pass)&&!frozen);
   mist.update({t,time,source,nodes,hover,pointer,width,height,dpr,quality,zoom:d.zoom,pivot});
   env.veil.value=d.guided?smooth(.33,.96,d.zoom):0;
   env.age.value=time;env.route.value=d.route||0;env.inhale.value=d.inhale||0;
   if(env.veil.value>0)mist.background(renderer,camera,buffer);
   renderer.render(scene,camera);
   if(d.previous)departing.draw(d.previous,time,dt,width,height,nodes[d.previous.id],frozen);
   molecule.draw(d,time,dt,width,height,pivot,frozen,first);first=false;
   if(failed)throw Error('Rendering failed');
   const info=renderer.info.render;
   Object.assign(perf,{points:info.points,calls:info.calls,triangles:info.triangles,frame:(perf.frame||0)+1,t,elapsed,source:[source.x,source.y]});
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost()});
 container.append(canvas);
 resize();
 // Warm the particle program before a visitor presses the actuator.
 frame(4,0,.01,-1,false,true);
 frame(-1,0,.01,-1,false,true);
 return {frame,resize,pointer,level,trail,anchors:molecule.anchors};
}
