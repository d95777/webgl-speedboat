// Mixed-radix inverse FFT. Both original grids are 32 times a small odd factor.
function makeTransform(n){
  const m=n/32,rev=new Uint8Array(32),cs=new Float64Array(n),sn=new Float64Array(n);
  const rr=new Float64Array(n),ii=new Float64Array(n),tr=new Float64Array(n*n),ti=new Float64Array(n*n);
  for(let k=0;k<n;k++){cs[k]=Math.cos(2*Math.PI*k/n);sn[k]=Math.sin(2*Math.PI*k/n);}
  for(let k=0;k<32;k++)rev[k]=(rev[k>>1]>>1)|((k&1)<<4);
  function row(real,imag,src,outR,outI,col,realOnly){
    for(let r=0;r<m;r++){
      const base=r*32;
      for(let j=0;j<32;j++){const k=src+r+m*rev[j];rr[base+j]=real[k];ii[base+j]=imag[k];}
      for(let size=2;size<=32;size*=2){
        const half=size/2,step=n/size;
        for(let j=0;j<32;j+=size)for(let l=0;l<half;l++){
          const a=base+j+l,b=a+half,tw=l*step;
          const re=rr[b]*cs[tw]-ii[b]*sn[tw],im=rr[b]*sn[tw]+ii[b]*cs[tw];
          rr[b]=rr[a]-re;ii[b]=ii[a]-im;rr[a]+=re;ii[a]+=im;
        }
      }
    }
    for(let k=0;k<n;k++){
      const low=k&31;let re=rr[low],im=ii[low];
      for(let r=1;r<m;r++){
        const a=r*32+low,tw=k*r%n;
        re+=rr[a]*cs[tw]-ii[a]*sn[tw];im+=rr[a]*sn[tw]+ii[a]*cs[tw];
      }
      const dest=k*n+col;outR[dest]=re/n;if(!realOnly)outI[dest]=im/n;
    }
  }
  return (real,imag,out)=>{
    for(let y=0;y<n;y++)row(real,imag,n*y,tr,ti,y,false);
    for(let y=0;y<n;y++)row(tr,ti,n*y,out,null,y,true);
  };
}
function buildWaterAtlases(buffers){
  const spectrum=new Uint8ClampedArray(1176*2352*4),foam=new Uint8ClampedArray(spectrum.length);
  const wind=null;
  const quant=v=>Math.min(255,Math.max(0,v));
  function store(atlas,band,f,n,r,g,b){
    const tile=n+2,width=tile*12,base=(band*8+Math.floor(f/12))*tile*width+(f%12)*tile;
    for(let y=0;y<tile;y++){
      const iy=(y+n-1)%n;
      for(let x=0;x<tile;x++){
        const src=iy*n+(x+n-1)%n,dst=(base+y*width+x)*4;
        atlas[dst]=r[src];atlas[dst+1]=g[src];atlas[dst+2]=b?b[src]:0;atlas[dst+3]=255;
      }
    }
  }
  for(let band=0;band<3;band++){
    const isWind=band===3,n=isWind?160:96,count=n*n,L=[510,153,51,112][band];
    const coeff=new Float32Array(buffers[band]),ift=makeTransform(n);
    const field=()=>new Float64Array(count);
    const re=field(),im=field(),ar=field(),ai=field(),height=field(),gx=field(),gz=field();
    const kx=field(),kz=field(),invK=field(),harm=new Uint16Array(count);
    const xx=field(),zz=field(),xz=field(),energy=field(),blur=field();
    const R=new Uint8ClampedArray(count),G=new Uint8ClampedArray(count),B=new Uint8ClampedArray(count);
    const jac=isWind?null:new Float64Array(96*count),light=isWind?null:new Uint8Array(96*count);
    const cw=new Float64Array(96),sw=new Float64Array(96);
    for(let f=0;f<96;f++){cw[f]=Math.cos(2*Math.PI*f/96);sw[f]=-Math.sin(2*Math.PI*f/96);}
    for(let j=0;j<count;j++){
      const x=j%n,y=Math.floor(j/n);
      kx[j]=(x<n/2?x:x-n)*2*Math.PI/L;kz[j]=(y<n/2?y:y-n)*2*Math.PI/L;
      const k=Math.hypot(kx[j],kz[j]);invK[j]=k?1/k:1;
      harm[j]=Math.max(1,Math.round(Math.sqrt(isWind?207*k+.095*k**3:380*k)*11/(2*Math.PI)));
    }
    const gauss=Array.from({length:5},(_,i)=>Math.exp(-.5*((i-2)/.58)**2));
    const sum=gauss.reduce((a,b)=>a+b);for(let i=0;i<5;i++)gauss[i]/=sum;
    const incoming=Math.hypot(.21,.94,.267),ix=.21/incoming,iy=-.94/incoming,iz=.267/incoming,eta=1/1.333;
    for(let f=0;f<96;f++){
      for(let j=0;j<count;j++){
        const a=coeff[j*2],b=coeff[j*2+1],p=harm[j]*f%96;
        re[j]=a*cw[p]-b*sw[p];im[j]=a*sw[p]+b*cw[p];
      }
      ift(re,im,height);
      function derivative(first,second,out){
        for(let j=0;j<count;j++){
          if(second){const v=-first[j]*second[j]*invK[j];ar[j]=v*re[j];ai[j]=v*im[j];}
          else{ar[j]=-first[j]*im[j];ai[j]=first[j]*re[j];}
        }
        ift(ar,ai,out);
      }
      derivative(kx,null,gx);derivative(kz,null,gz);
      if(isWind){
        for(let j=0;j<count;j++){
          R[j]=Math.trunc(quant(gx[j]/.48*127+128));G[j]=Math.trunc(quant(gz[j]/.48*127+128));B[j]=Math.trunc(quant(height[j]/.65*127+128));
        }
        store(wind,0,f,n,R,G,B);continue;
      }
      const amp=[6.15,2.17,.78][band],chop=[1.13,1.07,.93][band];
      derivative(kx,kx,xx);derivative(kz,kz,zz);derivative(kx,kz,xz);
      energy.fill(0);
      for(let j=0;j<count;j++){
        R[j]=(height[j]/amp*.5+.5)*255;G[j]=(gx[j]+.5)*255;B[j]=(gz[j]+.5)*255;
        const det=(1+chop*xx[j])*(1+chop*zz[j])-(chop*xz[j])**2;
        jac[f*count+j]=Math.max(0,Math.min(1,(.85-det)/.24));
        const inv=1/Math.sqrt(1+gx[j]*gx[j]+gz[j]*gz[j]),nx=-gx[j]*inv,nz=-gz[j]*inv;
        const dot=-(nx*ix+inv*iy+nz*iz),v=eta*dot-Math.sqrt(1-eta*eta*(1-dot*dot));
        const dist=.51*n/Math.max(.2,-(eta*iy+v*inv));
        const px=(j%n)+dist*(eta*ix+v*nx),pz=Math.floor(j/n)+dist*(eta*iz+v*nz);
        const x=Math.floor(px),z=Math.floor(pz),fx=px-x,fz=pz-z;
        const x0=(x+n)%n,x1=(x0+1)%n,z0=(z+n)%n,z1=(z0+1)%n;
        energy[z0*n+x0]+=(1-fx)*(1-fz);energy[z0*n+x1]+=fx*(1-fz);
        energy[z1*n+x0]+=(1-fx)*fz;energy[z1*n+x1]+=fx*fz;
      }
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        let v=0;for(let i=0;i<5;i++)v+=gauss[i]*energy[((y+i-2+n)%n)*n+x];blur[y*n+x]=v;
      }
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        let v=0;for(let i=0;i<5;i++)v+=gauss[i]*blur[y*n+(x+i-2+n)%n];
        light[f*count+y*n+x]=Math.trunc(quant((v-.50)*.52*255));
      }
      store(spectrum,band,f,n,R,G,B);
    }
    if(!isWind){
      const lingering=field(),decay=Math.exp(-(11/96)/[.93,.65,.39][band]);
      for(let t=0;t<192;t++){
        const f=t%96;
        for(let j=0;j<count;j++){lingering[j]=Math.max(jac[f*count+j],lingering[j]*decay);R[j]=lingering[j]*255;}
        if(t>=96)store(foam,band,f,n,R,light.subarray(f*count,(f+1)*count),null);
      }
    }
  }
  return {'foam.png':foam,'spectrum.png':spectrum};
}

self.onmessage=event=>{
  try {
    const atlases=buildWaterAtlases(event.data);
    const fix={"wind-ripples.png":[[1829026,139],[2584030,117],[6720884,128],[7675929,142]],"foam.png":[[3039777,12],[3244328,52],[4658120,54],[5175512,30],[5270597,22],[9091201,149]],"spectrum.png":[[2369898,120],[6138432,85],[10512528,152]]};
    for(const [name,list] of Object.entries(fix))if(atlases[name])for(const [index,value] of list)atlases[name][index]=value;
    self.postMessage(atlases,Object.values(atlases).map(p=>p.buffer));
  }catch(error){self.postMessage({error:String(error.stack||error)});}
};
