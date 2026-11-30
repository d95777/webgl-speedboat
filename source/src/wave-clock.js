import {coastX,clamp,smooth,imageAsset,sampler} from 'boat/coast.js';

export const wavePeriod=4.8;
const rate=2*Math.PI/wavePeriod, cols=374,rows=509;
let clockImage,seconds,loading;
export function loadWaveClock(){
  if(!loading)loading=imageAsset('wave-clock.png').then(image=>{
    const source=sampler(image);
    if(source.width!==cols||source.height!==rows)throw Error('浪向数据尺寸异常');
    seconds=new Float32Array(cols*rows);
    for(let i=0;i<seconds.length;i++)seconds[i]=((source.data[4*i]*256+source.data[4*i+1])*128/65535)-32;
    clockImage=image;return clockImage;
  });
  return loading;
}
export async function oceanCode(){
  const [ocean,clock]=await Promise.all(['ocean.glsl','shore-wave.glsl'].map(async file=>{
    const r=await window.localFetch('./'+file);if(!r.ok)throw Error(file);return r.text();
  }));
  return ocean.replace('__SHORE_WAVES__',clock);
}
export function arrival(x,y){
  const gx=clamp((x+162)/3,0,cols-1.001),gy=clamp((y/.65+324)/3,0,rows-1.001);
  const col=Math.floor(gx),row=Math.floor(gy),fx=gx-col,fy=gy-row,i=row*cols+col;
  const a=seconds[i]+fx*(seconds[i+1]-seconds[i]);
  const b=seconds[i+cols]+fx*(seconds[i+cols+1]-seconds[i+cols]);
  return a+fy*(b-a);
}
export const phaseAt=(x,y,t)=>(arrival(x,y)-t)*rate;
export function waveHeight(x,y,t){
  const a=phaseAt(x,y,t),group=.86+.14*Math.cos(.0043*x+.0122*y-.32724923475*t);
  const amp=(1.02+1.14*smooth((coastX(y)-x-4)/124))*group*smooth((y-68)/31);
  return amp*(Math.cos(a)+.17*Math.cos(2*a)+.045*Math.cos(3*a));
}
export function shoreRun(y,t){
  const a=phaseAt(coastX(y),y,t);
  return 1+5.45*Math.cos(a+.32)+.92*Math.cos(2*a+.54);
}
// 沿每条扫描行反查同一浪峰的位置，用于 Canvas 的平面笔触。
export function crestCrossing(y,travel){
  let lo=-65,hi=892;
  if(travel<arrival(lo,y)||travel>arrival(hi,y))return NaN;
  for(let i=0;i<12;i++){
    const mid=(lo+hi)*.5;
    if(arrival(mid,y)<travel)lo=mid;else hi=mid;
  }
  return (lo+hi)*.5;
}

