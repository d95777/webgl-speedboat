
import {coastX} from 'boat/coast.js';

// Fixed world grid, in the same two-world-unit spacing as the original water material.
const W=360,H=255,cell=2,minX=105,minZ=133,dt=1/60,capacity=5200;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
export function createWake(shore){
  const N=W*H, heights=new Float32Array(N),velocity=new Float32Array(N),forcing=new Float32Array(N);
  const damping=new Float32Array(N),wet=new Float32Array(N),foam=new Float32Array(N),air=new Float32Array(N);
  const pixels=new Uint8Array(N*4);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const k=y*W+x,edge=clamp(Math.min(x,y,W-1-x,H-1-y)/14,0,1);
    wet[k]=clamp((coastX((minZ+y*cell)*.65)-minX-x*cell+1)/7,0,1);
    damping[k]=.985-.09*(1-edge)-.015*(1-wet[k]);
    pixels[k*4]=128;pixels[k*4+3]=255;
  }

  const make=()=>new Float32Array(capacity);
  const x=make(),z=make(),vx=make(),vz=make(),age=make(),life=make(),mass=make(),phase=make();
  let head=0,seed=11805,time=0,emitted=0,fill=0,carry=0,prev=null,epoch=-1,lastF=-1;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const press=new Float32Array(107*69);
  function lobe(a,b,sx,sz,amp){
    const ax=1/(sx*sx),az=1/(sz*sz);
    return amp*Math.exp(-a*a*ax-b*b*az)*(4*a*a*ax*ax+4*b*b*az*az-2*ax-2*az);
  }
  for(let j=0;j<69;j++)for(let i=0;i<107;i++){
    const a=i-56,b=j-34;
    press[j*107+i]=lobe(a-19,b,12,7.8,8.2)+lobe(a+12,b,22.5,12.2,6.4)+lobe(a+34,b,7,6.4,3.8);
  }
  function clear(){
    shore.reset();heights.fill(0);velocity.fill(0);life.fill(0);forcing.fill(0);
    time=0;head=0;fill=0;emitted=0;seed=11805;prev=null;carry=0;
  }
  function step(px,pz,yaw,power,clock){
    time+=dt;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    if(power>.012){
      const gx=(px-minX)/cell,gy=(pz-minZ)/cell;
      for(let yy=Math.max(1,Math.floor(gy-33));yy<=Math.min(H-2,Math.ceil(gy+33));yy++){
        for(let xx=Math.max(1,Math.floor(gx-33));xx<=Math.min(W-2,Math.ceil(gx+33));xx++){
          const dx=(xx-gx)*cell,dz=(yy-gy)*cell;
          const i=Math.round(dx*c+dz*s)+56,j=Math.round(-dx*s+dz*c)+34;
          if(i>=0&&i<107&&j>=0&&j<69)forcing[yy*W+xx]=press[j*107+i]*power*power;
        }
      }
      carry+=26*power;
      while(carry>=1){
        carry--;const k=head;head=(head+1)%capacity;fill=Math.min(capacity,fill+1);
        const side=(emitted++%27)<15?0:(emitted%2?1:-1);
        const aft=side?-29+random()*39:-45+random()*11,off=side?side*(12+random()*4):(random()+random()+random()-1.5)*7;
        const rear=(side?.13+.60*random():.63+.60*random())*55;
        const out=side?side*(.46+.61*random()+(side>0?.17:0))*56:(random()-.5)*35;
        x[k]=px+c*aft-s*off;z[k]=pz+s*aft+c*off;
        vx[k]=-c*rear-s*out;vz[k]=-s*rear+c*out;
        age[k]=0;life[k]=(side?1.25+random()*1.14:2+random()*1.25);
        mass[k]=(.64+random()*.70)*(side?.96:1.0);phase[k]=random()*6.283;
      }
    }
    for(let k=W+1;k<N-W-1;k++){
      const lap=heights[k-1]+heights[k+1]+heights[k-W]+heights[k+W]-4*heights[k];
      velocity[k]=(velocity[k]*damping[k]+.254*(lap+4*forcing[k]))*wet[k];forcing[k]=0;
    }
    for(let k=W+1;k<N-W-1;k++)heights[k]=(heights[k]+velocity[k])*wet[k];
    shore.advance(clock,heights);
    for(let i=0;i<fill;i++){
      if(age[i]>=life[i])continue;
      age[i]+=dt;vx[i]*=.965;vz[i]*=.965;
      x[i]+=dt*(vx[i]+1.3*Math.cos(phase[i]+age[i]*3));
      z[i]+=dt*(vz[i]+1.7*Math.sin(phase[i]+age[i]*2.2));
    }
  }
  const spread=[.7,1.05,1.55,2.2].map(sigma=>{
    const r=Math.ceil(sigma*2),d=r*2+1,sets=[];
    for(let q=0;q<16;q++){
      const weights=new Float32Array(d*d);let total=0;
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        const v=Math.exp(-((i-(q%4)/4)**2+(j-(q>>2)/4)**2)/(2*sigma*sigma));weights[(j+r)*d+i+r]=v;total+=v;
      }
      for(let i=0;i<weights.length;i++)weights[i]/=total;
      sets.push(weights);
    }return {r,d,sets};
  });
  const curve=Float32Array.from({length:2049},(_,i)=>255*(1-Math.exp(-i/256)));
  function stamp(field,gx,gy,kernel,amount){
    const cx=Math.floor(gx),cy=Math.floor(gy),{r,d,sets}=kernel;
    if(cx<r||cy<r||cx>=W-r||cy>=H-r)return;
    const weights=sets[Math.floor((gx-cx)*4)+4*Math.floor((gy-cy)*4)];
    for(let j=0;j<d;j++){let k=(cy-r+j)*W+cx-r;
      for(let i=0;i<d;i++)field[k++]+=amount*weights[j*d+i];}
  }
  function upload(){
    foam.fill(0);air.fill(0);
    for(let i=0;i<fill;i++){
      if(age[i]>=life[i])continue;
      const a=age[i],v=mass[i]*Math.pow(1-a/life[i],.65);
      const gx=(x[i]-minX)/cell,gy=(z[i]-minZ)/cell;
      stamp(foam,gx,gy,spread[a<.35?0:a<1.08?1:2],v*Math.exp(-a*.70)*1.64);
      stamp(air,gx,gy,spread[a<.35?1:a<1.08?2:3],v*Math.exp(-a*.39)*1.84);
    }
    for(let i=0;i<N;i++){
      pixels[4*i]=clamp(Math.round(128+12*heights[i]),0,255);
      pixels[4*i+1]=curve[Math.min(2048,Math.round(foam[i]*wet[i]*256))];
      pixels[4*i+2]=curve[Math.min(2048,Math.round(air[i]*wet[i]*256))];
    }
  
  }
  function height(px,pz){
    const gx=(px-minX)/cell,gy=(pz-minZ)/cell,ix=clamp(Math.round(gx),0,W-1),iy=clamp(Math.round(gy),0,H-1);
    return heights[iy*W+ix];
  }
  let remainder=0;
  function update(f,p,base){
    const h=window.helm;
    let steps=0;
    if(epoch!==h.epoch){
      clear();epoch=h.epoch;lastF=-1;remainder=0;
    }
    if(!h.manual){
      const jump=(f-lastF+576)%576;
      if(lastF<0||jump>16){
        clear();
        // Scrubbing reconstructs recent history from this route at run time.
        for(let k=210;k>0;k--){const q=base(f-k);step(q[0],q[1]/.65,q[2],1,(f-k)/30);}
      }
      const count=lastF<0||jump>16?1:jump;
      for(let k=count-1;k>=0;k--){const q=base(f-k);step(q[0],q[1]/.65,q[2],1,(f-k)/30);}
      steps=count;
    }else{
      const now=performance.now();if(!prev)prev={x:p[0],z:p[1]/.65,t:now};
      remainder+=Math.min(.1,(now-prev.t)/1000);
      steps=Math.floor(remainder/dt);remainder-=steps*dt;
      for(let i=1;i<=steps;i++){
        const u=i/steps;step(prev.x+(p[0]-prev.x)*u,prev.z+(p[1]/.65-prev.z)*u,p[2],h.thrust,h.waterTime-(steps-i)*dt*1.92);
      }
      if(steps){prev.x=p[0];prev.z=p[1]/.65;}prev.t=now;
    }
    if(steps||lastF<0)upload();lastF=f;
  }
  function visit(frame,draw){
    let num=0;
    for(let i=0;i<fill && num<420;i+=2){
      const a=age[i],span=.19+.15*phase[i]/6.283;
      if(a<=0||a>=span||a>=life[i])continue;
      const u=a/span;
      draw(x[i],.65*z[i],Math.sin(Math.PI*u)*(2.6+phase[i]*.7),.35+.7*mass[i],.75*(1-u),0,u);num++;
    }
  }
  return {pixels,update,height,visit};
}
