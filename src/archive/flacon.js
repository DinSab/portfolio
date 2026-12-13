import * as T from 'three';
import {glass,metal,vert} from './lens.js';

// Profile coordinates in 30 mm units. +Z is the front of the pump.
function label(){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=1536;c.height=768;
 const ctx=c.getContext('2d'),tex=new T.CanvasTexture(c);
 tex.anisotropy=4;tex.minFilter=T.LinearMipmapNearestFilter;
 function write(){
   ctx.clearRect(0,0,c.width,c.height);
   ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.font='337px Instrument, serif';
   ctx.fillText('Sillage',768,283);
   ctx.font='500 71px Geist, Arial';
   const str='DIN / ARCHIVE', space=27;
   let widths=Array.from(str,s=>ctx.measureText(s).width),x=768-(widths.reduce((a,b)=>a+b)+space*(str.length-1))/2;
   for(let i=0;i<str.length;i++){ctx.fillText(str[i],x+widths[i]/2,588);x+=widths[i]+space}
   tex.needsUpdate=true;
 }
 write();Promise.all([document.fonts.load('365px Instrument'),document.fonts.load('500 71px Geist')]).then(write);
 return tex
}
export function flacon(lean=false){
 const root=new T.Group(),pump=new T.Group(),emitter=new T.Object3D(),parts=[];
 root.name='Sillage';pump.name='Pump';emitter.name='Emitter';root.add(pump);pump.add(emitter);
 const common={clock:{value:0},attention:{value:0},eye:{value:new T.Vector3()},lift:{value:0},foil:{value:label()}};
 const material=(f,i=0)=>new T.ShaderMaterial({vertexShader:vert,fragmentShader:f,uniforms:{...common,kind:{value:i}}});
 const wall=material(glass),steel=material(metal),onyx=material(metal,1),gold=material(metal,2),grip=material(metal,3),black=material(metal,4),nozzle=material(metal,5);
 function part(name,geo,mat,parent=root){const m=new T.Mesh(geo,mat);m.name=name;parent.add(m);parts.push(m);return m}
 function turn(name,profile,mat,parent=root,count=144){
   const vertices=profile.map(([r,y])=>new T.Vector2(r,y));
   return part(name,new T.LatheGeometry(vertices,lean?Math.max(32,Math.round(count*.35)):count),mat,parent)
 }
 function band(name,r,b,t,k,mat,parent=root){
   return turn(name,[[0,b],[r-k,b],[r-k*.3,b+.28*k],[r,b+k],[r,t-k],[r-k*.29,t-.29*k],[r-k,t],[0,t]],mat,parent,112)
 }
 const shoulder=[[1.061,2.45],[1.059,2.505],[1.051,2.567],[1.035,2.62],[1.01,2.667],[.974,2.713],[.926,2.752],[.86,2.788],[.79,2.814],[.64,2.85],[.525,2.869],[.463,2.889],[.427,2.911],[.402,2.948],[.397,2.978]];
 turn('Smoked crystal',[[0,.037],[.82,.037],[.917,.006],[.969,0],[1.006,.012],[1.031,.033],[1.05,.066],[1.059,.103],[1.061,.15],...shoulder,[.396,3.037],[0,3.037]],wall,root,192);
 turn('Reservoir',[[0,.268],[.807,.268],[.88,.276],[.933,.305],[.961,.36],[.966,2.423],[.951,2.57],[.87,2.678],[.78,2.731],[.355,2.836],[.31,2.931],[0,2.931]],wall).visible=false;
 turn('Amber',[[0,.272],[.817,.272],[.88,.282],[.928,.309],[.956,.365],[.961,1.225],[.942,1.212],[0,1.212]],wall).visible=false;
 band('Collar seat',.424,2.976,3.035,.012,onyx);
 band('Collar',.44,3.006,3.157,.017,steel);
 band('Fine gold seal',.442,3.04,3.058,.003,gold);
 band('Spindle',.304,3.138,3.355,.009,black);
 band('Plunger',.328,3.17,3.321,.014,onyx,pump);
 band('Brushed actuator',.386,3.267,3.763,.036,onyx,pump);
 band('Lower bevel',.388,3.277,3.302,.005,steel,pump);
 band('Knurled cuff',.391,3.319,3.391,.007,grip,pump);
 band('Top edge',.385,3.707,3.724,.004,gold,pump);
 band('Crown',.35,3.747,3.771,.009,onyx,pump);
 const cy=3.552;
 function insert(name,r,z0,z1,mat,k=.004){
  const mesh=band(name,r,0,z1-z0,k,mat,pump);mesh.position.set(0,cy,z0);mesh.rotation.x=Math.PI*.5;
 }
 insert('Nozzle housing',.099,.365,.391,black);
 insert('Socket',.087,.387,.398,steel);
 insert('Atomizer',.069,.397,.401,black,.001);
 insert('Lip',.042,.4,.408,nozzle,.002);
 insert('Orifice',.018,.407,.409,black,.0006);
 emitter.position.set(0,cy,.409);
 return {root,pump,emitter,common,parts};
}
