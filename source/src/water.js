export function waterSeal(face){
  const c=document.createElement('canvas');c.width=960;c.height=540;
  const gl=c.getContext('webgl2',{alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,'#version 300 es\nin vec2 pos;void main(){gl_Position=vec4(pos,0,1);}'],[gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
uniform sampler2D bed,face;
uniform float t;
out vec4 pixel;
float band(float v,float w){return exp(-v*v/(w*w));}
void main(){
 vec2 screen=vec2(gl_FragCoord.x,540.-gl_FragCoord.y);
 vec2 base=(screen-vec2(480,270))/vec2(121.,88.);
 float r=length(base),a=atan(base.y,base.x),age=max(0.,t);
 float life=smoothstep(0.,5.,t)*(1.-smoothstep(33.,41.,t));
 float ridge=age*.087+.028*sin(a*6.+age*.18);
 float phase=r-ridge;
 float swell=band(phase,.13)+.33*band(phase+.25,.08);
 vec2 normal=normalize(base+.0001);
 vec2 q=base+normal*swell*.115+vec2(sin(base.y*17.+age*.15),cos(base.x*14.+age*.22))*.012;
 float d=length(q);
 vec2 uv=q*vec2(.65,.53)+vec2(.5,.51);
 vec4 sampleFace=texture(face,clamp(uv,.001,.999));
 float mask=sampleFace.a*float(all(greaterThan(uv,vec2(0)))&&all(lessThan(uv,vec2(1))));
 float l=sampleFace.r;
 float ledge=(l-texture(face,clamp(uv-vec2(.010,.013),.001,.999)).r)*2.5;
 vec2 bend=normal*6.*swell;
 vec3 sea=texture(bed,(screen+bend)/vec2(960,540)).rgb;
 float line=.5+.5*sin(17.*q.y+3.*sin(5.*q.x+age*.14)-age*.20);
 float rim=band(d-.966,.016)+.55*band(d-.89,.011)+band(d-.923,.012)*smoothstep(.10,.67,cos(a*38.));
 vec3 relief=mix(vec3(.06,.27,.26),vec3(.90,.79,.40),l*.93)+vec3(.35,.28,.08)*ledge;
 relief+=vec3(.15,.17,.065)*pow(line,8.)+.13*(sea-.3);
 vec3 outc=mix(sea,relief,mask*.90);outc+=vec3(.58,.58,.19)*rim;
 outc+=vec3(.27,.49,.33)*band(phase,.026);
 float exposed=1.-smoothstep(ridge-.13,ridge+.06,r);
 float alpha=max((mask*.96+rim)*exposed,clamp(swell,0.,1.)*.95)*life;
 pixel=vec4(outc,clamp(alpha,0.,1.));
}`]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(program,sh);
  }
  gl.linkProgram(program);gl.useProgram(program);
  const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const p=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
  function unit(i,name,pic){
    gl.activeTexture(gl.TEXTURE0+i);const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const b of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,b,gl.CLAMP_TO_EDGE);
    for(const b of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,b,gl.LINEAR);
    if(pic)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);
    gl.uniform1i(gl.getUniformLocation(program,name),i);return tex;
  }
  const bed=unit(0,'bed');unit(1,'face',face);const time=gl.getUniformLocation(program,'t');
  return (im,n)=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,bed);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);gl.uniform1f(time,n);gl.drawArrays(gl.TRIANGLES,0,3);return c;};
}
