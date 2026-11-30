// Local shallow-water grid at the original two-unit spacing, including the dry rock faces.
export function createShore(buffer){
  const W=108,H=208,N=W*H,frameDepth=99,src=new Float32Array(buffer);
  let offset=0;
  function take(size=N){const a=src.subarray(offset,offset+size);offset+=size;return a;}
  const bed=take(),bank=take(),rough=take(),sponge=take(),travel=take();
  const h0=take(),qx0=take((W-1)*H),qy0=take(W*(H-1)),foam0=take(),film0=take();
  const field=()=>new Float32Array(N);
  const h=field(),qx=field(),qy=field(),foam=field(),nextFoam=field(),film=field(),eta=field(),before=field(),target=field(),limit=field();
  const reach=new Float32Array(frameDepth*N);
  const ixWave=new Int32Array(N),sinPhase=field(),cosPhase=field();
  const xs=field(),zs=field();
  const surface=new Uint8Array(N*4),flow=new Uint8Array(N*4);
  const distance=new Int32Array(N),nearX=new Int16Array(N),which=new Int16Array(H),cut=new Float64Array(H+1);
  const openLevel=field(),blur=field();
  const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const k=j*W+i;
    ixWave[k]=Math.round((110/.65+j*2-133)/2)*360+Math.round((554+2*i-105)/2);
    cosPhase[k]=Math.cos(travel[k]*2*Math.PI/4.8);sinPhase[k]=Math.sin(travel[k]*2*Math.PI/4.8);
    surface[k*4+3]=flow[k*4+3]=255;
  }
  let history=0;
  function reset(){
    h.set(h0);foam.set(foam0);film.set(film0);qx.fill(0);qy.fill(0);
    xs.fill(0);zs.fill(0);
    for(let y=0;y<H;y++)qx.set(qx0.subarray(y*(W-1),(y+1)*(W-1)),y*W);
    qy.set(qy0);
    reach.fill(0);history=0;
  }
  function advance(t,waves){
    const c=Math.cos(t*2*Math.PI/4.8),s=Math.sin(t*2*Math.PI/4.8);
    const head=history*N,second=(history+frameDepth-51)%frameDepth*N,third=(history+frameDepth-98)%frameDepth*N;
    history=(history+1)%frameDepth;
    before.set(h);
    for(let k=0;k<N;k++){
      const incident=waves[ixWave[k]];
      reach[head+k]=incident;
      target[k]=Math.max(0,.36+.69*(cosPhase[k]*c+sinPhase[k]*s)+1.30*incident+.45*reach[second+k]+.18*reach[third+k]-bed[k]);
    }
    for(let sub=0;sub<3;sub++){
      for(let k=0;k<N;k++)eta[k]=h[k]+bed[k];
      limit.fill(0);
      for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
        const e=eta[k],b=bed[k];
        if(x<W-1){
          const depth=Math.max(0,Math.max(e,eta[k+1])-Math.max(b,bed[k+1]));
          const q=depth>.035?(qx[k]-(145/180)*depth*(eta[k+1]-e))/(1+(.63+1.6/(.24+depth))/90):0;
          qx[k]=q;limit[q>=0?k:k+1]+=Math.abs(q);
        }
        if(y<H-1){
          const depth=Math.max(0,Math.max(e,eta[k+W])-Math.max(b,bed[k+W]));
          const q=depth>.035?(qy[k]-(145/180)*depth*(eta[k+W]-e))/(1+(.63+1.6/(.24+depth))/90):0;
          qy[k]=q;limit[q>=0?k:k+W]+=Math.abs(q);
        }
      }
      for(let k=0;k<N;k++)limit[k]=Math.min(1,h[k]/(limit[k]/180+1e-8));
      for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
        if(x<W-1){const q=qx[k]*limit[qx[k]>0?k:k+1];qx[k]=q;h[k]-=q/180;h[k+1]+=q/180;}
        if(y<H-1){const q=qy[k]*limit[qy[k]>0?k:k+W];qy[k]=q;h[k]-=q/180;h[k+W]+=q/180;}
      }
      for(let k=0;k<N;k++)h[k]=Math.max(0,h[k]+.26*sponge[k]*(target[k]-h[k]));
    }
    for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
      const inv=.5/Math.max(.17,h[k]);
      const vx=x&&x<W-1?clamp((qx[k]+qx[k-1])*inv,-25,25):0;
      const vz=y&&y<H-1?clamp((qy[k]+qy[k-W])*inv,-25,25):0;
      xs[k]=vx;zs[k]=vz;
      const speed=Math.hypot(vx,vz),rise=(h[k]-before[k])*30;
      const inject=bank[k]*(clamp((rise-.90)*.26,0,2.8)*clamp((speed-1.3)*.31)*(.29+.71*rough[k])+
        .40*clamp((speed/Math.sqrt(145*Math.max(h[k],.17))-.42)*2)*clamp((rise-.8)*.25)*clamp((5-h[k])/4));
      const sx=clamp(Math.round(32*(x-vx/60))/32,0,W-1),sy=clamp(Math.round(32*(y-vz/60))/32,0,H-1);
      const xx=Math.floor(sx),yy=Math.floor(sy),fx=sx-xx,fy=sy-yy,at=yy*W+xx,right=yy*W+Math.min(W-1,xx+1),dy=yy===H-1?0:W;
      const adv=.966*((1-fy)*(foam[at]*(1-fx)+foam[right]*fx)+fy*(foam[at+dy]*(1-fx)+foam[right+dy]*fx));
      nextFoam[k]=(adv+.116*inject*(1-adv))*clamp(h[k]/.15);film[k]=Math.max(film[k]*.981,clamp((h[k]-.06)/.65));
    }
    foam.set(nextFoam);
  }
  // Exact Euclidean nearest wet sample, extended over exposed facets before blurring the waterline.
  const weights=Float64Array.from([0,1,2],j=>Math.exp(-.5*(j/.52)**2));
  const sum=weights[0]+2*(weights[1]+weights[2]);for(let j=0;j<3;j++)weights[j]/=sum;
  function pack(){
    for(let y=0;y<H;y++){
      const row=y*W;let left=-30000,right=30000;
      for(let x=0;x<W;x++){if(h[row+x]>.14)left=x;nearX[row+x]=left;}
      for(let x=W-1;x>=0;x--){if(h[row+x]>.14)right=x;const k=row+x;if(right-x<x-nearX[k])nearX[k]=right;distance[k]=(x-nearX[k])**2;}
    }
    for(let x=0;x<W;x++){
      let m=0;which[0]=0;cut[0]=-Infinity;cut[1]=Infinity;
      for(let y=1;y<H;y++){
        let v=which[m],s=(distance[y*W+x]+y*y-distance[v*W+x]-v*v)/(2*(y-v));
        while(s<=cut[m]){v=which[--m];s=(distance[y*W+x]+y*y-distance[v*W+x]-v*v)/(2*(y-v));}
        which[++m]=y;cut[m]=s;cut[m+1]=Infinity;
      }
      m=0;for(let y=0;y<H;y++){while(cut[m+1]<y)m++;const k=which[m]*W+nearX[which[m]*W+x];openLevel[y*W+x]=h[k]+bed[k];}
    }
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const k=y*W+x;blur[k]=openLevel[k]*weights[0]+(openLevel[y*W+Math.max(x-1,0)]+openLevel[y*W+Math.min(W-1,x+1)])*weights[1]+(openLevel[y*W+Math.max(0,x-2)]+openLevel[y*W+Math.min(W-1,x+2)])*weights[2];
    }
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const k=y*W+x,i=k*4;
      const level=blur[k]*weights[0]+(blur[Math.max(0,y-1)*W+x]+blur[Math.min(H-1,y+1)*W+x])*weights[1]+(blur[Math.max(0,y-2)*W+x]+blur[Math.min(H-1,y+2)*W+x])*weights[2];
      surface[i]=Math.round(255*clamp((level+8)/24));surface[i+1]=Math.round(255*clamp(foam[k]));surface[i+2]=Math.round(255*clamp(film[k]));
      flow[i]=Math.round(255*clamp(.5+xs[k]/45));flow[i+1]=Math.round(255*clamp(.5+zs[k]/45));flow[i+2]=Math.round(255*clamp(h[k]/9));
    }
  }
  reset();pack();return {advance,reset,pack,surface,flow};
}
