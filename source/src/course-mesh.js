// Static low-poly race meshes share the sea camera. Only uniforms change per frame.
const vertex = `#version 300 es
in vec3 point, tint; in float groupId, cloth;
uniform vec3 eye, across, upCam, gaze;
uniform float clock, lift[5], caught[5];
out vec3 color, world;
void main(){
 int id=int(groupId+.5);
 world=vec3(point.x-400.,point.y+lift[id],point.z-225./.65);
 float flutter=max(0.,cloth);
 world.z+=flutter*sin(clock*4.5+point.x*.19)*1.25;
 world.y+=flutter*sin(clock*4.+point.x*.27)*.85;
 if(id>0 && id<4 && caught[id]>=0.) world.y-=smoothstep(0.,.32,caught[id])*36.;
 if(cloth<0.)world.y=caught[0]>=0.?-3.:.6;
 color=tint;
 if(id==0 && tint.r>1.) color=caught[0]>=0.?vec3(.34,1.,.58):vec3(1.,.81,.32);
 vec3 rel=world-eye;float z=dot(rel,gaze);
 gl_Position=vec4(dot(rel,across)/(.28674538576*1.77777778),dot(rel,upCam)/.28674538576,1.00080032*z-2.00080032,z);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 color,world;out vec4 pixel;
uniform vec3 eye, vessel;uniform vec2 heading;
void main(){
 if(world.y<-.7)discard;
 // The boat is drawn analytically in the sea shader. Resolve its deck in front
 // of course fragments here; rocks and the race meshes use the depth buffer.
 vec3 ray=world-eye;
 float t=(vessel.y+4.-eye.y)/ray.y;
 if(t>0. && t<1.){
   vec2 rel=(eye+t*ray).xz-vessel.xz;
   float f=dot(rel,heading), s=dot(rel,vec2(-heading.y,heading.x));
   float width=(12.6+3.3*sin(clamp((f+38.)/80.,0.,1.)*3.14159))*(1.-pow(clamp((f-4.)/41.,0.,1.),1.32));
   if(f>=-37. && f<=45. && abs(s)<width)discard;
 }
 pixel=vec4(color,1.);
}`;

export function coursePass(gl,compile,course) {
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]])
    gl.attachShader(program,compile(type,src));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const data=[];
  let id=0;
  const cream=[.98,.89,.68],gold=[.95,.63,.21],brass=[.62,.38,.15],dark=[.17,.27,.28];
  function face(a,b,c,color,shade=1,flutter=[0,0,0]){
    [a,b,c].forEach((v,i)=>data.push(...v,...color.map(x=>x*shade),id,flutter[i]));
  }
  function ring(p,bottom,top,r0,r1,color,sides=16){
    for(let i=0;i<sides;i++){
      const a=2*Math.PI*i/sides,b=2*Math.PI*(i+1)/sides;
      const v=(angle,r,h)=>[p[0]+Math.cos(angle)*r,h,p[1]+Math.sin(angle)*r];
      const q=v(a,r0,bottom),s=v(b,r0,bottom),u=v(a,r1,top),w=v(b,r1,top);
      const light=.81+.17*Math.cos(a+2.3);
      face(q,s,u,color,light);face(u,s,w,color,light);face(u,w,[p[0],top,p[1]],color);
    }
  }
  function pennant(p,h,len,color){
    for(let i=0;i<5;i++){
      const a=i/5,b=(i+1)/5;
      const pt=(t,low)=>[p[0]+len*t,h-2*t-(low?7*(1-t):0),p[1]+2*t];
      face(pt(a,0),pt(a,1),pt(b,0),color,.98,[a,a,b]);
      if(i<4)face(pt(b,0),pt(a,1),pt(b,1),color,.90,[b,a,b]);
    }
  }
  const lamp=course.gate.lamp;
  ring(lamp,-2,2,11,11,gold);ring(lamp,2,10,8.5,5.5,gold);
  ring(lamp,6,8.5,7.6,6.7,cream);ring(lamp,10,28,1.5,1.1,dark);
  pennant(lamp,25,11,gold);ring(lamp,27,30,4.5,4.5,brass);
  const light=[2.9,1.,.4];
  ring(lamp,29,31,3.9,5.1,light);ring(lamp,31,35,5.1,4.8,light);
  ring(lamp,35,37.5,4.8,2.3,light);ring(lamp,37.5,38,2.3,.9,cream);
  const [gx,gz]=course.gate.center;
  for(let x=gx-31;x<gx+33;x+=8){
    const a=[x,0,gz-.65],b=[x+4,0,gz-.65],c=[x,0,gz+.65],d=[x+4,0,gz+.65];
    face(a,b,c,cream,.9,[-1,-1,-1]);face(c,b,d,cream,.9,[-1,-1,-1]);
  }
  for(const [i,p] of course.flags.entries()){
    id=i+1;ring(p,-1.2,1.7,4.6,4.4,gold);
    ring(p,1.7,24,.92,.72,cream);pennant(p,24,14,[[1,.66,.15],[.98,.47,.18],[1,.79,.28]][i]);
  }
  id=4;const {center,normal,halfWidth}=course.finish,side=[-normal[1],normal[0]];
  const at=(s,f,h)=>[center[0]+s*side[0]+f*normal[0],h,center[1]+s*side[1]+f*normal[1]];
  for(let i=0;i<12;i++)for(let j=0;j<2;j++){
    const s=-halfWidth+7*i,f=-7+7*j, tone=(i+j)%2?cream:dark;
    const a=at(s,f,.55),b=at(s+7,f,.55),c=at(s,f+7,.55),d=at(s+7,f+7,.55);
    face(a,b,c,tone);face(c,b,d,tone);
  }
  for(const sign of [-1,1]){
    const v=at(sign*(halfWidth+4),0,0),p=[v[0],v[2]];
    ring(p,-1,1.8,3.8,3.6,dark);ring(p,1,18,.95,.72,cream);pennant(p,18,10,gold);
  }
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  for(const [name,size,offset] of [['point',3,0],['tint',3,12],['groupId',1,24],['cloth',1,28]]){
    const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,offset);
  }
  const u=Object.fromEntries(['eye','across','upCam','gaze','vessel','heading','clock','lift[0]','caught[0]'].map(n=>[n,gl.getUniformLocation(program,n)]));
  const anchors=[lamp,...course.flags,center];
  return (camera,boat,hullLevel,time,waveHeight)=>{
    gl.useProgram(program);gl.bindVertexArray(vao);
    for(const [key,v] of Object.entries(camera))gl.uniform3fv(u[key],v);
    gl.uniform1f(u.clock,time);gl.uniform3f(u.vessel,boat[0]-400,hullLevel,(boat[1]-225)/.65);
    gl.uniform2f(u.heading,Math.cos(boat[2]),Math.sin(boat[2]));
    gl.uniform1fv(u['lift[0]'],anchors.map(([x,z],i)=>i===4?0:waveHeight(x,z*.65,time)*.33));
    gl.uniform1fv(u['caught[0]'],course.hits.map(t=>t===null?-1:course.now-t));
    gl.drawArrays(gl.TRIANGLES,0,data.length/8);
  };
}
