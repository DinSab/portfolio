// Modes of a circular reservoir. The two tilts and two saddle modes have
// zero mean on a disk. Damping returns the surface to horizontal at rest.
export function reservoir(out) {
 const x = new Float64Array(4), v = new Float64Array(4);
 const omega = [8.7, 9.2, 14.7, 15.4], drag = [1.53,1.64,2.48,2.68];
 let lastX=0, lastY=0, lastPress=0, first=true;
 function reset(){
   x.fill(0);v.fill(0);lastX=lastY=lastPress=0;first=true;
   out.set(0,0,0,0)
 }
 reset();
 return function tick(sx,sy,press,dt,frozen){
   if(frozen){if(!first)reset();return}
   if(dt<=0)return;
   if(first){first=false;v[0]=.46;v[1]=-.135;v[2]=.21}
   const dx=sx-lastX, dy=sy-lastY, dp=press-lastPress;
   lastX=sx;lastY=sy;lastPress=press;
   v[0]-=dx*2.42+dp*.76;
   v[1]+=dy*1.42-dp*.40;
   v[2]+=.94*dx+.68*dy+.44*dp;
   v[3]+=(sy*dx-sx*dy)*1.34+.76*dy;
   const steps=Math.max(1,Math.ceil(dt*120)), h=dt/steps;
   for(let i=0;i<4;i++){
     for(let j=0;j<steps;j++){
       v[i]-=(x[i]*omega[i]*omega[i]+2*drag[i]*v[i])*h;
       x[i]+=v[i]*h
     }
   }
   // Soft bounds keep rapid repeated swipes below the lettering.
   const a=1/Math.sqrt(1+46*x[0]*x[0]+105*x[1]*x[1]+470*(x[2]*x[2]+x[3]*x[3]));
   out.set(x[0]*a,x[1]*a,x[2]*a,x[3]*a)
 }
}
