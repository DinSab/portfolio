import {summer} from './season.js';
// From the atomiser to the five knots. All distances in the viewing plane are
// NDC except for local kernel widths (CSS px). Stable particle IDs, no CPU
// buffer writes during play and the same simulations for seek, skip and replay.
const vertexShader = /* glsl */`
attribute vec4 variety;          // emission time, scattering angle, grain, branching
// position.xy holds the azimuthal scatter. position.z is the speed quantile.

uniform highp sampler2D flowA,flowB,flowC;
uniform vec3 mask;
uniform highp sampler2D pathLUT;
uniform float live;
vec4 sampleField(highp sampler2D flow,vec2 uv){
  ivec2 dims=textureSize(flow,0);
  vec2 p=clamp(uv*.5+.5,0.,1.)*vec2(dims-1);
  ivec2 ij=min(ivec2(p),dims-2);
  vec2 f=fract(p);
  vec4 a=mix(texelFetch(flow,ij,0),texelFetch(flow,ij+ivec2(1,0),0),f.x);
  vec4 b=mix(texelFetch(flow,ij+ivec2(0,1),0),texelFetch(flow,ij+ivec2(1,1),0),f.x);
  return mix(a,b,f.y);
}
vec2 trail(float distanceBack,float total,int row){
 float f=clamp(distanceBack,0.,min(6126.,total))/6.;
 int a=int(f);
 return mix(texelFetch(pathLUT,ivec2(a,row+1),0).xy,texelFetch(pathLUT,ivec2(a+1,row+1),0).xy,fract(f));
}
float arc(float age,int row){
 float k=clamp(120.*age,0.,254.);
 int a=int(k);
 return mix(texelFetch(pathLUT,ivec2(a,row),0).x,texelFetch(pathLUT,ivec2(a+1,row),0).x,fract(k));
}
float softCap(float x,float top,float band){
 float d=max(0.,band-abs(x-top));
 return min(x,top)-.25*d*d/band;
}

uniform float dive;
uniform vec2 pivot;
uniform vec2 nozzle, cursor, viewport, knots[5];
uniform float stamp, clock, ratio, exposure, selected[5];
varying float tone;
varying vec3 energy;
varying float lens;

const float TAU = 6.2831853;
float bell(float x) {return exp(-x*x);}
float ramp(float a, float b, float x){return smoothstep(a,b,x);}

// Interpolate each interior knot with the tangent of its two neighbours.
// The outer tails thin and straighten as they leave the frame.
vec2 sampleWake(float s){
  int i = clamp(int(floor(s)),0,3);
  vec2 b = knots[i], c = knots[i+1];
  vec2 d = i == 3 ? 2.*c-b : knots[i+2];
  vec2 a = i == 0 ? 2.*b-c : knots[i-1];
  float u = clamp(s-float(i),0.,1.);
  vec2 bc = c-b;
  vec2 pos = b + bc*(u*u*(3.-2.*u))
          + .5*u*(1.-u)*((1.-u)*(c-a) - u*(d-b));
  return pos+bc*(s-clamp(s,0.,4.));
}

void main() {
  float birth = .18 + variety.x * .43;
  float age = stamp - birth;
  if (age < 0.){
    gl_Position = vec4(3.,3.,0.,1.);
    gl_PointSize = 1.;
    return;
  }
  float aspect = viewport.x/viewport.y;
  float small = float(aspect<1.15);
  float unit = clamp(min(viewport.x*.001, viewport.y*.00135),.61,1.45);
  vec2 px = 2./viewport;
  float order = position.z;
  float r = variety.y, phase = TAU*r;
  float v = variety.w;
  float fleck = variety.z;
  float sizeBias = fleck*fleck;
  float fog = float(fleck<.065);
  float fold = ramp(.99,2.68,stamp+.13*(order-.5)+.15*(v-.5));
  float macro = ramp(.56,1.23,stamp)*(1.-ramp(1.30,2.20,stamp));
  vec2 spray = vec2(0.);
  float travelled = 0., z = position.y, depth = 0.;
  if (fold < 1.) {
    // Ballistic launch with drag. Apex width follows distance, and the off-axis
    // velocity is advected by two eddies as the dispersed plume loses speed.
    float t = min(age,2.);
    travelled = (1.-exp(-3.8*t)) * (1.04+1.28*position.z);
    float loosen = ramp(.03,.75,t);
    float spin = stamp*2.4 + travelled*4.2;
    float f = .45*loosen;
    float lateral = position.x
      + f*(.45*sin(spin+z*1.8)+.23*sin(2.4*spin+position.x*3.));

    // Narrow sheets in the expanding cone pick up the same eddies at
    // slightly different depths. Keep diffuse outer grains between them.
    float sheet = floor(v*24.);
    float curl = sin(.82*spin + sheet*2.26 + z*.61);
    float filaments = smoothstep(.67,.94,v) * ramp(.04,.38,t);
    lateral = mix(lateral, .28*lateral + .71*curl + .17*sin(2.18*spin+sheet), filaments);
    float lengthPx = travelled*clamp(aspect,.93,2.15);
    depth = z*lengthPx*.17;
    float through = ramp(.62,1.11,stamp);
    vec2 at = mix(clamp(nozzle,vec2(-2.),vec2(2.)),vec2(-1.65,.025),through);
    vec2 p = at + vec2(travelled,lateral*(lengthPx*(.181+.016*loosen)+.003)-.079*t*t);
    float perspective = 1./max(.44,1.-depth*.48);
    float dolly = macro*ramp(.0,.2,travelled);
    float eddy = sin(8.35*travelled+z*.67-stamp*2.4);
    spray = p*(perspective*(1.+.67*dolly))
           + dolly*vec2(.11*sin(spin+z),.058*cos(spin*1.2+phase)+.126*eddy)
           + vec2(.0,.04*through);
  }
  vec2 rest = vec2(0.);
  float halo = 0., focus = 0., detail = 1.;
  if (fold > 0.) {
    // Quantile mapping keeps neighbours in the same order when the mist
    // stretches into the navigation path, including the vertical portrait path.
    float s = order*5.46-.82;
    float drift = clock*.42;
    float cluster = float(v<.26);
    float nearest = clamp(floor(s+.5),0.,4.);
    int key = int(nearest);
    float rel = s-nearest;
    float inside = clamp(.8-abs(rel),0.,1.);
    float weight = selected[key]*ramp(.32,.68,inside);
    float knot = bell(rel*4.);
    float stream = float(v>.74);
    s -= cluster*(.91-.25*abs(position.x))*rel;
    s += (.014*sin(phase+drift*1.7)+.018*sin(drift+5.*s))*(1.-cluster);
    // Thin sinuous filaments suspended in a more widely dispersed body.
    float wave = s*4.-drift;
    float filament = floor(v*16.);
    float roll = wave+filament*1.95;
    float band = (1.-.89*cluster)*(1.08-.78*knot);
    vec2 tangent = mix(vec2(1.,0.),vec2(0.,-1.),small);
    vec2 normal = mix(vec2(0.,1.),vec2(1.,0.),small);
    float trace = sin(roll)*.72+sin(1.74*wave+filament)*.26;
    float curl = trace*(.22+.94*stream) +
      position.x*mix(.52,.047,stream) + .10*z*sin(drift+phase);
    float spread = (41.-12.*s*.25)*unit*mix(1.,.70,small);
    float lift = spread*band*curl;
    float base = abs(rel);
    float peak = -spread*.48*(1.-exp(-base*7.))*(.23+.77*r);
    lift = mix(lift,peak+position.x*spread*.07,cluster);
    float pulse = sin(clock*1.35+phase)*.5+.5;
    lift += weight*spread*(.28+.5*pulse)*sin(phase+drift);
    rest = sampleWake(s) + px*(normal*lift+tangent*position.y*weight*spread*.32);
    halo = cluster;
    focus = weight;
    detail = mix(.77,.42,stream)*ramp(-.83,-.06,s)*(1.-ramp(4.08,4.64,s));
    detail *= (1.+.30*pulse+.51*stream) * (1.-cluster*.45);
  }

  vec2 uv = mix(spray,rest,fold);

  float light=0.,catching=0.,pearl=0.;
  if(live>.5){
    vec4 wa=mask.x>.5?sampleField(flowA,uv):vec4(0.);
    vec4 wb=mask.y>.5?sampleField(flowB,uv):vec4(0.);
    vec4 wc=mask.z>.5?sampleField(flowC,uv):vec4(0.);
    int row=2*min(2,int(3.*variety.x));
    vec4 w=row==0?wa:row==2?wb:wc;
    float entrain=clamp(w.z,0.,1.);
    vec2 offset=wa.xy+wb.xy+wc.xy;
    float lengthNow=max(.01,length(offset)/unit);
    offset*=softCap(lengthNow,86.,28.)/lengthNow;
    float mag=length(offset)/unit;
    float seed=fract(variety.x*47.43+position.z*41.16);
    float cell=floor(seed*6.);
    float wake=smoothstep(0.,.52,entrain);
    vec2 across=vec2(-offset.y,offset.x)/max(1.,length(offset));
    float k=clock*2.9+cell*.95+dot(uv,vec2(11.,-7.));
    vec2 deform=offset*(.84+.24*v+.14*sin(k+position.y)) +
      across*unit*(5.4*sin(1.6*k+phase)+5.2*position.x)*smoothstep(.0,40.,mag);
    vec2 planar=(uv+1.)/px;
    vec2 displaced=planar+deform;
    // A subset of the very same grains stays entrained in a delayed
    // streamline. Nearby groups orbit the tangent at different depths.
    float capture=1.-smoothstep(.81,1.,fract(variety.x*3.));
    if(capture>0.&&entrain>.002){
      vec3 info=texelFetch(pathLUT,ivec2(0,row),0).xyz;
      float age=max(0.,info.y-w.w/entrain);
      float route=arc(age,row);
      float speed=1280.+340.*cos(phase);
      float budget=max(0.,softCap(route,age*speed,16.));
      budget=softCap(budget,286.+70.*v,110.);
      float ratioAlong=1.-.94*pow(seed,1.39);
      float lag=max(0.,route-budget*ratioAlong);
      vec2 core=trail(lag,info.z,row);
      vec2 tangent=trail(lag-8.,info.z,row)-trail(min(lag+9.,route),info.z,row);
      float follow=length(tangent);
      tangent=normalize(tangent+vec2(.01,.002));
      vec2 ortho=vec2(-tangent.y,tangent.x);
      float turn=seed*6.04-clock*3.6+floor(v*3.)*2.094;
      float breadth=(.20+.73*seed)*unit;
      vec2 eddy=ortho*(sin(turn)*19.+position.x*10.)+tangent*(position.y*13.+cos(turn)*8.);
      vec2 dust=vec2(position.x,position.y)*unit*19.;
      vec2 pulled=core+mix(dust,breadth*eddy,smoothstep(.5,8.,follow));
      float stretch=length(core-planar)/unit;
      float hold=smoothstep(.085,.75,entrain)*capture*smoothstep(.00,.046,age);
      hold*=1.-smoothstep(4150.,5950.,route);
      hold*=.951+.047*cos(phase);
      float fraction=1.-pow(1.-hold,1.76);
      vec2 bridge=mix(displaced,pulled,fraction);
      bridge+=ortho*(.076*stretch*unit*(sin(turn)*.89))*sin(3.14159*fraction)*smoothstep(.5,5.,follow);
      displaced=bridge;
      catching=fraction;
      pearl=catching*smoothstep(.988,.999,fleck);
    }
    uv=displaced*px-1.;
    light=min(1.,mag/60.)*.19+wake*.12;
  }

  // A camera push centred on the selected fold. Nearer beads pass the lens
  // faster, leaving a diffuse, moving trail behind the glass.
  float tunnel = smoothstep(.0,.92,dive);
  float focusDepth=fract(variety.y*23.5+variety.w*.56);
  if(dive>0.){
    vec2 radial=(uv-pivot)/px;
    vec2 target=mix(pivot,vec2(small>.5?0.:-.40,small>.5?.49:.015),smoothstep(.0,.83,dive));
    float parallax=4.2+12.*focusDepth;
    radial*=exp2((1.6+focusDepth*2.05)*tunnel);
    float spin=.086*tunnel*(.45+focusDepth);
    radial=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*radial;
    radial+=vec2(position.x,position.y)*unit*parallax*tunnel*(4.+14.*tunnel);
    uv=target+radial*px;
  }
  tone=smoothstep(.10,.86,.46+.36*sin(4.4*uv.x+uv.y*5.8+variety.w*2.3)+.43*(variety.z-.5));
  gl_Position = vec4(uv,0.,1.);
  // Scattering is strongest in a thin shell around the focal plane. Out of
  // focus samples expand smoothly and preserve a fraction of their flux.
  float sharp = bell((depth+.015)*(1.35+3.3*macro));
  float section = ramp(.0,.38,travelled);
  float bright = (.06+.94*sizeBias*sizeBias);
  float glint = (.68+.32*sin(phase+clock*1.4+travelled*2.));
  float grain = mix(1.05,2.67,sizeBias*sizeBias);
  float glow = mix(1.,.45,ramp(.21,1.17,travelled));
  float enlarge = (1.+macro*(.22+1.04*sizeBias));
  float blur = (1.-sharp)*(.86+5.55*macro);
  float spraySize = grain*enlarge + blur;
  float sprayFlux = mix(bright,.14+.86*sizeBias,ramp(0.,.63,travelled)*.8)*(.24+.74*glint)*(.08+.91*sharp)*(1.27-.39*section);
  sprayFlux *= (1.+macro*.38)*(.87+.32*glow);
  float restingSize = grain*(1.+.20*focus+.05*halo);
  float restingFlux = bright*glint*detail*(.73+focus*.5);
  float size = mix(spraySize,restingSize,fold);
  float intensity = mix(sprayFlux,restingFlux,fold);
  // A sparse subgroup of suspended beads passes very close to the lens.
  lens = macro*ramp(.996,.9996,fleck)*ramp(.055,.18,depth);
  size += 24.*lens*(.16+.84*position.z);
  intensity = mix(intensity,.62,lens);
  // Low-frequency scattered light is splatted by a subset of the same points.
  if(fog>.5){
    size = mix((11.+18.*r+19.*macro)*(.57+.43*ramp(.02,.32,travelled)),22.+14.*r,fold);
    intensity = mix((.0107+.025*exp(-3.8*travelled))*(.42+.50*sharp)*(1.-macro*.18),
          .0072*detail*(1.+halo+focus),fold);
  }
  if(fog>.5 && exposure>3.){size*=.72;intensity*=1.84;}
  if(dive>0.){
    float near=pow(focusDepth,6.);
    float through=sin(3.14159265*tunnel);
    size*=1.+(1.6+near*6.)*through+(.34+1.7*near)*tunnel;
    intensity*=mix(1.,.12,tunnel)*(.95+.62*through);
    intensity*=1.-.91*tunnel*smoothstep(-.36,.25,uv.x)*(1.-small);
    if(fog>.5)size=min(size,43.);
  }
  size*=1.+.28*light+.39*catching;
  if(fog<.5)size+=pearl*(3.+6.*r);
  intensity*=1.+light+.47*catching;
  if(fog>.5)intensity*=1.-.69*catching;
  lens=max(lens,pearl*.88);
  float d = size*unit*ratio;
  gl_PointSize = max(1.55,d);
  float balance = min(1., d/gl_PointSize);
  intensity *= exposure*balance*balance*ramp(.0,.00045,age);
  vec3 gild = mix(vec3(1.,.46,.147),vec3(1.,.79,.515),r*r);
  energy = mix(gild,vec3(1.,.83,.58),catching*.34)*intensity;
}
`;

const fragmentShader = /* glsl */`
varying vec3 energy;
varying float lens;
uniform float summer;
varying float tone;
void main() {
  vec2 p = 2.*gl_PointCoord.xy-1.;
  float r2 = dot(p,p);
  float beam = max(1.-r2,0.);
  vec3 light = energy*beam*beam;
  if(lens>.01){
    vec2 key = p-vec2(.51,.58);
    vec2 opposite = p+vec2(.54,.54);
    float rim = exp(-94.*(r2-.7)*(r2-.7));
    float glint = exp(-13.*dot(key,key))+exp(-42.*dot(opposite,opposite));
    vec3 bead = energy*(.28*rim+.30*beam)+glint*vec3(1.,.85,.63);
    light = mix(light,bead*(1.-smoothstep(.78,1.,r2)),lens);
  }
  if(summer>.5){
    vec3 dye=mix(vec3(.019,.451,.493),vec3(1.,.45,.173),tone);
    gl_FragColor=vec4(dye,min(.9,light.r*1.95));
  }else gl_FragColor=vec4(light,light.r);
}
`;

const counts = [16384, 65536, 131072];
function seeds(THREE) {
  const count = counts[2];
  let seed = 314159;
  function rand() {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  const position = new Float32Array(count*3);
  const variety = new Uint16Array(count*4);
  for (let i=0; i<count; i++) {
    const angle = rand()*Math.PI*2;
    const spread = Math.min(2.8,Math.sqrt(-2*Math.log(1-rand())))*(.27+.73*rand());
    const speed = rand();
    position[3*i] = Math.cos(angle)*spread;
    position[3*i+1] = Math.sin(angle)*spread;
    position[3*i+2] = speed;
    for(let j=0;j<4;j++) variety[4*i+j] = rand()*65536;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(position,3));
  g.setAttribute('variety',new THREE.BufferAttribute(variety,4,true));
  return g;
}

export function createMist(THREE,scene,field){
  const geometry = seeds(THREE);
  const uniforms = { summer,...field.data,
    dive:{value:0},pivot:{value:new THREE.Vector2()},stamp:{value:0}, clock:{value:0}, ratio:{value:1}, exposure:{value:1},
    nozzle:{value:new THREE.Vector2()}, cursor:{value:new THREE.Vector2(10,10)},
    knots:{value:Array.from({length:5},()=>new THREE.Vector2())},
    viewport:{value:new THREE.Vector2(1,1)},
    selected:{value:new Float32Array(5)}
  };
  const material = new THREE.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthTest:false,depthWrite:false,
    blending:THREE.CustomBlending,blendSrc:THREE.OneMinusDstColorFactor,
    blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation,toneMapped:false
  });
  const points = new THREE.Points(geometry,material);
  points.name='Sillage';
  points.frustumCulled=false;
  points.renderOrder=999;
  scene.add(points);
  const layer=new THREE.Scene();layer.add(points.clone());
  let prev = -1;
  return {
    // Render the same ribbon a second time at its original focal length.
    background(renderer,camera,buffer){
      const dive=uniforms.dive.value,ratio=uniforms.ratio.value;
      uniforms.dive.value=0;uniforms.ratio.value=buffer.width/uniforms.viewport.value.x*1.65;
      renderer.setRenderTarget(buffer);renderer.render(layer,camera);renderer.setRenderTarget(null);
      uniforms.dive.value=dive;uniforms.ratio.value=ratio;
    },
    update({t,time,source,nodes,hover,pointer,width,height,dpr,quality,zoom=0,pivot}){
      material.blendSrc=summer.value?THREE.SrcAlphaFactor:THREE.OneMinusDstColorFactor;
      material.blendDst=summer.value?THREE.OneMinusSrcAlphaFactor:THREE.OneFactor;
      uniforms.dive.value=zoom;
      if(pivot)uniforms.pivot.value.copy(pivot);
      points.visible = t>.18;
      if (!points.visible) { uniforms.selected.value.fill(0); return; }
      const dt = Math.min(.15,Math.max(0,time-prev));
      prev = time;
      const n=counts[quality]||counts[1];
      geometry.setDrawRange(0,n);
      uniforms.stamp.value=t;
      uniforms.clock.value=time;
      uniforms.ratio.value=dpr;
      if (Number.isFinite(source?.x) && Number.isFinite(source?.y)) uniforms.nozzle.value.copy(source);
      if (pointer) uniforms.cursor.value.copy(pointer);
      uniforms.knots.value=nodes;
      uniforms.viewport.value.set(width,height);
      uniforms.exposure.value=Math.pow(counts[2]/n,.66);
      const weights=uniforms.selected.value;
      const ease=1-Math.exp(-dt*11);
      for(let i=0;i<5;i++){
        weights[i] += ((i===hover ? 1 : 0)-weights[i])*ease;
      }
    },
    dispose(){scene.remove(points);geometry.dispose();material.dispose();}
  };
}
