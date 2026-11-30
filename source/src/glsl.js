import {coursePass} from 'boat/course-mesh.js';
import {createShore} from 'boat/shore.js';import {createWake} from 'boat/wake.js';
import {harborPose} from 'boat/bay.js';
import {coastalTextures,contactTrack,imageAsset} from 'boat/coast.js';
import {loadWaveClock,oceanCode,waveHeight} from 'boat/wave-clock.js';
import {sprayPass} from 'boat/spray-gl.js';
const vert=`#version 300 es

uniform vec3 eye, across, upCam, gaze;
const float lens=.28674538576;
vec3 viewRay(vec2 uv) {return gaze+lens*(uv.x*1.77777778*across+uv.y*upCam);}
vec3 atLevel(vec3 ray,float level){return eye+ray*((level-eye.y)/ray.y);}
vec2 chart(vec3 world){return vec2(world.x+400.,225.+.65*world.z);}
vec3 worldAt(vec2 xy,float height){return vec3(xy.x-400.,height,(xy.y-225.)/.65);}
vec4 clipPoint(vec3 w){
  vec3 v=w-eye;float z=dot(v,gaze);
  return vec4(dot(v,across)/(lens*1.77777778),dot(v,upCam)/lens,1.00080032*z-2.00080032,z);
}

in vec2 position;in vec3 rockPoint,rockTint;
uniform highp int rockPass;out vec3 surface,tint;
void main(){
  surface=rockPoint;tint=rockTint;
  gl_Position=rockPass==1?clipPoint(worldAt(rockPoint.xy,rockPoint.z)):vec4(position,0.,1.);
}`;
const frag=`#version 300 es
precision highp float;

uniform vec3 eye, across, upCam, gaze;
const float lens=.28674538576;
vec3 viewRay(vec2 uv) {return gaze+lens*(uv.x*1.77777778*across+uv.y*upCam);}
vec3 atLevel(vec3 ray,float level){return eye+ray*((level-eye.y)/ray.y);}
vec2 chart(vec3 world){return vec2(world.x+400.,225.+.65*world.z);}
vec3 worldAt(vec2 xy,float height){return vec3(xy.x-400.,height,(xy.y-225.)/.65);}
vec4 clipPoint(vec3 w){
  vec3 v=w-eye;float z=dot(v,gaze);
  return vec4(dot(v,across)/(lens*1.77777778),dot(v,upCam)/lens,1.00080032*z-2.00080032,z);
}

in vec3 surface,tint;uniform highp int rockPass;uniform float hullLevel;
vec3 ray;
// A vertical billboard for narrow masts and the buoy. Its foot is on the water plane.
vec2 upright(vec2 foot,float heave){
  vec3 base=worldAt(foot,heave);
  vec3 away=normalize(vec3(gaze.x,0.,gaze.z));
  vec3 hit=eye+ray*dot(base-eye,away)/dot(ray,away)-base;
  return foot+vec2(dot(hit,across),-.76*hit.y);
}
uniform vec2 res;
uniform sampler2D spectrumTex,opticsTex,seabedTex,rocksTex,waveClockTex;
uniform float markHeave,lean;
uniform sampler2D bayTex;
uniform sampler2D scatterLow,scatterHigh,stoneFoot,rockReflection,reefWake;
uniform sampler2D waterSheet,sheetFlow,facetHeight;
uniform float routeFrame;
uniform vec4 sailData;
uniform vec2 sparData;
uniform float tm;
uniform vec4 boat;
uniform vec2 forward;
uniform sampler2D wakeMap;
uniform float wakeCell;
out vec4 color;
const float seaY=70., S=.65, PI=3.14159265;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float shape(float d){return 1.-smoothstep(-.55,.55,d);}
float box(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float seg(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));}
float ellipse(vec2 p,vec2 r){return (length(p/r)-1.)*min(r.x,r.y);}
void ink(inout vec3 col,vec3 tone,float d){col=mix(col,tone,shape(d));}
float hill(float x,float a,float b,float h,float seed){
  float u=clamp((x-a)/(b-a),0.,1.), env=pow(max(0.,sin(u*PI)),.78);
  return h*env*(.48+.32*noise(vec2(u*6.,seed))+.26*noise(vec2(u*17.,1.3+seed))+.08*noise(vec2(u*52.,2.)));
}
vec3 sky(vec2 p){
  float vy=sat(p.y/75.);
  vec3 col=mix(vec3(.49,.48,.61),vec3(1.,.72,.50),vy*.83+.14);
  float haze=exp(-abs(p.x-236.)*.007)*sat(vy+.3);
  col+=vec3(.16,.078,.009)*haze;
  float stripe=noise(vec2(p.x*.009+p.y*.026,p.y*.17+sin(tm*.32724923475)*.052));
  col=mix(col,vec3(.93,.68,.63),smoothstep(.54,.80,stripe)*.47);
  vec2 skyPixel=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y)*vec2(800.,450.);float sd=length(skyPixel-vec2(236.,50.))-19.;
  col+=vec3(.15,.085,.02)*exp(-max(0.,sd)*.08);
  ink(col,vec3(1.,.92,.68),sd);
  if(p.y>69.-hill(p.x,-44.,231.,23.,1.3))col=mix(col,vec3(.70,.52,.55),.83);
  if(p.y>69.-hill(p.x,329.,616.,20.,2.4))col=mix(col,vec3(.68,.55,.59),.9);
  if(p.y>70.-hill(p.x,510.,858.,39.,1.4))col=vec3(.58,.49,.55);
  if(p.y>72.-hill(p.x,608.,839.,24.,4.3))col=vec3(.38,.40,.47);
  return col;
}
#define TEX texture
__OCEAN_SOURCE__
float cellGap(vec2 p,float phase){
  vec2 grid=floor(p),uv=fract(p);
  float first=8.,second=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 shift=vec2(x,y),key=grid+shift;
    vec2 seed=vec2(hash(key),hash(key+vec2(19.3,62.7)));
    vec2 focus=.5+.35*sin(6.2831*seed+phase*.6544984695+vec2(0.,1.7));
    vec2 rel=shift+focus-uv;
    float d2=dot(rel,rel);
    if(d2<first){second=first;first=d2;}else second=min(second,d2);
  }
  return max(0.,sqrt(second)-sqrt(first));
}
// 鱼身和尾鳍在水下坐标中运动，由上层水面折射。
float school(vec2 p,float t,vec2 home,float seed){
  float a=t*.32724923475+seed;
  vec2 center=home+vec2(34.*sin(a),10.*cos(a));
  vec2 axis=normalize(vec2(34.*cos(a),-10.*sin(a))),side=vec2(-axis.y,axis.x);
  vec2 delta=p-center;
  if(dot(delta,delta)>6600.)return 0.;
  vec2 local=vec2(dot(delta,axis),dot(delta,side));float mask=0.;
  for(int j=0;j<8;j++){
    float i=float(j),w=sin(12.*a+2.3*i);
    vec2 q=local-vec2(21.-mod(i*13.,41.),(i-3.5)*4.8+2.2*sin(3.*a+i));
    float len=4.6+1.4*sin(i*4.1);
    float body=ellipse(q,vec2(len,1.6));
    q.y-=.72*w;
    float tail=max(max(-q.x-len-2.8,q.x+len-.5),abs(q.y)-clamp((-q.x-len+.5)*.57,.1,1.9));
    mask=max(mask,1.-smoothstep(-.25,.65,min(body,tail)));
  }return mask;
}
vec2 scatterUV(vec2 p){return ((p-vec2(408.,48.))/vec2(2.,1.3)+.5)/vec2(210.,300.);}
float scatteredHeight(vec2 p,float t){
  vec2 uv=scatterUV(p);
  vec2 lo=(texture(scatterLow,uv).rg-128./255.)*4.;
  vec2 hi=(texture(scatterHigh,uv).rg-128./255.)*4.;
  float a=t*INCOMING_RATE;
  return dot(lo,vec2(cos(a),sin(a)))*2.65+dot(hi,vec2(cos(2.*a),sin(2.*a)))*.87;
}
vec3 liveWake(vec2 p){
  vec2 uv=((p-vec2(105.,133.*.65))/vec2(2.,1.3)+.5)/vec2(360.,255.);
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec3(128./255.,0.,0.);
  return texture(wakeMap,uv).rgb;
}
vec2 vesselAt(vec2 p){vec3 v=liveWake(p);return vec2((v.r*255.-128.)/12.,v.g);}
vec2 localUV(vec2 p){return (clamp((p-vec2(554.,110.))/vec2(2.,1.3),vec2(0.),vec2(107.,207.))+.5)/vec2(108.,208.);}
float freeLevel(vec2 p){return texture(waterSheet,localUV(p)).r*24.-8.;}
float shoreBlend(vec2 p){
  return (1.-smoothstep(19.,43.,reefDistance(p)))*smoothstep(554.,574.,p.x)
        *smoothstep(110.,130.,p.y)*(1.-smoothstep(356.,378.,p.y));
}
float foamGrain(vec2 p){
  vec2 q=p*.49;
  float n=noise(q*.46+.8*vec2(noise(q*.32),noise(q*.42+4.)));
  return .50*n+.31*noise(q*1.1)+.19*noise(q*2.4);
}
float waterLace(vec2 p,float bubbles,vec2 flow){
  float t=fract(tm/.8),v=fract(t+.5);
  flow*=vec2(1.,.65);
  float grain=mix(foamGrain(p-flow*(t-.5)*.63),foamGrain(p-flow*(v-.5)*.63),abs(t*2.-1.));
  float fill=smoothstep(.17,.84,bubbles*.83+(grain-.48)*1.6)*smoothstep(.04,.23,bubbles);
  float holes=smoothstep(.31,.55,grain);
  return fill*(.30+.65*holes);
}
vec3 contactWater(vec3 c,vec2 p,float zone){
  vec2 uv=localUV(p);
  vec3 sheet=texture(waterSheet,uv).rgb,flow=texture(sheetFlow,uv).rgb;
  float h=9.*flow.b;
  float lace=waterLace(p,sheet.g,(flow.rg-.5)*45.);
  vec2 grad=vec2(freeLevel(p+vec2(2,0))-freeLevel(p-vec2(2,0)),freeLevel(p+vec2(0,1.3))-freeLevel(p-vec2(0,1.3)))*.25;
  float face=dot(grad,vec2(.80,-.42));
  float motion=smoothstep(.07,.45,length(flow.rg-.5)*3.);
  c*=1.-zone*motion*smoothstep(.015,.43,face)*.22;
  c=mix(c,vec3(.63,.77,.72),zone*motion*.24*smoothstep(.04,.35,-face));
  return mix(c,vec3(.91,.93,.85),zone*lace*smoothstep(.04,.35,h));
}
vec3 sea(vec2 p){
  float beach=shoreX(p.y)-p.x;
  float dist=beach+runningTide(p,tm);
  float zone=p.x>550.?shoreBlend(p):0.;
  if(dist<0.){
    vec3 sand=coastSea(p,tm,vec2(0.),0.);
    if(zone>.001){
      vec2 uv=localUV(p);
      vec3 run=texture(waterSheet,uv).rgb;
      float flood=texture(sheetFlow,uv).b*9.;
      sand*=1.-.12*zone*run.b;
      sand=mix(sand,sand*vec3(.77,.92,.91)+vec3(.025,.056,.050),zone*smoothstep(.06,1.25,flood));
      sand=contactWater(sand,p,zone);
    }
    return sand;
  }
  vec3 large=waveRaw(p,0.,tm),mid=waveRaw(p,1.,tm),fine=waveRaw(p,2.,tm);
  float a=clamp(dist/180.,0.,1.),phase=incomingPhase(p,tm);
  vec2 gradient=travelGradient(p),direction=normalize(gradient);
  vec2 along=vec2(-direction.y,direction.x);
  vec2 primary=incomingSlope(p,tm,phase,gradient);
  float sideNoise=noise(p*vec2(.014,.020)+17.);
  float shoulder=sin(2.*phase-.39+sideNoise*.78)*.047+sin(3.*phase+sideNoise*1.61)*.018;
  vec2 slope=primary*1.48-direction*shoulder+(large.yz*.095+mid.yz*.12+fine.yz*.068)*(.64+.36*a);
  float local=0.,calm=0.,focusShift=0.,ripple=0.,height=0.;
  vec2 extra=vec2(0.);
  vec2 boatSlope=vec2(0.);
  float boatBend=0.,boatHeight=0.;
  if(p.x>490. && p.y>80.){
    float nearRock=reefDistance(p);
    local=(1.-smoothstep(36.,79.,nearRock))*smoothstep(.0,6.,dist);
    if(local>.001){
      vec2 uv=scatterUV(p);
      float energy=texture(scatterLow,uv).b*2.;
      calm=(1.-smoothstep(.33,.93,energy))*local;
      height=scatteredHeight(p,tm);
      float l=scatteredHeight(p-vec2(2,0),tm),r=scatteredHeight(p+vec2(2,0),tm);
      float u=scatteredHeight(p-vec2(0,1.3),tm),d=scatteredHeight(p+vec2(0,1.3),tm);
      extra=vec2(r-l,d-u)*.25;
      slope+=local*(1.32*extra-calm*(mid.yz*.12+fine.yz*.068));
      float scatterCurvature=(r+l+d+u-4.*height)*.25;
      focusShift=clamp(scatterCurvature*6.,-1.,1.);
      // The two complex fields interfere with the incident crest on the same water plane.
      ripple=(cos(phase)*2.65+.87*cos(2.*phase)+height);
      // The wave transmitted from the hull and its reflection from the rock use the same clock.
      float crest=vesselAt(p).x;
      boatHeight=crest;
      vec2 leftDown=vec2(vesselAt(p-vec2(3.,0.)).x,vesselAt(p-vec2(0.,1.95)).x);
      vec2 rightUp=vec2(vesselAt(p+vec2(3.,0.)).x,vesselAt(p+vec2(0.,1.95)).x);
      boatSlope=(rightUp-leftDown)/6.;
      boatBend=dot(rightUp+leftDown-2.*crest,vec2(1.))/9.;
      slope+=local*boatSlope*.96;
      vec2 hydraulic=vec2(freeLevel(p+vec2(2,0))-freeLevel(p-vec2(2,0)),freeLevel(p+vec2(0,1.3))-freeLevel(p-vec2(0,1.3)))*.25;
      slope=mix(slope,clamp(hydraulic,vec2(-.68),vec2(.68))*.97+mid.yz*.07,zone*.87);
      ripple+=local*(.41*crest+dot(boatSlope,along)*1.9);
    }
  }
  float bank=exp(-pow((p.x-358.)/209.,2.)-pow((p.y-314.)/142.,2.));
  float depth=max(.12,dist*.0085+.16-.86*bank);
  vec2 floorPoint=p+slope*(9.+14.*min(2.9,depth))+along*.9*sin(phase)+local*extra*8.;
  floorPoint+=local*boatSlope*4.;
  vec3 bed=texture(seabedTex,clamp(floorPoint/vec2(800.,450.),.001,.999)).rgb;
  float rip=sin(floorPoint.y*.37+floorPoint.x*.092+1.8*sin(floorPoint.x*.035)+.7*sin(floorPoint.y*.061));
  bed+=vec3(.10,.085,.038)*(smoothstep(.35,1.,rip)-.3)*(1.-smoothstep(60.,245.,dist));
  vec2 uv=floorPoint*vec2(.038,.054);
  uv+=.66*vec2(sin(uv.y*.75+tm*.6544984695+.52*sin(uv.x*.56)),cos(uv.x*.83-tm*.32724923475));
  float gap=cellGap(uv,tm);
  float realFocus=optic(p,1.,tm).g*.67+optic(p,2.,tm).g*.36;
  float caustic=exp(-gap*(16.+8.*realFocus));
  float tight=exp(-gap*51.);
  float illumination=.10+.88*smoothstep(.29,.74,noise(floorPoint*.018+eddyTime(tm)*.075));
  illumination*=clamp(1.+local*.88*focusShift-.46*calm,.37,1.83);
  illumination*=clamp(1.-local*boatBend*1.8,.67,1.33);
  float vis=smoothstep(.12,.63,depth)*exp(-.43*depth)*(1.-.54*smoothstep(95.,365.,dist));
  vec3 filterC=exp(-depth*vec3(.80,.29,.21));
  vec3 seaTint=mix(vec3(.025,.73,.61),vec3(.017,.37,.49),smoothstep(.8,5.3,depth));
  vec3 c=bed*filterC+seaTint*(1.-filterC);
  c+=(vec3(.22,.28,.17)*caustic+vec3(.25,.22,.10)*tight)*illumination*vis*(1.-local*.62);
  c+=vec3(.15,.24,.14)*smoothstep(.41,.80,realFocus)*vis;
  if(local>.001){
    float causticPhase=ripple*.97+.12*sin(p.y*.145+p.x*.065+phase);
    float line=exp(-pow((causticPhase-1.27)/.43,2.));
    float tracing=local*smoothstep(.035,.29,length(extra+.46*boatSlope)*2.)*(.78+.22*caustic);
    c+=tracing*(line*vec3(.13,.15,.095)-vec3(.035,.053,.042)*exp(-pow((causticPhase-.48)/.76,2.)));
    c=mix(c,bed*filterC+seaTint*(1.-filterC),calm*.26);
  }
  vec2 underwater=p+slope*17.;
  float fish=school(underwater,tm,vec2(520.,275.),.64)+school(underwater,tm,vec2(583.,356.),2.1);
  float shadow=school(floorPoint-vec2(4.5,5.5),tm,vec2(520.,275.),.64)+school(floorPoint-vec2(4.5,5.5),tm,vec2(583.,356.),2.1);
  c*=1.-.12*shadow;
  c=mix(c,vec3(.055,.31,.32)+.10*c,.66*clamp(fish,0.,1.));
  vec3 norm=normalize(vec3(-slope.x,1.,-slope.y));
  float fres=pow(1.-max(0.,dot(norm,normalize(-ray))),4.);
  c=mix(c,vec3(.78,.89,.84),.08+fres*.76);
  float face=dot(slope,direction);
  c+=vec3(.067,.104,.087)*clamp(face*2.6,-.50,.59);
  float glint=smoothstep(.106,.215,face+.22*slope.y);
  float sun=.08+.92*exp(-pow(abs(p.x-236.)/(14.+.22*(p.y-70.)),1.65));
  float facets=.34+.66*smoothstep(.32,.73,realFocus*.47+.53*noise(p*vec2(.075,.093)+vec2(eddyTime(tm)*.14,2.7)));
  c=mix(c,vec3(1.,.94,.76),sun*glint*facets*.80);
  if(local>.001){
    vec2 bend=vec2(5.5*slope.x+1.5*sin(phase*2.+p.y*.82),3.5*slope.y+2.9*cos(phase+p.y*.31));
    vec4 mirror=texture(rockReflection,(p+bend)/vec2(800.,450.));
    c=mix(c,mirror.rgb*vec3(.69,.88,.89),mirror.a*local*(.38+.28*smoothstep(-.22,.3,slope.y)));
    vec3 reflection=vec3(.86,.92,.83);
    float peak=smoothstep(.12,.52,dot(slope,normalize(vec2(-.54,.84))));
    float ridge=peak*peak*smoothstep(.045,.24,length(extra));
    c=mix(c,reflection,local*(.09+.57*ridge)*smoothstep(.018,.12,length(extra)));
    c-=local*vec3(.043,.061,.044)*smoothstep(.17,.5,-slope.y);
  }
  float broken=noise(p*.16+vec2(eddyTime(tm)*.14,eddyTime(tm)*.05));
  float edge=exp(-pow((dist-1.7-broken*1.8)/2.1,2.));
  float breaking=breakerBand(phase,beach)*smoothstep(1.,8.,dist);
  c=mix(c,vec3(.94,.985,.88),min(.88,edge*(.34+.37*broken)+breaking*(.14+.42*broken)));
  if(zone>.001)c=contactWater(c,p,zone);
  return mix(vec3(.80,.77,.65),c,.39+.61*smoothstep(0.,68.,p.y-70.));
}
void wake(inout vec3 col,vec2 p){
  vec3 v=liveWake(p);
  float height=(v.r*255.-128.)/12.;
  if(abs(height)<.07&&v.b+v.g<.014)return;
  vec2 slopes=(vec2(liveWake(p+vec2(2.,0.)).r,liveWake(p+vec2(0.,1.3)).r)-v.rr)*10.625;
  // 船行波传播至两侧，水面斜率改变折光；颜色较浅的气泡留在走过的水路。
  float face=clamp(dot(slopes,vec2(-.27,.81)),-.65,.65);
  col+=vec3(.16,.21,.18)*face;
  float ripple=smoothstep(.055,.30,abs(face))*(1.-smoothstep(.18,.63,v.b));
  col=mix(col,face>0.?vec3(.57,.79,.72):vec3(.08,.46,.53),ripple*.19);
  col=mix(col,vec3(.36,.74,.70),.66*smoothstep(.04,.70,v.b));
  vec2 q=p*vec2(.12,.17);
  vec2 adv=q+vec2(noise(q*.36+eddyTime(tm)*.07),noise(q*.4-eddyTime(tm)*.06))*1.55;
  float porous=.65*noise(adv)+.35*noise(adv*2.7+.43);
  float bubbles=v.g*(.74+.56*porous);
  float foam=smoothstep(.25,.69,bubbles+(porous-.49)*.23)*smoothstep(.05,.23,v.g);
  vec3 cream=mix(vec3(.76,.89,.84),vec3(.99,.99,.91),smoothstep(.26,.82,bubbles));
  float pores=noise(adv*3.5+1.64*vec2(noise(adv*.84),noise(adv*.73+6.)));
  float gaps=smoothstep(.48,.77,porous+.27*(pores-.5));
  float threads=1.-smoothstep(.018,.14,abs(pores-.50));
  float broken=foam*(.94-.62*gaps)+.25*threads*smoothstep(.12,.52,v.g)*(1.-foam);
  col=mix(col,cream,clamp(broken,.0,.97));
}
void mark(inout vec3 col,vec2 p){
  vec2 q=p-vec2(467.,236.);
  q.x+=lean*min(q.y,0.);q.y*=1.19; if(abs(q.x)>37.||q.y< -42.||q.y>25.)return;
  vec3 shade=vec3(.15,.28,.32);
  float g=ellipse(q-vec2(4.,3.1),vec2(19.,4.6));col=mix(col,shade,.53*shape(g));
  float rad=length(q*vec2(1.,3.5));
  float rings=pow(max(0.,cos(rad*1.1-tm*(6.2831853*20./19.2))),12.)*smoothstep(10.,15.,rad)*(1.-smoothstep(20.,34.,rad));
  col+=vec3(.17,.17,.13)*rings;
  ink(col,vec3(.57,.20,.18),ellipse(q-vec2(0,0),vec2(15.,4.6)));
  ink(col,vec3(.98,.48,.27),ellipse(q-vec2(0,-3.3),vec2(15.4,4.5)));
  ink(col,vec3(1.,.74,.43),ellipse(q-vec2(0,-4.1),vec2(11.4,3.0)));
  float width=mix(4.6,9.6,sat((q.y+24.)/20.));
  float body=max(abs(q.x)-width,max(-24.-q.y,q.y+3.6-1.3*cos(q.x*.16)));
  vec3 red=mix(vec3(.98,.35,.20),vec3(.52,.17,.16),smoothstep(-width,width,q.x));
  if(q.y>-17.+q.x*.05&&q.y< -11.+q.x*.05)red=mix(vec3(1.,.88,.62),vec3(.72,.59,.47),smoothstep(-width,width,q.x));
  ink(col,red,body);ink(col,vec3(.29,.23,.25),box(q-vec2(0,-26.5),vec2(3.,2.8)));
  ink(col,vec3(1.,.79,.38),box(q-vec2(0,-30.6),vec2(1.6,2.5)));
  ink(col,vec3(1.,.93,.66),length(q-vec2(0.,-33.))-2.);
}
float widthAt(float x){return (12.6+3.3*sin(sat((x+38.)/80.)*PI))*(1.-pow(sat((x-4.)/41.),1.32));}
float hull(vec2 l){return max(abs(l.y)-widthAt(l.x),max(-37.-l.x,l.x-45.));}
vec2 localP(vec2 p,float height){

  vec3 axis=vec3(forward.x,0.,forward.y),port=vec3(-forward.y,0.,forward.x);
  vec3 side=port*cos(boat.w)-vec3(0.,sin(boat.w),0.);
  vec3 normal=port*sin(boat.w)+vec3(0.,cos(boat.w),0.);
  vec3 origin=worldAt(boat.xy,hullLevel);
  vec3 point=eye+ray*dot(origin+normal*height-eye,normal)/dot(ray,normal)-origin;
  point.xz-=(chart(atLevel(ray,0.))-p)*vec2(1.,1./.65);
  return vec2(dot(point,axis),dot(point,side));
}
void racer(inout vec3 col,vec2 p){
  if(abs(p.x-boat.x)>53.||abs(p.y-boat.y)>43.)return;
  vec2 shadow=localP(p-vec2(4.4,4.3),0.);
  col=mix(col,vec3(.047,.16,.20),.60*(1.-smoothstep(-.5,2.,hull(shadow))));
  vec2 e=localP(p,2.);ink(col,vec3(.10,.18,.21),box(e-vec2(-38.5,0),vec2(5.9,5.5)));
  ink(col,vec3(.65,.71,.65),box(e-vec2(-41,0),vec2(1.,4.4)));
  vec2 l=localP(p,0.);ink(col,vec3(.55,.17,.15),hull(l));
  l=localP(p,5.);
  float surface=hull(l); vec3 deck=vec3(.99,.86,.64);
  if(l.x>9.||l.x< -25.)deck=mix(vec3(.97,.31,.16),vec3(.73,.17,.12),sat(l.y/35.+.4));
  if(l.x>9.&&abs(l.y)<mix(2.4,.1,sat((l.x-9.)/34.)))deck=vec3(1.,.91,.70);
  if(l.x< -26.&&l.x> -34.&&abs(l.y)<8.9)deck=mix(vec3(.55,.32,.15),vec3(.89,.59,.30),.43+.25*sin(l.y*2.5));
  ink(col,vec3(.28,.22,.20),surface);ink(col,deck,surface+.83);
  vec2 cab=localP(p,5.4);
  ink(col,vec3(.092,.17,.17),box(cab-vec2(-8,0),vec2(15.,10.4))+.25);
  for(int i=0;i<3;i++){vec2 seat=localP(p,6.5);vec2 pos=i==0?vec2(-19,0):vec2(-8,i==1?-5.:5.);
    vec2 halfsize=i==0?vec2(3.2,8.):vec2(3.3,3.2);
    ink(col,vec3(.73,.44,.24),box(seat-pos,halfsize));ink(col,vec3(1.,.87,.62),box(seat-pos+vec2(1.9,0),vec2(1.0,halfsize.y)));}
  vec2 life=localP(p,10.)-vec2(-7.,-4.2);
  ink(col,vec3(.94,.65,.26),ellipse(life,vec2(4.,3.4)));
  vec2 head=localP(p,14.)-vec2(-5.7,-4.2);
  ink(col,vec3(.18,.25,.30),ellipse(head,vec2(2.65,2.3)));
  vec2 glass=localP(p,7.7);
  float edge=min(12.5,(12.1-abs(glass.y)*.31));
  float wind=max(abs(glass.y)-12.0,max(1.0-glass.x,glass.x-edge));
  ink(col,vec3(.10,.26,.30),wind);
  ink(col,mix(vec3(.23,.51,.53),vec3(.57,.76,.70),sat(.5-glass.y/24.)),wind+1.3);
  ink(col,vec3(.97,.87,.64),max(abs(glass.y)-11.,abs(glass.x-edge)-.65));
}
void atlasShape(inout vec3 col,vec2 p,vec2 where,vec2 cell,vec2 size){
  vec2 q=p-where;if(any(lessThan(q,vec2(0)))||any(greaterThanEqual(q,size)))return;
  vec4 c=texture(bayTex,(cell+q)/vec2(640.,608.));col=mix(col,c.rgb,c.a);
}
void bay(inout vec3 col,vec2 p){
  float i=sailData.z;
  vec2 st=sailData.xy-vec2(cos(sailData.w),.65*sin(sailData.w))*19.;
  if(distance(st,p)<18.){
    vec2 v=vec2(cos(sailData.w),.65*sin(sailData.w)),side=vec2(-v.y,v.x);
    float line=min(seg(p,st,st-v*11.+side*3.6),seg(p,st,st-v*11.-side*3.6));
    col=mix(col,vec3(.81,.86,.71),.45*(1.-smoothstep(.28,1.15,line)));
  }
  atlasShape(col,upright(sailData.xy,0.),sailData.xy-vec2(44.,48.),vec2(mod(i,7.)*88.,128.+floor(i/7.)*68.),vec2(88.,68.));
  atlasShape(col,upright(vec2(172.,sparData.y),0.),vec2(148.,sparData.y-46.),vec2(mod(sparData.x,8.)*64.,476.+floor(sparData.x/8.)*64.),vec2(64.));
  atlasShape(col,p,vec2(574.,327.),vec2(0.),vec2(220.,120.));
}
void main(){

  vec2 ndc=2.*gl_FragCoord.xy/res-1.;
  ray=viewRay(ndc);
  vec2 p=chart(atLevel(ray,0.));
  vec2 waterPos=p;
  bool backdrop=p.y<seaY;
  vec3 col;
  if(backdrop){
    float backZ=(seaY-225.)/.65;
    vec3 hit=eye+ray*((backZ-eye.z)/ray.z);
    p=vec2(hit.x+400.,seaY-.76*hit.y);
    col=sky(p);
  }else{
    col=sea(p);wake(col,p);
  }
  if(rockPass==1){
    float z=surface.z;
    vec2 ground=surface.xy;
    p=ground-vec2(0.,z*.759934);
    vec2 uv=p/vec2(800.,450.);
    vec4 painted=texture(rocksTex,uv);
    vec4 rock=vec4(mix(tint,painted.rgb,painted.a*.76),1.);
    {      vec2 hu=localUV(ground);
      vec3 state=texture(waterSheet,hu).rgb,flow=texture(sheetFlow,hu).rgb;
      float head=state.r*24.-8.-z;
      float cover=smoothstep(-.32,.83,head);
      float damp=state.b*(1.-smoothstep(6.,10.,z));
      float zone=shoreBlend(ground);
      vec3 stone=rock.rgb*mix(vec3(1.),vec3(.68,.73,.73),damp);
      vec2 velocity=(flow.rg-.5)*45.;
      float thickness=clamp(head,0.,3.);
      vec2 offset=(velocity*.048+vec2(sin(ground.y*.36+tm*1.30899694),cos(ground.x*.27-tm*.65449847))*.25)*thickness;
      vec4 through=texture(rocksTex,(p+offset)/vec2(800.,450.));
      vec3 throughColor=mix(rock.rgb,through.rgb,through.a*.67);
      vec3 underwater=throughColor*vec3(.74,.90,.88)+vec3(.021,.044,.040);
      stone=mix(stone,underwater,cover*.90);
      vec2 waterPoint=p+vec2(0.,.759934*clamp(state.r*24.-8.,-1.,8.));
      vec2 surfaceUV=localUV(waterPoint);
      vec3 surfaceState=texture(waterSheet,surfaceUV).rgb;
      float white=waterLace(waterPoint,surfaceState.g,(texture(sheetFlow,surfaceUV).rg-.5)*45.);
      stone=mix(stone,vec3(.87,.91,.82),white*cover*.71);
      rock.rgb=mix(rock.rgb,stone,zone);
    }
    col=rock.rgb; p=waterPos;
  }
  if(backdrop && rockPass==0) {
    vec2 q=p-vec2(689,53.);
    float tower=max(abs(q.x)-mix(2.4,4.,sat((q.y+21.)/25.)),max(-20.-q.y,q.y-3.));
    ink(col,q.y< -7.&&q.y> -12.?vec3(.74,.38,.32):vec3(.95,.81,.65),tower);
    ink(col,vec3(.39,.31,.38),box(q-vec2(0,-21),vec2(4.6,1.4)));
    ink(col,vec3(1.,.84,.52),box(q-vec2(0,-24),vec2(2.4,2.)));
    ink(col,vec3(.45,.33,.37),seg(q,vec2(-4,-26),vec2(3.8,-26))-.8);
    for(int i=0;i<3;i++){float j=float(i);vec2 b=p-vec2(358.+j*(18.+10.*j)+sin(tm*.32724923475+j)*4.,34.+sin(j*4.1)*5.);
      float bird=min(seg(b,vec2(-3.6,-1.6),vec2(0,.5)),seg(b,vec2(0,.5),vec2(3.8,-1.7)));
      ink(col,vec3(.44,.36,.39),bird-.44);}
  }
  p=waterPos; bay(col,p);
  if(boat.y>236.){mark(col,upright(vec2(467.,236.),1.1+markHeave));racer(col,p);}else{racer(col,p);mark(col,upright(vec2(467.,236.),1.1+markHeave));}
  color=vec4(col,1.);
}`;
export async function create(canvas,route,pose,course){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('WebGL 2 unavailable');
  function compile(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const [textures,ocean,clock]=await Promise.all([coastalTextures(),oceanCode(),loadWaveClock()]);
  textures.push(clock,await imageAsset('bay-details.png'));
  const prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,vert));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,frag.replace("__OCEAN_SOURCE__",ocean)));gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
  ['spectrumTex','opticsTex','seabedTex','rocksTex','waveClockTex','bayTex'].forEach((name,i)=>{
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,textures[i]);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(prog,name),i);
  });
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(prog,'position');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  const uniform=n=>gl.getUniformLocation(prog,n),u={};for(const n of ['tm','res','boat','forward','markHeave','sailData','sparData'])u[n]=uniform(n);
  gl.uniform2f(u.res,canvas.width,canvas.height);gl.viewport(0,0,canvas.width,canvas.height);

  const rocks=await(await window.localFetch('./rocks.json')).json(), vertices=[];
  for(const rock of rocks)for(const face of rock.faces){
    const rgb=[1,3,5].map(i=>parseInt(face.c.slice(i,i+2),16)/255);
    for(const p of face.p)vertices.push(...p,...rgb);
  }
  const stoneVao=gl.createVertexArray();gl.bindVertexArray(stoneVao);
  const stoneBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,stoneBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  for(const [n,offset] of [['rockPoint',0],['rockTint',12]]){
    const loc=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,offset);
  }
  const shore=createShore(await (await localFetch('reef.bin')).arrayBuffer()),wake=createWake(shore);
  const drawCourse=coursePass(gl,compile,course);
  const spray=sprayPass(gl,compile,canvas,wake);
  function liveTexture(unit,name,width,height,data){
    gl.useProgram(prog);gl.activeTexture(gl.TEXTURE0+unit);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    gl.uniform1i(uniform(name),unit);
    return ()=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);};
  }
  const wakeUpload=liveTexture(6,'wakeMap',360,255,wake.pixels);
  const levelUpload=liveTexture(12,'waterSheet',108,208,shore.surface);
  const flowUpload=liveTexture(13,'sheetFlow',108,208,shore.flow);
  for(const [index,name,file] of [[7,'scatterLow','scatter-0.png'],[8,'scatterHigh','scatter-1.png'],[10,'rockReflection','rock-reflection.png']]){
    const im=await imageAsset(file);gl.activeTexture(gl.TEXTURE0+index);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    gl.useProgram(prog);gl.uniform1i(uniform(name),index);
  }
  gl.useProgram(prog);gl.uniform1i(uniform('wakeMap'),6);
  const cell=uniform('wakeCell'),frameUniform=uniform('routeFrame');const dbg=gl.getExtension('WEBGL_debug_renderer_info');
  return {device:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'WebGL2',draw(f){
    const p=helm.pose(pose,f,f),t=helm.manual?helm.waterTime:f/30;
    wake.update(f,p,pose);shore.pack();wakeUpload();levelUpload();flowUpload();
    const ahead=pose(f+12),aim=[202+.51*ahead[0]-400,0,(222+.23*(ahead[1]-236)-225)/.65];
    const arm=[54+435*.085*Math.sin(f*2*Math.PI/576-.6),275,488];
    const eye=arm.map((v,i)=>aim[i]+v);
    const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
    const gaze=norm(arm.map(x=>-x)),across=norm([-gaze[2],0,gaze[0]]);
    const upCam=[-across[2]*gaze[1],across[2]*gaze[0]-across[0]*gaze[2],across[0]*gaze[1]];
    const camera={eye,gaze,across,upCam};
    gl.useProgram(prog);for(const [key,v] of Object.entries(camera))gl.uniform3fv(uniform(key),v);
    const level=1.18+waveHeight(p[0],p[1],t);gl.uniform1f(uniform('hullLevel'),level);gl.useProgram(prog);gl.bindVertexArray(vao);gl.uniform1f(u.markHeave,Math.max(-2.8,Math.min(2.8,wake.height(467,236/.65)*.7))); gl.uniform1f(uniform('lean'),Math.max(-.31,Math.min(.31,(wake.height(475,236/.65)-wake.height(459,236/.65))*.055)));gl.uniform1f(u.tm,t);gl.uniform4f(u.boat,p[0],p[1],p[2],p[3]);gl.uniform2f(u.forward,Math.cos(p[2]),Math.sin(p[2]));
    const mark=harborPose(t);gl.uniform4f(u.sailData,mark.x,mark.sailY,mark.sail,mark.heading);gl.uniform2f(u.sparData,mark.flag,mark.buoyY);
    
    gl.uniform1i(uniform('rockPass'),0);
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.uniform1i(uniform('rockPass'),1);gl.bindVertexArray(stoneVao);gl.enable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);drawCourse(camera,p,level,t,waveHeight);gl.disable(gl.DEPTH_TEST);spray(f,camera);
  }};
}
