export function sprayPass(gl,compile,canvas,contacts){
  const vertex=`#version 300 es
  in vec4 instance;in float opacity;out float strength;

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

  uniform float scale;void main(){gl_Position=clipPoint(worldAt(instance.xy,instance.z/.76));
  gl_PointSize=max(1.,instance.w*scale*1.76*450./(2.*lens*gl_Position.w));strength=opacity;}`;
  const fragment=`#version 300 es
  precision mediump float;in float strength;out vec4 col;
  void main(){vec2 q=(gl_PointCoord-.5)*vec2(2.1,2.85);float a=1.-smoothstep(.29,1.,dot(q,q));
  col=vec4(mix(vec3(.67,.84,.81),vec3(1.,.96,.81),strength),a*strength*.90);}`;
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  const points=new Float32Array(420*5);gl.bufferData(gl.ARRAY_BUFFER,points.byteLength,gl.DYNAMIC_DRAW);
  const attr=gl.getAttribLocation(program,'instance'),op=gl.getAttribLocation(program,'opacity');
  gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(op);gl.vertexAttribPointer(op,1,gl.FLOAT,false,20,16);
  gl.useProgram(program);gl.uniform1f(gl.getUniformLocation(program,'scale'),canvas.width/800);gl.bindVertexArray(null);
  return function(frame,camera){
    let n=0;contacts.visit(frame,(x,y,jump,radius,a)=>{points.set([x,y,jump,radius,a],n*5);n++;});
    gl.useProgram(program);for(const [key,v] of Object.entries(camera))gl.uniform3fv(gl.getUniformLocation(program,key),v);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,points.subarray(0,n*5));
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.POINTS,0,n);gl.disable(gl.BLEND);gl.bindVertexArray(null);
  };
}
