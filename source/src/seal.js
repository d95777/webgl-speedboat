const vs='#version 300 es\nin vec2 pt;void main(){gl_Position=vec4(pt,0.,1.);}';
const fs=`#version 300 es
precision highp float;
uniform sampler2D scene;
uniform vec2 center,axisX,axisZ,stern,hull,fore,side;
uniform float age,amp;
out vec4 pixel;
float sat(float x){return clamp(x,0.,1.);}
float band(float d,float w){return exp(-d*d/(w*w));}
float segment(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/max(.001,dot(v,v)),0.,1.));}
vec2 uv(vec2 p){return p/vec2(960,540);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,540.-gl_FragCoord.y);
 vec2 q=inverse(mat2(axisX,axisZ))*(p-center);
 float life=smoothstep(-.18,.07,age)*(1.-smoothstep(.94,1.22,age));
 vec2 ship=normalize(fore);vec2 rel=p-hull;
 vec2 boat=vec2(dot(rel,ship)/max(25.,length(fore)*1.08),dot(rel,vec2(-ship.y,ship.x))/max(11.,length(side)*1.20));
 float occ=smoothstep(.88,1.14,length(boat));
 vec3 water=texture(scene,uv(p)).rgb;
 float clear=smoothstep(-.05,.105,max(water.g,water.b)-water.r)*occ;
 float r=length(q),ang=atan(q.y,q.x),wobble=sin(ang*5.+age*6.)*.7+sin(.31*q.x+.86*age)*.9;
 float head=8.+max(age,0.)*89.,delta=r-head-wobble;
 vec2 normal=normalize(q+.001);
 vec2 disp=mat2(axisX,axisZ)*normal*clamp(delta/6.,-1.,1.)*band(delta,8.)*6.;
 vec3 bed=texture(scene,uv(p+disp*clear)).rgb;
 vec2 ink=q+vec2(sin(q.y*.23+age*8.),cos(q.x*.19-age*7.))*1.65;
 float radius=length(ink),theta=atan(ink.y,ink.x);
 float outer=band(radius-27.,1.3)+.65*band(radius-22.,.9);
 float knurl=band(radius-24.8,.8)*smoothstep(.08,.65,cos(theta*24.-.3));
 float facets=band(radius-(14.+4.*cos(3.*theta+.25)),1.05);
 float mast=segment(ink,vec2(-6.,3.),vec2(0.,-11.));
 float sail=min(min(mast,segment(ink,vec2(0.,-11.),vec2(0.,3.))),segment(ink,vec2(0.,3.),vec2(-6.,3.)));
 sail=min(sail,segment(ink,vec2(-8.,7.),vec2(9.,7.)));
 float reveal=smoothstep(-8.,2.,head-radius)*(.28+.72*band(radius-head,16.)+.60*smoothstep(.12,.35,age));
 float erase=1.-smoothstep(.46,.92,age+.09*sin(theta*3.));
 float rune=min(1.,outer+knurl+facets*.65+band(sail,1.35))*reveal*erase;
 float ripple=(band(delta-2.,1.6)+.35*band(delta+8.,1.6))*(.44+.56*max(0.,dot(normal,vec2(-.5,-.8))));
 vec2 v=stern-center;float len=max(1.,length(v)),along=dot(p-center,v)/len/len;
 vec2 ortho=vec2(-v.y,v.x)/len;
 float sideways=dot(p-center,ortho),stream=0.;
 for(int i=0;i<3;i++){
  float k=float(i),progress=clamp((age-.28-k*.066)/.43,0.,1.);
  float a=clamp(along,0.,1.);
  float curl=sin(a*4.7+k*1.8-age*4.)*sin(a*3.14159)*(10.+k*3.);
  stream+=band(sideways-curl-(k-1.)*2.4,1.4)*band(along-progress,.22)*step(0.,along)*step(along,1.)*smoothstep(.27,.41,age)*(1.-smoothstep(.71,1.0,age));
 }
 float lines=sat(rune+stream);float halo=band(radius-24.,6.)*erase*reveal;
 vec3 lit=mix(bed,vec3(1.,.75,.29),lines*.86)+vec3(.22,.23,.11)*lines+vec3(.12,.085,.014)*halo+vec3(.31,.57,.45)*ripple;
 float mask=sat(max(max(lines*1.8,halo*.46),max(band(delta,9.)*.93,ripple)))*clear*life;
 pixel=vec4(lit,mask);
}`;
export function seaSeal(){
 const c=document.createElement('canvas');c.width=960;c.height=540;
 const gl=c.getContext('webgl2',{alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
 const prog=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(prog,sh);
 }
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const pt=gl.getAttribLocation(prog,'pt');gl.enableVertexAttribArray(pt);gl.vertexAttribPointer(pt,2,gl.FLOAT,false,0,0);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGB8,960,540);
 const u=Object.fromEntries(['center','axisX','axisZ','stern','hull','fore','side','age'].map(n=>[n,gl.getUniformLocation(prog,n)]));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 return (im,m,e,age,project)=>{
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGB,gl.UNSIGNED_BYTE,im);
   const center=project(e.box),ex=project([e.box[0]+1,e.box[1]]),ez=project([e.box[0],e.box[1]+1]);
   for(const [k,v] of Object.entries({center,axisX:sub(ex,center),axisZ:sub(ez,center),stern:project(m.p.map((x,i)=>x-m.d[i]*44)),hull:m.hull[0],fore:sub(m.hull[1],m.hull[0]),side:sub(m.hull[2],m.hull[0])}))gl.uniform2fv(u[k],v);
   gl.uniform1f(u.age,age);gl.drawArrays(gl.TRIANGLES,0,3);return c;
 };
}
