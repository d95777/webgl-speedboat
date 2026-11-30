// Common hydrography and physical data, consumed by distinct native renderers.
float shoreX(float y){
    return 855.-.5*(y-100.)-122.*exp(-((y-267.)/92.)*((y-267.)/92.))+8.*sin(y*.035)+4.*cos(y*.074+1.3);
}
vec2 atlasUV(vec2 p,float band,float frame){
    float scale=band<.5?510.:(band<1.5?153.:51.);
    vec2 tile=vec2(mod(frame,12.),floor(frame/12.)+band*8.);
    vec2 g=p*vec2(1.,1./.65);
    g+=vec2(sin(g.y*.0081+g.x*.0018+band*1.37),sin(g.x*.0077-g.y*.0034+band))*(5.+band*7.);
    return (tile*98.+1.5+fract(g/scale)*96.)/vec2(1176.,2352.);
}
vec3 waveRaw(vec2 p,float band,float time){
    float f=mod(time*96./19.2,96.),i=floor(f);
    return mix(TEX(spectrumTex,atlasUV(p,band,i)).rgb,TEX(spectrumTex,atlasUV(p,band,mod(i+1.,96.))).rgb,fract(f))*2.-1.;
}
vec2 optic(vec2 p,float band,float time){
    float f=mod(time*96./19.2,96.),i=floor(f);
    return mix(TEX(opticsTex,atlasUV(p,band,i)).rg,TEX(opticsTex,atlasUV(p,band,mod(i+1.,96.))).rg,fract(f));
}
// 用周期偏移表现小范围风扰，主浪相位始终向岸推进。
float eddyTime(float t){return sin(t*.32724923475)/.32724923475;}
float coastHash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float coastNoise(vec2 p){vec2 b=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(coastHash(b),coastHash(b+vec2(1,0)),f.x),mix(coastHash(b+vec2(0,1)),coastHash(b+1.),f.x),f.y);}
float rockD(vec2 p,vec4 item){
    vec2 v=(p-item.xy)/item.zw;
    return (length(v)-.95-.07*sin(atan(v.y,v.x)*5.))*min(item.z,item.w);
}
float reefDistance(vec2 p){
    return min(min(rockD(p,vec4(636,259,23,15)),rockD(p,vec4(664,205,26,17))),
           min(min(rockD(p,vec4(609,320,14,10)),rockD(p,vec4(699,367,17,11))),
               min(rockD(p,vec4(717,149,17,9)),rockD(p,vec4(673,300,9,6)))));
}
__SHORE_WAVES__
vec3 coastSea(vec2 p,float time,vec2 facetNormal,float facetMix){
    float dist=shoreX(p.y)-p.x;
    float tide=runningTide(p,time),waterDist=dist+tide;
    float grain=coastNoise(p*vec2(.21,.30));
    vec2 bedUV=clamp(p/vec2(800,450),vec2(.001),vec2(.999));
    vec3 bare=TEX(seabedTex,bedUV).rgb;
    if(waterDist<-.8){
        float wet=1.-smoothstep(0.,14.+4.*sin(p.y*.074),-waterDist);
        return bare*mix(vec3(1.02,1.,.96),vec3(.80,.78,.69),wet*.80);
    }
    vec3 a=waveRaw(p,0.,time),b=waveRaw(p,1.,time),c=waveRaw(p,2.,time);
    float swell=(a.x*6.15+b.x*2.17+c.x*.78);
    float damp=mix(.27,1.,smoothstep(1.,103.,waterDist));
    vec2 slope=(a.yz+b.yz+c.yz)*.50*damp;
    vec2 lightingSlope=mix(slope,facetNormal,facetMix);
    vec2 opA=optic(p,0.,time),opB=optic(p,1.,time),opC=optic(p,2.,time);
    float broadBank=15.*exp(-pow((p.x-225.)/112.,2.)-pow((p.y-344.)/63.,2.));
    float depth=max(0.,waterDist*(.020+.004*sin(p.y*.026))-.08*broadBank);
    vec2 displaced=clamp((p+slope*min(depth,3.6)*13.)/vec2(800,450),vec2(.001),vec2(.999));
    vec3 bed=TEX(seabedTex,displaced).rgb;
    float focus=smoothstep(.29,.79,opB.g*.72+opC.g*.42);
    bed+=vec3(.28,.25,.16)*focus*smoothstep(.09,.58,depth)*exp(-depth*.38);
    vec3 trans=exp(-depth*vec3(.67,.25,.17));
    vec3 lagoon=mix(vec3(.085,.54,.53),vec3(.055,.31,.38),smoothstep(1.,9.,depth));
    vec3 result=bed*trans+lagoon*(1.-trans);
    float horizon=1.-smoothstep(0.,81.,p.y-70.);
    vec3 norm=normalize(vec3(-lightingSlope.x,1.,-lightingSlope.y));
    vec3 view=normalize(vec3(0.,.65,.76));
    float fres=.025+.975*pow(1.-clamp(dot(norm,view),0.,1.),5.);
    result=mix(result,vec3(.73,.80,.77),clamp(fres+.30*horizon,0.,.85));
    result+=vec3(.10,.22,.22)*clamp(-.57*lightingSlope.y-.37*lightingSlope.x,-.28,.54);
    float shineRegion=.11+.89*exp(-pow(abs(p.x-236.)/(18.+(p.y-70.)*.23),1.48));
    float alignment=lightingSlope.y*.90-lightingSlope.x*.33;
    float glints=smoothstep(.10,.26,alignment)*smoothstep(.03,.20,alignment+(.44-c.x)*.065);
    result=mix(result,vec3(1.,.88,.66),min(.90,glints*shineRegion*(.85+.10*grain)));
    float ridged=.55*opA.r+.34*opB.r+.16*opC.r+.16*max(opA.r,opB.r);
    float gathering=.57+.43*coastNoise(p*.013+eddyTime(time)*.043);
    float foam=smoothstep(.29,.65,ridged)*gathering*smoothstep(.34,.69,grain*.53+coastNoise(p*.113+eddyTime(time)*.04)*.47);
    result=mix(result,vec3(.77,.88,.84),foam*.64*damp);
    float coastLine=exp(-pow((waterDist-2.-grain*2.)/(2.1+grain*2.),2.));
    float recede=exp(-pow((waterDist-(13.+2.2*sin(p.y*.093+time*1.308996939)))/2.1,2.));
    float rd=reefDistance(p),contact=0.;
    if(rd>-3.&&rd<26.){
        float crestPhase=fract(rd*.065-time*(8./19.2)+.09*sin(p.y*.13));
        contact=(1.-smoothstep(1.,7.,abs(rd-1.4)))*(.28+.45*smoothstep(-1.,1.,swell))+
            (1.-smoothstep(.029,.118,abs(crestPhase-.32)))*(1.-smoothstep(5.,26.,rd))*.78;
    }
    float lace=smoothstep(.26,.67,grain*.63+coastNoise(p*.087+vec2(eddyTime(time)*.09,0.))*.37);
    result=mix(result,vec3(.96,.96,.82),clamp(coastLine*(.5+.52*lace)+recede*.62*lace+contact*lace,0.,.96));
    return mix(vec3(.81,.72,.62),result,.41+.59*smoothstep(0.,57.,p.y-70.));
}

