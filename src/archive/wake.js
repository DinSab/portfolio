import {field} from './flow.js';
import {plume} from './silk.js';

// Keep the pointer in the same coordinate system as the mist. Only a
// free pass over the fully formed sillage can acquire grains.
export function wakeField(scene,perf){
 const flow=field(),silk=plume(scene),queue=[];
 let active=false,height=0,enabled=false;
 const end=()=>{flow.end();silk.end()};
 function clear(){
   end();flow.reset();silk.reset();queue.length=0;active=false;perf.trail=false
 }
 function resize(w,h,dpr,nodes){
   height=h;flow.resize(w,h);silk.resize(w,h,dpr,nodes);clear();
   silk.adjust(1)
 }
 function move(e){
   if(!enabled)return;
   const samples=e.getCoalescedEvents?.();
   for(const p of samples?.length?samples:[e])queue.push({x:p.clientX,y:height-p.clientY,at:p.timeStamp})
 }
 function lift(){if(enabled)queue.push({end:true,at:performance.now()})}
 function update(time,dt,free){
   enabled=free;
   if(!free){if(active||queue.length)clear();return}
   if(queue.length){
     const first=queue[0].at,now=queue[queue.length-1].at;
     for(let j=0;j<queue.length;j++){
       const q=queue[j];if(q.end){end();continue}
       const at=time-dt*(1-(j===queue.length-1?1:Math.min(1,Math.max(0,(q.at-first)/Math.max(.01,now-first)))));
       flow.move(q.x,q.y,at);silk.move(q.x,q.y,at);active=true
     }
     queue.length=0
   }
   if(active){flow.tick(time);silk.tick(time);perf.trail=flow.active;if(!flow.active)active=false}
 }
 return {flow,clear,resize,move,lift,update}
}
