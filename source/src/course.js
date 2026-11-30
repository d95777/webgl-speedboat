// Race geometry uses horizontal world coordinates (chart X and chart Y / 0.65).
const dot = (a, b) => a[0]*b[0] + a[1]*b[1];
const sub = (a, b) => [a[0]-b[0], a[1]-b[1]];
const hullOutline = [[45,0],[13,13],[-16,15],[-37,12],[-37,-12],[-16,-15],[13,-13]];

function hullAt([x,y,heading]) {
  const c=Math.cos(heading), s=Math.sin(heading);
  return hullOutline.map(([f,w])=>[x+c*f-s*w, y/.65+s*f+c*w]);
}

// Directed crossing of a finite segment, interpolated even if a frame was skipped.
function crosses(a,b,center,normal,halfWidth) {
  const start=dot(sub(a,center),normal), end=dot(sub(b,center),normal);
  if(start>=0 || end<0) return false;
  const t=start/(start-end);
  const point=[a[0]+(b[0]-a[0])*t-center[0],a[1]+(b[1]-a[1])*t-center[1]];
  return Math.abs(dot(point,[-normal[1],normal[0]]))<=halfWidth;
}

function touches(poly,point,radius) {
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[j],b=poly[i],v=sub(b,a),w=sub(point,a);
    const t=Math.max(0,Math.min(1,dot(w,v)/(dot(v,v)||1)));
    if(Math.hypot(w[0]-v[0]*t,w[1]-v[1]*t)<=radius) return true;
    if((a[1]>point[1])!==(b[1]>point[1]) && point[0]<a[0]+v[0]*(point[1]-a[1])/v[1]) inside=!inside;
  }
  return inside;
}
function collects(oldHull,newHull,p,r) {
  if(touches(newHull,p,r)) return true;
  return newHull.some((v,i)=>{
    const j=(i+1)%newHull.length;
    return touches([oldHull[i],oldHull[j],newHull[j],v],p,r);
  });
}

export function createCourse(route,events) {
  const red=[route.buoy[0],route.buoy[1]/route.s];
  const gate={center:[red[0]+47,red[1]],normal:[0,-1],lamp:[red[0]+94,red[1]],halfWidth:47};
  const finish={center:events[4].p,normal:events[4].d,halfWidth:42};
  const flags=events.slice(1,4).map(e=>e.p);
  const state={gate,finish,flags,hits:Array(5).fill(null),last:-1,now:0};
  let previous=null;
  state.reset=()=>{previous=null;state.hits.fill(null);state.last=-1;state.now=0;};
  state.advance=(pose,now)=>{
    const hull=hullAt(pose), old=previous;previous=hull;state.now=now;
    if(!old || state.hits[4]!==null) return;
    function hit(i){state.hits[i]=now;state.last=i;}
    if(state.hits[0]===null && crosses(old[0],hull[0],gate.center,gate.normal,gate.halfWidth)) hit(0);
    if(state.hits[0]===null) return;
    for(let i=0;i<flags.length;i++)
      if(state.hits[i+1]===null && collects(old,hull,flags[i],4)) hit(i+1);
    if(state.hits.slice(1,4).every(v=>v!==null) && crosses(old[0],hull[0],finish.center,finish.normal,finish.halfWidth)) hit(4);
  };
  return state;
}
