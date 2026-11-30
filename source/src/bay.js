import {waveHeight} from 'boat/wave-clock.js';
export const lapSeconds=19.2, angular=2*Math.PI/lapSeconds;
export function harborPose(t){
  const phi=t*angular+.26, x=462+48*Math.sin(phi),y=118+10*Math.cos(phi);
  const heading=Math.atan2(-10/.65*Math.sin(phi),48*Math.cos(phi));
  const sailY=y-.76*waveHeight(x,y,t);
  const buoyY=236-.76*waveHeight(172,236,t);
  return {x,y,sailY,heading,buoyY, sail:((Math.round(heading*32/(2*Math.PI))%32)+32)%32,
          flag:Math.floor(((t*10/lapSeconds)%1)*12+1e-7)%12};
}
function paths(items,palette){
  return items.map(([type,ink,points,width])=>{
    const shape=new Path2D();
    if(type==='e')shape.ellipse(...points,0,0,2*Math.PI);
    else {shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);if(type==='p')shape.closePath();}
    return [shape,palette[ink],type==='l'?width:0];
  });
}
export async function paintedDetails(){
  const d=await (await window.localFetch('./bay-details.json')).json();
  const pier=paths(d.pier,d.palette),flags=d.spar.map(layer=>paths(layer,d.palette)),sails=d.sail.map(layer=>paths(layer,d.palette));
  function draw(g,shapes,x,y){
    g.save();g.translate(x,y);
    for(const [shape,col,w] of shapes){if(w){g.strokeStyle=col;g.lineWidth=w;g.stroke(shape);}else{g.fillStyle=col;g.fill(shape);}}
    g.restore();
  }
  function contact(g,x,y,rx,ry){
    g.beginPath();g.ellipse(x,y,rx,ry,0,.18,Math.PI*.91);g.strokeStyle='rgba(230,237,202,.68)';g.lineWidth=1.4;g.stroke();
  }
  return function paint(g,t){
    const u=harborPose(t);
    const drift=(u.heading),sternX=u.x-19*Math.cos(drift),sternY=u.y-19*.65*Math.sin(drift);
    g.save();g.translate(sternX,sternY);g.rotate(Math.atan2(.65*Math.sin(drift),Math.cos(drift)));
    g.strokeStyle='rgba(223,230,195,.61)';g.lineWidth=1.1;
    for(const side of [-1,1]){g.beginPath();g.moveTo(0,side*2.3);g.quadraticCurveTo(-5,side*3.2,-11,side*4);g.stroke();}g.restore();
    draw(g,sails[u.sail],u.x-44,u.sailY-48);
    contact(g,172,236,11.8+1.3*Math.sin(angular*4*t),3.5);
    draw(g,flags[u.flag],148,u.buoyY-46);
    for(const [x,y] of [[608,379],[649,392]])contact(g,x,y,6.7,2.1);
    draw(g,pier,574,327);
  };
}

