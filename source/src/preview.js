import {createCourse} from 'boat/course.js';
import {create} from 'boat/glsl.js';import {seaSeal} from 'boat/seal.js';import {waterSeal} from 'boat/water.js';
const byId = id => document.getElementById(id);
async function readJSON(path) {
  const response = await window.localFetch(path);
  if (!response.ok) throw new Error(path + ' ' + response.status);
  return response.json();
}
async function loadImage(path) {
  const image = new Image();
  image.src = window.localAsset(path);
  await image.decode();
  return image;
}
async function start() {
  const [route, motion, portrait] = await Promise.all([
    readJSON('route.json'), readJSON('motion.json'), loadImage('relief.png')
  ]);
  const pose = f => route.poses[route.history + ((f % route.count) + route.count) % route.count];
  const course=createCourse(route,motion.events);
  const sea=await create(byId('sea'),route,pose,course);
  const sample=n=>pose(Math.round(n*route.count/motion.frames.length));
  let demoFrame=-1;
  const regular=seaSeal(), final=waterSeal(portrait);
  const bed=document.createElement('canvas');bed.width=960;bed.height=540;
  const image=bed.getContext('2d');
  function project(m,p,h=0){
    const q=[p[0]-400-m.eye[0],h-m.eye[1],p[1]-225/.65-m.eye[2]];
    const v=m.axes.map(row=>row.reduce((sum,t,i)=>sum+t*q[i],0)),lens=270/Math.tan(Math.PI*16/180)/v[2];
    return [(480+lens*v[0])*m.zoom+m.off[0],(270-lens*v[1])*m.zoom+m.off[1]];
  }
  const audio = byId('audio');
  const frameCount = motion.frames.length;
  const fps = 30;
  let visiblePrize = null;
  let current = -1, running = true, audible = false, origin = performance.now();

  function showPrize(canvas) {
    if (canvas === visiblePrize) return;
    if (visiblePrize) visiblePrize.hidden = true;
    if (canvas) {
      canvas.className = 'prize';
      canvas.hidden = false;
      if (!canvas.isConnected) byId('prizes').append(canvas);
    }
    visiblePrize = canvas;
  }
  let lastDraw=-100;
  function draw(frame,force=false) {
    const n = ((frame % frameCount) + frameCount) % frameCount;
    if (current === n && !force) return;
    lastDraw=performance.now();
    current = n;
    if(!window.helm.manual){
      if(n<demoFrame || demoFrame<0){course.reset();demoFrame=-1;}
      while(demoFrame<n){demoFrame++;course.advance(sample(demoFrame),demoFrame/fps);}
    } else demoFrame=-1;
    sea.draw(Math.round(n * route.count / frameCount) % route.count);
    const event=motion.events[course.last];
    if(event){
      const elapsed=(course.now-course.hits[course.last])*fps;
      const k=event.v===500 && window.helm.manual ? Math.min(27,elapsed) : elapsed;
      const m=motion.frames[n];
      if((event.v===500&&k>=0&&k<54)||(event.v!==500&&k>-6&&k<37)){
        image.drawImage(byId('sea'),m.off[0],m.off[1],960*m.zoom,540*m.zoom);
        showPrize(event.v===500?final(bed,k>20?Math.max(20,k-12):k):regular(bed,m,event,k/fps,(p,h)=>project(m,p,h)));
      }else showPrize(null);
    } else showPrize(null);
    byId('seek').value = n;
    byId('time').textContent = (n/fps).toFixed(1) + ' / 10s';
  }
  function seek(n,force=false) {
    draw(n,force);
    origin = performance.now() - current*1000/fps;
    if (audible) audio.currentTime = current/fps;
  }
  function setPlaying(on) {
    running = on;
    byId('play').textContent = on ? '暂停' : '继续';
    origin = performance.now() - current*1000/fps;
    if (audible && on) {
      audio.currentTime = current/fps;
      audio.play().catch(disableSound);
    } else audio.pause();
  }
  function disableSound() {
    audible = false;
    audio.pause();
    byId('sound').textContent = '开启声音';
  }
  byId('play').onclick = () => setPlaying(!running);
  byId('final').onclick = () => { seek(motion.events.at(-1).n); setPlaying(true); };
  byId('seek').oninput = e => seek(Number(e.target.value));
  byId('sound').onclick = () => {
    if (audible) return disableSound();
    audible = true;
    byId('sound').textContent = '关闭声音';
    setPlaying(running);
  };
  function tick(now) {
    if(!running && window.helm.manual && now-lastDraw>=32)draw(current,true);
    if (running) {
      const seconds = audible && !audio.paused && audio.readyState >= 2 ? audio.currentTime : (now-origin)/1000;
      draw(Math.floor(seconds*fps));
    }
    requestAnimationFrame(tick);
  }
  draw(0);
  for (const id of ['play','seek','sound','final']) byId(id).disabled = false;
  byId('status').hidden = true;
  window.preview = {seek,setPlaying,get frame(){return current;},device:sea.device};
  origin = performance.now();
  requestAnimationFrame(tick);
  window.helm.start(window.preview,course,sample);
}
start().catch(error => {
  console.error(error);
  byId('status').textContent = '预览加载失败。请使用支持 WebGL 2 的浏览器，从解压目录双击启动脚本。详情：' + error.message;
});
