export const vert=`
varying vec3 p,n;
void main(){
 p=position;n=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const shared=`
varying vec3 p,n;
uniform vec3 eye;
uniform float clock,kind,lift,attention;
float sq(float x){return x*x;}
float g(float x,float s){return exp(-sq(x/s));}
float edge(float x,float w){return 1.-smoothstep(0.,max(w,fwidth(x)*1.33),abs(x));}
float noise(vec2 q){
 vec3 f=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973)); f+=dot(f,f.yzx+33.33);
 return fract((f.x+f.y)*f.z)-.5;
}
const vec3 silver=vec3(1.,.986,.968),honey=vec3(1.,.696,.35);
float shoulder(float x){return x<.71?x:.71+.29*(1.-exp(-3.45*(x-.71)));}
`;
export const metal=shared+`
void main(){
 vec3 N=normalize(n),V=normalize(eye-p);
 float theta=atan(N.x,N.z);
 float u=theta-.57*atan(V.x,V.z)+.062*sin(.97*clock);
 float x=sin(u);
 float light=.16+.62*g(x+.53,.215)+.28*g(x+.78,.09)+.46*g(x-.49,.32)+.37*g(x-.8,.061)+.6*g(x+.962,.027)+.11*g(x-.07,.13);
 float grain=noise(vec2(floor(p.y*600.),floor(theta*5.)))*.096+noise(gl_FragCoord.xy)*.043;
 float gloss=.026+.075*g(x+.54,.182)+.34*g(x+.61,.056)+.09*g(x+.375,.114)+.086*g(x-.72,.186)+.42*g(x-.813,.036)+.097*g(x-.08,.22)+.37*g(x+.994,.023);
 float rim=abs(N.y);
 float f=kind==1.?gloss+.11*grain:light+grain;
 if(kind==3.){
   float lines=(sin(theta*136.)*.5+.5);
   f=(.12+light*.71)*(.39+.61*lines)+.08*grain;
 }
 if(rim>.005) f=mix(f,.054+.056*light+.85*g(rim-.43,.152)*light+.91*g(rim-.83,.067)+.29*g(rim-.21,.068),smoothstep(.005,.135,rim));
 if(kind==4.)f=.017+.029*(light+grain)+.088*g(rim-.83,.067);
 if(kind==5.)f=.22+.68*light+.27*rim;
 if(p.y<.12&&kind!=4.) f=mix(.108+.59*g(N.y-.4,.46)+.24*g(N.x+.23,.25),f,.45);
 gl_FragColor=vec4((kind==2.?honey:silver)*shoulder(f),1.);
}`;
export const glass=shared+`
uniform sampler2D engraving;
// R stores distance from the contour. GB store its smooth inward normal.
vec3 cutGlass(vec3 base,vec2 tex,vec3 V,vec3 T,float u,float y,float width){
 vec3 field=textureLod(engraving,tex,0.).rgb;
 float dist=32.*(field.r-.5);
 vec2 dir=field.gb*2.-1.;
 float scale=smoothstep(.01,.91,length(dir));
 dir/=max(.0001,length(dir));
 float bevel=1.-smoothstep(3.6,9.2+width*.27,abs(dist-.55));
 float coverage=smoothstep(-width,width,dist);
 float rim=bevel*scale;
 float grad=.9+.09*cos(dist*.41);
 vec3 M=normalize(normalize(n)+grad*(dir.x*T+vec3(0.,dir.y,0.)));
 vec3 reflected=reflect(-V,M);
 float az=atan(reflected.x,reflected.z)+.083*sin(clock*.68);
 float panels=.85*g(az+1.53,.31)+.59*g(az-1.71,.25)+.73*g(reflected.y-.85,.31)+.41*g(reflected.y+.81,.19);
 float fres=pow(1.-clamp(dot(M,V),0.,1.),3.);
 float shade=clamp(.5+.47*dot(dir,vec2(-.46,.89)),0.,1.);
 vec3 rayDS=refract(-V,M,1./1.51);
 float glowDS=g(rayDS.y+.39,.13);
 vec3 edges=silver*(.054+panels*(.31+.52*shade)+.27*shade+.62*fres)+honey*(.5*glowDS+.14*(1.-shade));
 float shadow=.43*g(dist+6.4,4.6)*max(0.,dot(dir,vec2(.45,-.89)));
 vec3 floorDS=base*.7+silver*(.021+.092*g(u+.37,.24)+.068*g(u-.27,.18))+honey*.041*g(y-1.67,.18);
 vec3 glass=mix(base*(1.-shadow),floorDS,coverage);
 float polish=.28*g(dist-4.4,1.9)*(.21+shade)+.135*g(dist+4.9,1.75);
 return mix(glass,edges+silver*polish,clamp(.86*rim,0.,1.));
}

vec2 cylinder(vec3 o,vec3 d,float radius){
 float b=dot(o.xz,d.xz),a=dot(d.xz,d.xz);
 float h=sqrt(max(0.,b*b-a*(dot(o.xz,o.xz)-radius*radius)));
 return vec2(-b-h,-b+h)/max(.0001,a);
}
void main(){
 vec3 N=normalize(n),v=normalize(eye-p);
 vec3 ray=refract(-v,N,1./1.51);
 float y=p.y, phi=atan(p.x,p.z);
 float turn=atan(v.x,v.z), a=phi-turn;
 float x=sin(a),ax=abs(x);
 float u=sin(phi-.56*turn+.046*sin(.69*clock));
 float slope=abs(N.y);
 // Intersection of the viewing ray with the front and rear walls of the liquid chamber.
 vec2 depths=cylinder(p,ray,.966);
 vec3 q=p+ray*depths.x,back=p+ray*depths.y;
 float top=1.212+.003*sin(phi*2.5+clock*1.47);
 float line=top-q.y,heel=q.y-.268;
 float rear=top-back.y;
 float liquid=smoothstep(-.004,.006,line)*smoothstep(.0,.017,heel);
 float depth=max(0.,depths.y-depths.x);
 float key=.5+.5*cos(.66*clock);
 float k=.036+.045*g(u+.42,.36)+.049*g(u-.63,.29);
 vec3 col=vec3(.014,.014,.019)+silver*(k*.55+.018*g(y-1.51,.94));
 // Amber transmission and the thin bright return from the far meniscus.
 vec3 light=vec3(1.,.75,.36)*exp(-vec3(.58,1.16,2.57)*depth);
 float beam=.52+.57*g(u+.48,.24)+.38*g(u-.71,.19)+.29*g(phi+.24,.17);
 vec3 amber=light*beam*(.12+.47*exp(-max(line,0.)*2.1)+.51*g(heel-.077,.149));
 amber+=vec3(.06,.027,.004)+honey*(.12*g(ax-.83,.069)+.38*g(ax-.893,.016))*g(y-.62,.53);
 col=mix(col,amber,liquid);
 col+=honey*(.1*g(line,.026)+.47*edge(line,.006)+.11*edge(line-.019,.007))*(.46+.39*ax+.16*sin(11.*x));
 col+=honey*(.061*g(rear,.023)+.105*edge(rear,.005))*(.43+.53*ax);
 float haze=.062*g(line-.13,.164)+.035*g(heel-.08,.13);
 col+=vec3(.95,.45,.13)*haze;
 // Reflected studio panels wrap around the cylinder and the shoulder.
 vec3 R=reflect(-v,N);
 float r=atan(R.x,R.z)+.083*sin(clock*.68);
 float band=.61*g(r+1.69,.029)+.175*g(r+1.42,.3)+.197*g(r-1.93,.204)+.72*g(r-2.16,.028)+.12*g(r-.952,.2);
 float front=.08*g(u+.64,.13)+.083*g(u+.42,.103)+.034*g(u-.596,.21);
 float panel=(front+band)*(.38+.44*g(y-2.51,.78)+.18*g(y-.27,.41));
 panel*=1.-.62*smoothstep(.063,.75,slope);
 col+=silver*panel;
 col+=silver*(.083*edge(r+1.539,.015)+.22*g(r-1.747,.027))*(.52+.42*cos(2.9*y))*(1.-slope);
 float wallEdge=.34*edge(ax-.965,.009)+.63*edge(ax-.992,.004)+.086*g(ax-.95,.015);
 col+=mix(silver,honey,liquid*.66)*wallEdge*(.52+.24*cos(y*3.35+phi))*(1.-slope);
 col+=honey*(.14*edge(ax-.824,.005)+.22*edge(ax-.86,.012)+.11*g(ax-.77,.013))*(.09+.76*liquid)*(.72+.23*cos(y*7.71));
 col+=honey*(.22*g(heel-.056,.047)*g(ax-.73,.13)+.53*g(heel-.033,.024)*g(x-.58,.235));
 float rim=.21*g(ax-.989,.008)+.47*g(ax-.999,.0025)+.11*g(ax-.947,.021);
 col+=mix(silver,honey,liquid*.66)*(rim+.027*g(ax-.934,.085))*(.44+.49*g(y-2.36,1.2)+.53*g(y-.29,.23));
 col*=1.-.65*g(ax-.923,.015);
 col+=honey*(.16*edge(ax-.901,.005)+.084*g(ax-.888,.04))*(.071+.86*liquid+.57*g(y-.29,.105));
 if(y>2.33){
   float halo=length(p.xz);
   float topLine=.4*g(R.y-.634,.126)+.77*g(R.y-.845,.053)+.19*g(R.y-.956,.092);
   float softbox=.93*g(x+.51,.26)+.82*g(x-.61,.29)+.18*g(x-.02,.48);
   col+=silver*(topLine*softbox+.15*g(y-2.816,.018)*(.7-.58*ax));
   col+=silver*(.35*g(y-2.913,.008)+.17*g(y-2.957,.017))*softbox;
   col*=1.-.63*smoothstep(2.841,2.961,y);
   col+=.21*honey*edge(y-2.746,.004)*g(x-.36,.49);
   col+=silver*(.53*edge(y-2.677,.009)+.31*edge(y-2.695,.005))*softbox;
   col+=silver*.23*edge(slope-.956,.011)*(.13+.87*g(x+.65,.41));
 }
 // The lower cut is a continuous ascending spiral etched into the heavy heel.
 if(y<.44){
   float base=.268+.021*pow(ax,4.);
   float fade=1.-smoothstep(.32,.438,y);
   float d=y-base;
   float line1=y-.158-.079*sin(1.59*phi+.3);
   float cuts=.0;
   for(int i=0;i<3;i++){
     float j=float(i);
     float dist=line1+.026*j-.009*j*cos(phi*2.4);
     cuts+=(.94-.19*j)*edge(dist,.006)*(.11+.84*g(u-.53,.31)+.32*g(u+.73,.26))+.04*g(dist-.007,.009);
   }
   col+=silver*fade*(cuts+.62*g(y-.044,.007)*(.34+.62*ax)+.1*g(y-.085,.038)*g(x+.38,.37));
   col+=honey*(.19*g(d,.047)+.54*edge(d,.009)+.29*edge(d-.015,.005)+.07*g(d+.06,.06))*(.54+.37*cos(x*8.8)+.66*ax);
   col+=vec3(1.,.62,.2)*(.19*g(ax-.863,.038)+.23*g(ax-.784,.018))*g(d-.024,.073);
 }
 // Map the 2048 × 1536 relief onto the curved wall. The lower strip holds the frosted lettering.
 vec2 uv=vec2(.5+phi/1.72,.5+(y-1.865)/.86);
 vec2 at=uv*vec2(1536.,768.);
 vec2 st=vec2(.5+phi/1.72*1.5,uv.y);
 vec2 dx=dFdx(at),dy=dFdy(at);
 if(abs(phi)<.69 && y>1.43 && y<2.295){
  if(at.y>224. && abs(at.x-768.)<384.){
    float distance0=textureLod(engraving,st,0.).r;
    // Supersample the polished edges without paying for nine reads on plain glass.
    if(distance0>.01){
      vec3 tangent=vec3(cos(phi),0.,-sin(phi));
      float aa=clamp(.3*max(length(dx),length(dy)),.55,4.);
      vec3 sum=vec3(0.);
      for(int ii=0;ii<3;ii++)for(int jj=0;jj<3;jj++){
        vec2 sampleUV=st+((float(ii)-1.)*dx+(float(jj)-1.)*dy)/(3.*vec2(1024.,768.));
        sum+=cutGlass(col,sampleUV,v,tangent,u,y,aa);
      }
      col=sum/9.;
    }
  }else if(at.y<206.){
    float baseLod=max(0.,log2(2.*max(length(dx),length(dy)))-.48);
    vec2 offset=vec2(.00102,.0021);
    float cut=textureLod(engraving,st,baseLod).r;
    float glint=textureLod(engraving,st+offset,baseLod).r-textureLod(engraving,st-offset,baseLod).r;
    vec3 frosted=mix(silver,honey,.33)*(.55+.17*g(u+.36,.24)+.085*cos(7.*phi-.42*clock));
    col=mix(col,frosted,cut)+silver*.055*glint;
  }
 }
 col+=noise(gl_FragCoord.xy)*.009;
 gl_FragColor=vec4(shoulder(col.r),shoulder(col.g),shoulder(col.b),1.);
}`;
