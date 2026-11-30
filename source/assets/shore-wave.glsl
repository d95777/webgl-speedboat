const float INCOMING_RATE=1.308996939;
vec3 arrivalSample(vec2 p){
    vec2 grid=vec2((p.x+162.)/3.,(p.y/.65+324.)/3.);
    return TEX(waveClockTex,(grid+.5)/vec2(374.,509.)).rgb;
}
float arrivalTime(vec2 p){
    vec2 v=arrivalSample(p).rg;
    return dot(v,vec2(127.501945525,.498054475))-32.;
}
float incomingPhase(vec2 p,float t){return (arrivalTime(p)-t)*INCOMING_RATE;}
vec2 travelGradient(vec2 p){
    return vec2(arrivalTime(p+vec2(3.,0.))-arrivalTime(p-vec2(3.,0.)),
                arrivalTime(p+vec2(0.,1.95))-arrivalTime(p-vec2(0.,1.95)))/6.;
}
float swellSize(vec2 p,float t){
    float d=shoreX(p.y)-p.x;
    float group=.86+.14*cos(.0043*p.x+.0122*p.y-.32724923475*t);
    return (1.02+1.14*smoothstep(4.,128.,d))*group*smoothstep(68.,99.,p.y);
}
float incomingHeight(vec2 p,float t){
    float a=incomingPhase(p,t);
    return swellSize(p,t)*(cos(a)+.17*cos(2.*a)+.045*cos(3.*a));
}
vec2 incomingSlope(vec2 p,float time,float phase,vec2 dt){
    return -swellSize(p,time)*INCOMING_RATE*(sin(phase)+.34*sin(2.*phase)+.135*sin(3.*phase))*dt;
}
float runningTide(vec2 p,float t){
    float a=incomingPhase(vec2(shoreX(p.y),p.y),t);
    return 1.+5.45*cos(a+.32)+.92*cos(2.*a+.54);
}
float breakerBand(float phase,float distanceToBeach){
    return smoothstep(.70,.995,cos(phase))*(1.-smoothstep(7.,55.,distanceToBeach));
}

