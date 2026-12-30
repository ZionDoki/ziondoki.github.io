#version 300 es
precision highp float;
// Adapted from @paper-design/shaders 0.0.84, Apache 2.0. See /gravity/NOTICE.txt.
// Preserve Paper's ordered dithering, with our own shapes, lighting and transitions.
uniform mediump vec2 u_resolution;
uniform mediump float u_pixelRatio;
uniform float u_clock;
uniform float u_dot;
uniform float u_scene;
uniform float u_from;
uniform float u_cut;
uniform float u_orbit;
uniform vec2 u_hand;
uniform vec3 u_blue;
out vec4 fragColor;

// ORDERED_DITHER

mat2 rotation(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}

// Two interlocked rings, rotated together so they cannot intersect.
float links(vec3 q) {
  q.xy = rotation(-.71 - .11*sin(.37*u_clock) - .19*u_hand.x) * q.xy;
  q.yz = rotation(-.79 + .24*sin(u_clock*.4) - .25*u_hand.y) * q.yz;
  q.xz = rotation(-.20*cos(.32*u_clock) + .21*u_hand.x) * q.xz;
  float a = length(vec2(length(q.xy + vec2(.322,0.)) - .626,q.z));
  float b = length(vec2(length(q.xz - vec2(.322,0.)) - .626,q.y));
  return min(a,b)-.232;
}

// The cuts expose a thin, flat face on each layer. Keep their edges slightly rounded.
float sections(vec3 q) {
  q.xy = rotation(-.49 - .18*sin(u_clock*.39) - .31*u_hand.x) * q.xy;
  q.yz = rotation(-.16 + .062*cos(u_clock*.45) - .15*u_hand.y) * q.yz;
  float gap = .100+.022*sin(u_clock*.67);
  float slice = clamp(floor(q.y/(.242+gap)+.5),-3.,3.);
  q.x += .066*sin(u_clock*.72+slice*.84);
  float y = abs(q.y - slice*(.242+gap)) - .106;
  q.y -= slice*gap;
  vec2 v = vec2(length(q)-.864, y);
  return min(max(v.x,v.y),0.)+length(max(v,0.))-.008;
}

float sceneSdf(vec3 v, float which) {
  return which<1.5 ? links(v) : sections(v);
}

float surface(vec2 p,float which,vec3 sun) {
  if (dot(p,p)>1.69) return 0.;
  vec3 q = vec3(p,1.4);
  float sd = 1.;
  for(int i=0;i<32;i++){
    sd=sceneSdf(q,which);
    if(sd<.003 || q.z< -1.35) break;
    q.z-=sd;
  }
  if(sd>.0065)return 0.;
  vec2 e=vec2(.004,0.);
  vec3 n=normalize(vec3(sceneSdf(q+e.xyy,which)-sd,sceneSdf(q+e.yxy,which)-sd,sceneSdf(q+e.yyx,which)-sd));
  float shade=clamp(.40+.59*dot(n,sun)+.14*q.z,.09,.96);
  float light=clamp(sceneSdf(q+.20*sun,which)*6.,0.,1.);
  float rim=pow(1.-clamp(n.z,0.,1.),3.);
  return clamp(shade*(.48+.52*light)+.22*rim,.085,1.);
}

// One occluded ellipse, in continuous space over the much coarser light grid.
vec3 traceOrbit(vec2 p,float px,vec3 color,vec3 ink){
  float turn=.384+.055*sin(.36*u_clock)+.23*u_hand.x;
  vec2 pt=rotation(-turn)*p;
  if(pt.y>0. && dot(p,p)<1.)return color;
  vec2 axes=vec2(1.342,.352+.056*cos(.33*u_clock)+.108*u_hand.y);
  vec2 t=pt/axes;
  float dist=(length(t)-1.)/max(.02,length(normalize(t+vec2(.00001))/axes));
  float gap=abs(dist)*px;
  float front=smoothstep(-.22,.22,-pt.y);
  float line=1.-smoothstep(.18,1.09,gap);
  float sweep=-.47-.357*u_clock+.53*u_hand.x;
  float radius=clamp(px*.024,3.3,6.6);
  float spot=length(pt-axes*vec2(cos(sweep),sin(sweep)))*px;
  vec3 thread=mix(ink,vec3(1.),.18+.49*front);
  color*=mix(1.,.07,front*(1.-smoothstep(1.,2.8,gap)));
  color=mix(color,thread,line*(.47+.47*front));
  color+=ink*.14*exp(-spot*.10);
  color=mix(color,vec3(.008,.014,.02),1.-smoothstep(radius+1.,radius+2.,spot));
  return mix(color,vec3(.96,1.,1.),1.-smoothstep(radius-.5,radius+.5,spot));
}

void main(){
  vec2 frag=gl_FragCoord.xy-.5*u_resolution;
  float radius=min(.455*u_resolution.y,.362*u_resolution.x);
  float grain=u_pixelRatio*u_dot;
  vec2 grid=frag/grain;
  vec2 p=(floor(grid)+.5)*grain/radius;
  float threshold=getBayerValue(grid,4);
  float sweep=.47*threshold+.53*clamp(.5+p.x*.33+.11*p.y,0.,1.);
  float which = u_cut >= 1. || sweep<u_cut ? u_scene : u_from;
  float t=.49*u_clock;
  vec3 sun=normalize(vec3(.94*cos(t)+.81*u_hand.x,.74+.15*sin(t)+.68*u_hand.y,.14+.40*sin(t*.93)));
  float amount;
  if(which<.5){
    float d=1.-dot(p,p);
    vec3 n=vec3(p,sqrt(max(0.,d)));
    float value=.44+.56*dot(n,sun)+.13*pow(1.-n.z,4.);
    amount=d>=0.?clamp(value,.08,.985):0.;
  }else{
    amount=surface(p/(which<1.5?.948:.885),which,normalize(sun+vec3(-.28,.0,.18)));
  }
  vec3 ink=which<.5?u_blue:(which<1.5?vec3(.31,.958,.742):vec3(1.,.48,.197));
  vec3 dye=ink*(.54+.56*smoothstep(.05,.77,amount));
  dye=mix(dye,vec3(1.),smoothstep(.75,1.,amount)*.26);
  vec3 color=dye*step(1.,amount+threshold);
  if(which<.5 && u_orbit>.5)color=traceOrbit(frag/radius,radius/u_pixelRatio,color,ink);
  fragColor=vec4(color,1.);
}
