export const coastX=y=>855-.50*(y-100)-122*Math.exp(-Math.pow((y-267)/92,2))+8*Math.sin(y*.035)+4*Math.cos(y*.074+1.3);
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function imageAsset(name){
    if(name==='spectrum.png'||name==='foam.png')return oceanAtlases().then(a=>a[name]);
return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error(name));im.src=localAsset(name);});}
export function sampler(im){
  const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
  return {data:g.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height};
}
export async function contactTrack(){
  const data=await(await window.localFetch('./water_motion.json')).json();
  return {motion:f=>data.motion[Math.min(data.motion.length-1,Math.max(0,f+100))],
    visit(f,fn){for(let age=0;age<35;age++){const batch=data.events[f+100-age];if(!batch)continue;
      for(const e of batch){if(age>=e[5])continue;const u=age/e[5],drift=age*(1-.33*u);
        const px=e[0]+e[2]*drift,py=e[1]+e[3]*drift*.65;
        const jump=age<12?Math.sin(Math.PI*age/12)*e[6]:0;
        const radius=e[4]*(.67+.66*Math.sin(Math.PI*u));
        const alpha=(1-u)**.79*(.65+.34*e[7]);
        fn(px,py,jump,radius,alpha,e[7],u);}}}};
}
export async function coastalTextures(){
  return Promise.all(['spectrum.png','foam.png','seabed.png','rocks.png'].map(imageAsset));
}
