#version 300 es
precision highp float;
// Adapted from @paper-design/shaders 0.0.84, Apache 2.0. See /gravity/NOTICE.txt.
// Preserve Paper's ordered dithering, with our own shapes, lighting and transitions.
uniform mediump vec2 u_resolution;
uniform mediump float u_pixelRatio;
uniform float u_clock;
// Bass, beat and piano attack, touch pressure, vertical position.
uniform vec4 u_score;
uniform float u_dot;
uniform float u_scene;
uniform float u_from;
uniform float u_cut;
uniform float u_orbit;
uniform vec2 u_hand;
uniform vec3 u_blue;
uniform float u_pulse;
uniform float u_paper;
uniform vec3 u_pigment;
uniform vec3 u_previous;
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
  float gap = .095+.022*sin(u_clock*.67)+.042*u_score.x+.027*u_score.z;
  float slice = clamp(floor(q.y/(.242+gap)+.5),-3.,3.);
  q.x += .066*sin(u_clock*.72+slice*.84);
  float y = abs(q.y - slice*(.242+gap)) - .106;
  q.y -= slice*gap;
  vec2 v = vec2(length(q)-.864, y);
  return min(max(v.x,v.y),0.)+length(max(v,0.))-.008;
}

#ifdef SCULPTURES
float roundBox(vec3 q, float halfEdge, float bevel) {
  vec3 d = abs(q)-halfEdge;
  return length(max(d,0.)) + min(max(d.x,max(d.y,d.z)),0.) - bevel;
}

// Each work carries one moving solid from the index into its reading view.
float sculpture(vec3 q, float which) {
  q.xy = rotation(-.23 + .15*sin(.51*u_clock) - .29*u_hand.x) * q.xy;
  q.yz = rotation(-.45 + .17*sin(.64*u_clock) - .36*u_hand.y) * q.yz;
  q.xz = rotation(.59 + .46*u_clock + .38*u_hand.x) * q.xz;
  if(which<3.5) {
    float block=roundBox(q,.56,.115);
    float bore=min(length(q.xy),min(length(q.yz),length(q.xz)))-.417;
    return max(block,-bore)-.018;
  }
  if(which<4.5) {
    float phi = atan(q.y,q.x);
    float pitch = .051 * sin(20.*phi+u_clock*2.);
    return .56*(length(vec2(length(q.xy)-.765,q.z))-.278-pitch);
  }
  if(which<5.5) {
    float gap=.485+.047*sin(u_clock*1.7);
    vec3 id=clamp(floor(q/gap+.5),-1.,1.);
    vec3 cell=q-gap*id;
    cell.xy=rotation(.12*sin(u_clock+id.z*2.))*cell.xy;
    return roundBox(cell,.14,.04);
  }
  if(which<6.5) {
    float middle=length(q)-.342;
    float small=length(vec2(length(q.xy)-.60,q.z))-.088;
    float big=length(vec2(length(q.yz)-.93,q.x))-.085;
    return min(big,min(small,middle));
  }
  float offset=q.y+.19*sin(4.2*q.x+2.1*q.z+u_clock);
  float level=clamp(floor(offset/.337+.5),-2.,2.);
  q.y=offset-level*.337;
  vec3 edge=abs(q)-vec3(.69,.056,.602);
  return .61*(length(max(edge,0.)) + min(max(edge.x,max(edge.y,edge.z)),0.)-.04);
}
#endif

float sceneSdf(vec3 v, float which) {
#ifdef SCULPTURES
  if (which > 2.5) return sculpture(v,which);
#endif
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
  float turn=.384+.36*u_score.z*(u_score.w-.5)+.055*sin(.36*u_clock)+.23*u_hand.x;
  vec2 pt=rotation(-turn)*p;
  if(pt.y>0. && dot(p,p)<1.)return color;
  vec2 axes=vec2(1.342,.352+.056*cos(.33*u_clock)+.108*u_hand.y);
  axes.y+=.046*u_score.x;
  vec2 t=pt/axes;
  float dist=(length(t)-1.)/max(.02,length(normalize(t+vec2(.00001))/axes));
  float gap=abs(dist)*px;
  float front=smoothstep(-.22,.22,-pt.y);
  float line=1.-smoothstep(.18,1.09,gap);
  float sweep=-.47-.357*u_clock+.53*u_hand.x;
  float radius=clamp(px*.024,3.3,6.6)*(1.+.22*u_score.y);
  float spot=length(pt-axes*vec2(cos(sweep),sin(sweep)))*px;
  if(u_paper>.5){
    // An etched white clearance around the front arc keeps it visible in shadow.
    vec3 thread=mix(ink,vec3(.025,.042,.105),.1+.62*front);
    color=mix(color,vec3(1.),front*(1.-smoothstep(1.,2.7,gap)));
    color=mix(color,thread,line*(.49+.47*front));
    color=mix(color,vec3(1.),1.-smoothstep(radius+1.,radius+2.4,spot));
    return mix(color,vec3(.02,.04,.1),1.-smoothstep(radius-.5,radius+.5,spot));
  }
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
  p *= 1.-.016*u_score.x-.009*u_score.y;
  float wave = length(p) - (1.-u_pulse)*1.54;
  float field = u_pulse*exp(-wave*wave*13.);
  p *= 1.-.16*field;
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
  #ifdef SCULPTURES
  if (which>2.5) ink=u_blue;
#endif
  float d=length(p);
  float rim=d-.98;
  if (amount>0.) amount=clamp(amount+.026*u_score.x+.07*u_score.y*exp(-47.*rim*rim),.035,1.);
  vec3 dye=ink*(.54+.56*smoothstep(.05,.77,amount));
  dye=mix(dye,vec3(1.),smoothstep(.75,1.,amount)*.26);
  vec3 color=dye*step(1.,amount+threshold);
  if(u_paper>.5){
    // On paper the shadows carry ink. Empty space is white, even for the
    // punched and interlocking shapes with large gaps inside the silhouette.
    ink=u_cut>=1. || sweep<u_cut ? u_pigment : u_previous;
    float density=.982-.83*amount;
    float shade=smoothstep(.09,.86,amount);
    vec3 pigment=mix(ink*(.79+.25*shade),vec3(1.),.23*shade*shade);
    float hit=step(.001,amount)*step(1.,density+threshold);
    color=mix(vec3(1.),pigment,hit);
  }
  if(which<.5 && u_orbit>.5)color=traceOrbit(frag/radius,radius/u_pixelRatio,color,ink);
  float halo=(d-(1.07+.008*u_score.x))*120.;
  float ring=(d-(1.01+.24*(1.-u_score.y)))*45.;
  float shimmer=exp(-halo*halo)*u_score.z;
  float ripple=exp(-ring*ring)*u_score.z*u_score.y;
  vec3 base=mix(color,ink,.68*field*step(.94,threshold+.04));
  float edge=1.-smoothstep(.438,.495,abs(frag.y)/u_resolution.y);
  float glow=(.51*shimmer+.82*ripple)*step(.40,threshold)*edge;
  fragColor=vec4(mix(base,ink,clamp(glow,0.,1.)),1.);
}
