import {summer} from './season.js';
import * as T from 'three';
import {art} from './notes.js';
// A sculptural, deliberately non-chemical arrangement. Positions of the
// HTML targets are projected from the three front bodies on each camera pass.
const vertex=`
 varying vec3 N,L,P;
 void main(){
   N=normalize(normalMatrix*normal); L=position;
   vec4 v=modelViewMatrix*vec4(position,1.);P=v.xyz;
   gl_Position=projectionMatrix*v;
 }`;
const frag=`
 varying vec3 N,L,P;
 uniform float chosen,kind,clock,ember,summer;
 uniform sampler2D mark;
 uniform vec3 pigment;
 float sq(float v){return v*v;}
 float bell(float p,float s){return exp(-sq(p/s));}
 float h(vec2 p){vec3 z=fract(p.xyx*.1031);z+=dot(z,z.yzx+33.33);return fract((z.x+z.y)*z.z);}
 float strip(vec2 p,vec2 rad,float a){
   float c=cos(a),s=sin(a);vec2 d=abs(mat2(c,-s,s,c)*p)/rad;
   return exp(-pow(d.x,3.)-pow(d.y,3.));
 }
 void main(){
   vec3 n=normalize(N),v=normalize(-P),r=reflect(-v,n);
   float z=max(dot(n,v),0.),a=atan(r.x,r.z);
   vec2 q=n.xy;
   float g=h(gl_FragCoord.xy)-.5;
   vec3 gold=vec3(1.,.641,.254),ice=vec3(1.,.986,.964);
   float wall=strip(r.xy-vec2(-.63,.34),vec2(.065,.38),-.43)+.65*strip(r.xy-vec2(-.74,.38),vec2(.028,.32),-.43);
   float bright=strip(r.xy-vec2(.74,-.08),vec2(.06,.41),-.29);
   float roof=strip(r.xy-vec2(.06,.78),vec2(.54,.17),.17);
   float rim=pow(1.-z,3.);
   float caustic=bell(z-.408,.063)*bell(q.y+.61,.48);
   vec3 c;
   if(kind>1.5){
     float b=cos(a*4.+r.y*1.52);
     c=mix(ice,pigment,.35)*(.19+.48*pow(max(0.,b),3.)+.32*bell(z-.37,.14)+.4*pow(max(.0,r.y),6.))+.026*g;
   }else{
     vec3 shade=mix(vec3(.18,.145,.114),pigment,.4+chosen*.6);
     float shine=.086+.4*rim+.14*bell(z-.88,.26)*bell(q.x+.45,.28);
     c=vec3(.013,.012,.015)+shade*shine;
     float meniscus=bell(z-.62,.013)*(.15+.41*max(0.,-q.y));
     float honey=bell(z-.6,.21)*bell(q.y+.63,.38);
     c+=pigment*(.18+chosen*.7)*(.08*bell(q.x-.45,.18)+.4*honey+.68*caustic+meniscus);

     c+=ice*(.21*bell(z-.32,.027)+.39*bell(z-.105,.052))*(.49+.49*sin(q.x*6.+q.y*2.));
     float base=abs(q.y+.57+q.x*.13);
     c+=pigment*(.35+.39*chosen)*bell(base,.12)*bell(z-.468,.162);
     c+=ice*(wall*.82+bright*.58+roof*.36)*(.71+.29*r.z);
     c+=ice*(.39*bell(abs(q.y-.56-.14*q.x),.009)*bell(z-.64,.14));
     c+=pigment*(.23*bell(z-.242,.061)+.65*rim)*(.6+.4*sin(a*4.+clock*.63));
     if(kind<.5){
       vec2 uv=vec2(.5+L.x*.69,.5+L.y*1.38);
       vec4 ink=texture2D(mark,clamp(uv,.0,1.));
       c+=ink.rgb*ink.a*(.76+.22*sin(5.*q.x+clock*.39))*chosen*smoothstep(.22,.65,z);
     }else{
       c+=ice*(.4*bell(z-.77,.09)*max(0.,q.y)+.28*bell(q.x-.39,.3)*bell(q.y+.38,.29));
     }
     c+=g*.011;
   }
   if(summer>.5){
     vec3 ocean=vec3(.095,.519,.552),sunset=vec3(1.,.432,.186);
     vec3 glass=mix(vec3(.605,.861,.871),vec3(1.,.776,.598),chosen);
     vec3 jewel=mix(ocean,sunset,chosen);
     float ref=bell(z-.53,.31)*bell(q.y+.5,.54);
     vec3 shell=mix(glass,jewel,.23+.55*ref+.14*sin(q.x*5.+q.y));
     shell=mix(shell,ice,.31*bell(q.y-.16,.32));
     shell*=1.-.48*bell(z-.286,.072)-.34*rim;
     shell+=ice*(.24*bell(z-.4,.02)+.53*wall+.45*bright+.25*roof+.32*caustic);
     shell+=ice*.22*bell(z-.60,.018)*bell(q.y+.61,.25);
     if(kind<.5){
       vec2 st=vec2(.5+L.x*.69,.5+L.y*1.38);
       vec4 line=texture2D(mark,clamp(st,0.,1.));
       shell=mix(shell,vec3(.31,.103,.026)+.57*line.rgb,chosen*line.a*(.46+.54*line.r)*smoothstep(.25,.58,z));
     }
     c=kind>1.5?mix(ocean,ice,clamp(.12+.74*c.r,0.,1.)):shell;
   }
   gl_FragColor=vec4(c,1.);
 }`;
const layouts=[
 [[-.68,.17,.24],[.83,.96,-.22],[.72,-1.05,.01]],
 [[-.96,.79,.08],[.64,.18,.37],[-.8,-.93,-.23]],
 [[-1.03,.04,.21],[.59,1.05,-.25],[.76,-.87,.09]],
 [[-.68,.34,.24],[.95,.74,-.16],[.24,-1.12,.17]],
 [[-.83,-.17,.17],[.6,.95,.06],[.88,-.85,-.16]]
];
const accents=[[1,.74,.24],[1,.35,.12],[.96,.57,.32],[.83,.78,.37],[1,.58,.18]];
export function createMolecule(renderer){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.05,80),rig=new T.Group();
 scene.add(rig);
 const img=document.createElement('canvas');img.width=850;img.height=425;
 const ctx=img.getContext('2d'),texture=new T.CanvasTexture(img);texture.anisotropy=4;
 const pics=art.map(s=>{const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s.replace('<svg ','<svg width="850" height="425" '));return im});
 const pigment=new T.Vector3(),clock={value:0},sphere=new T.SphereGeometry(1,64,40),tiny=new T.SphereGeometry(1,28,20);
 const material=kind=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader:frag,uniforms:{summer,chosen:{value:0},kind:{value:kind},clock,mark:{value:texture},pigment:{value:pigment}}});
 const metal=material(2),pearl=material(1);
 const balls=Array.from({length:10},(_,i)=>{
   const b=new T.Mesh(i<3?sphere:tiny,i<3?material(0):pearl);
   rig.add(b);return b
 });
 const shaft=new T.CylinderGeometry(1,1,1,12);
 const bonds=[[0,1],[0,2],[1,2],[0,3],[1,4],[2,5],[2,6],[0,7],[1,8],[0,9]].map(([a,b])=>{
   const rod=new T.Mesh(shaft,metal);rig.add(rod);return {a,b,rod}
 });
 const m=new T.Vector3(),axis=new T.Vector3(0,1,0),diff=new T.Vector3(),origin=new T.Vector3();
 let last=-1,marked=-1;
 const weights=[0,0,0];
 const anchors=Array.from({length:10},()=>new T.Vector3());
 const extra=[[-1.53,.9,-.55],[1.55,1.21,.67],[1.62,-.75,-.65],[-.05,-1.59,.58],[-1.55,-.74,.48],[.05,1.56,-.92],[-1.98,.01,-1.14]];
 function draw(d,time,dt,width,height,source,frozen,warm=false){
   if(d.zoom<=0&&!warm){last=-1;return}
   const i=Math.max(0,d.id),layout=layouts[i],k=d.zoom,phone=width/height<1.15;
   if(marked!==i&&pics[i].complete&&pics[i].naturalWidth){
     ctx.clearRect(0,0,850,425);ctx.drawImage(pics[i],0,0,850,425);texture.needsUpdate=true;marked=i;
   }
   if(i===0){
     for(const [j,k] of [[0,5],[2,6]]){
       const image=pics[k],mat=balls[j].material.uniforms.mark;
       if(image.complete&&image.naturalWidth){
         if(!image.plate){image.plate=new T.Texture(image);image.plate.needsUpdate=true;image.plate.anisotropy=4}
         mat.value=image.plate
       }
     }
   }else for(const j of [0,2])balls[j].material.uniforms.mark.value=texture;
   pigment.fromArray(accents[i]);if(!i){
     const colors=[[.86,.84,.32],[1,.74,.24],[1,.45,.12]];
     if(d.mix)pigment.fromArray([0,1,2].map(k=>d.mix.reduce((sum,w,j)=>sum+w*colors[j][k],0)));
     else pigment.fromArray(colors[d.part])
   }
   clock.value=time;
   const expand=T.MathUtils.smoothstep(k,.21,.98);
   const amount=frozen||last!==i?1:1-Math.exp(-dt*6.65);
   last=i;origin.set(0,0,0);
   for(let j=0;j<3;j++){
     if(d.mix)weights[j]=d.mix[j];else weights[j]+=((d.part===j?1:0)-weights[j])*amount;
     origin.addScaledVector(m.fromArray(layout[j]),weights[j]);
   }
   const slow=frozen?0:1;
   rig.rotation.set(d.ry+.073*Math.sin(time*.53)*slow,d.rx+.125*Math.sin(time*.35)*slow+(1-expand)*1.06,.035*Math.cos(time*.34)*slow);
   for(let j=0;j<10;j++){
     const b=balls[j],main=j<3;
     if(main)b.material.uniforms.chosen.value=weights[j];
     b.position.fromArray(main?layout[j]:extra[j-3]);
     if(!main){
       b.position.x+=Math.sin(i*2+j*6.12)*.18;
       b.position.y+=Math.cos(i*3-j*4.03)*.19;
     }
     b.position.y+=Math.sin(time*.72+j*.96)*.048*slow;
     b.position.multiplyScalar(.4+.60*expand);
     b.scale.setScalar(main?.37+.44*weights[j]:[.134,.18,.205,.114,.195,.083,.122][j-3]);
     b.rotation.copy(rig.rotation);b.rotation.y*=-.77;b.rotation.x*=-.72;
   }
   for(let j=0;j<bonds.length;j++){
     const {rod,a,b}=bonds[j],v=balls[a].position,w=balls[b].position;
     diff.subVectors(w,v);rod.position.lerpVectors(v,w,.5);
     const radius=(j<3?.021:.012);
     rod.scale.set(radius,diff.length(),radius);rod.quaternion.setFromUnitVectors(axis,diff.normalize());
   }
   const px=phone?Math.min(width*.184,height*.083):Math.min(height*.166,width*.108);
   const centerX=phone?0:-.402,centerY=phone?1-2*d.mobileY/height:.015;
   const pan=T.MathUtils.smoothstep(k,0,.83);
   const x=T.MathUtils.lerp(source.x,centerX,pan),y=T.MathUtils.lerp(source.y,centerY,pan);
   camera.aspect=width/height;
   camera.position.set(origin.x*.46,origin.y*.46,8.8-1.92*expand-origin.z*.5);
   const reach=Math.max(.0002,T.MathUtils.smoothstep(k,.19,1));
   camera.zoom=2*6.88*Math.tan(17*Math.PI/180)*px*reach/height;
   camera.updateProjectionMatrix();
   camera.projectionMatrix.elements[8]=-x;camera.projectionMatrix.elements[9]=-y;
   camera.updateMatrixWorld();rig.updateMatrixWorld();
   let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
   for(let j=0;j<10;j++){
     const v=balls[j].getWorldPosition(anchors[j]).applyMatrix4(camera.matrixWorldInverse);
     const radius=height*.5*camera.projectionMatrix.elements[5]*balls[j].scale.x/(-v.z)*1.06;
     v.applyMatrix4(camera.projectionMatrix);
     l=Math.min(l,(v.x+1)*width*.5-radius);r=Math.max(r,(v.x+1)*width*.5+radius);
     b=Math.min(b,(v.y+1)*height*.5-radius);t=Math.max(t,(v.y+1)*height*.5+radius);
   }
   // Leave breathing room between the moving outer beads and typography.
   const safe=T.MathUtils.smoothstep(expand,.65,1);
   const shift=(min,max)=>min>max?.5*(min+max):Math.max(min,Math.min(0,max));
   const dx=2*safe*shift(width*.025-l,width*(phone?.975:height<=630?.52:.54)-r)/width;
   const dy=2*safe*shift((phone?height-d.mobileY-Math.min(height*.18,width*.4)+9:height*.1)-b,height-(phone?51:height*.1)-t)/height;
   camera.projectionMatrix.elements[8]-=dx+2*(d.shift||0);camera.projectionMatrix.elements[9]-=dy;
   for(const v of anchors){v.x+=dx;v.y+=dy}
   if(!warm&&k<.213)return;
   renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);renderer.autoClear=true
 }
 return {draw,anchors};
}
