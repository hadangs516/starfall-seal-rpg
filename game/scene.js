import {TILE,MAP_W,MAP_H,biome} from './world.js';
import {buildScenery,drawProp,drawObject,drawUnit} from './art.js';
import {drawField} from './field.js';
import {landmark,drawHazard} from './landmarks.js';
import {playEffect} from '../assets/fx.js';
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const pixel=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
function ring(g,x,y,r,color,fill){g.beginPath();g.arc(Math.round(x),Math.round(y),r,0,Math.PI*2);if(fill){g.fillStyle=fill;g.fill();}g.strokeStyle=color;g.lineWidth=1;g.stroke();}
function txt(g,t,x,y,c,font='9px sans-serif'){g.font='bold '+font;g.textAlign='center';g.fillStyle='#17262b';g.fillText(t,x+1,y+1);g.fillStyle=c;g.fillText(t,x,y);}
function telegraph(g,e){if(!e.wind)return;const w=e.wind,frac=1-w.left/w.total,c=frac>.7?'#ffd4a2':'#e8866e';g.save();g.globalAlpha=.8;
 if(w.mode==='ring'||w.mode==='burst'){ring(g,w.x,w.y,w.r,c,'#ac473c26');ring(g,w.x,w.y,Math.max(1,w.r*frac),c);}
 else {let px=-w.dy*(w.mode==='lunge'?9:3),py=w.dx*(w.mode==='lunge'?9:3),ex=w.x+w.dx*w.r,ey=w.y+w.dy*w.r;
  g.beginPath();g.moveTo(w.x-px,w.y-py);g.lineTo(ex-px,ey-py);g.lineTo(ex+px,ey+py);g.lineTo(w.x+px,w.y+py);g.closePath();g.fillStyle='#b64f3d38';g.fill();g.strokeStyle=c;g.stroke();
  for(let i=0;i<4;i++){const v=((i+frac)%4)/4;pixel(g,w.x+w.dx*w.r*v,w.y+w.dy*w.r*v,2,2,c);}}
 g.restore();}
export class Scene{
 constructor(canvas,game){this.canvas=canvas;this.g=canvas.getContext('2d',{alpha:false});this.cam={x:0,y:0};this.reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;this.pulses=[];this.shake=0;this.reset(game);}
 reset(game){this.scenery=buildScenery(game.w);this.cache=new Map();this.pulses=[];this.makeMap(game);}
 makeMap(game){const cv=document.createElement('canvas');cv.width=MAP_W;cv.height=MAP_H;const g=cv.getContext('2d'),b=biome[game.s.chapter];g.fillStyle=b.dark;g.fillRect(0,0,cv.width,cv.height);
  for(let i=0;i<game.w.tiles.length;i++){const t=game.w.tiles[i];if(t){g.fillStyle=t===2?b.road[1]:b.ground[2];g.fillRect(i%MAP_W,Math.floor(i/MAP_W),1,1);}}this.map=cv;}
 size(){const box=this.canvas.getBoundingClientRect();if(box.width<2||box.height<2)return;
  const scale=box.width>675&&box.height>480?Math.min(box.width/520,box.height/310):Math.min(box.width/345,box.height/220);
  const w=Math.round(box.width/Math.max(.8,scale)),h=Math.round(box.height/Math.max(.8,scale));
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.g.imageSmoothingEnabled=false;}}
 mini(element,game,full=false){let g=element.getContext('2d');if(!g)return;const w=element.width,h=element.height,sx=w/MAP_W,sy=h/MAP_H;
  g.imageSmoothingEnabled=false;g.drawImage(this.map,0,0,w,h);const target=game.targetRoom;
  for(const r of game.w.rooms){const x=r.tx*sx,y=r.ty*sy,done=game.run.goals.includes(r.id);
   if(r.id===target||done||r.id===0||r.id===game.w.end){const color=r.id===target?'#ffe498':r.id===0?'#68d7c7':done?'#9ebdae':'#b69ebf';
    pixel(g,x-2,y-2,5,5,'#263e47');pixel(g,x-1,y-1,3,3,color);
    if(full){const idx=game.w.goals.indexOf(r.id);if(idx>=0)txt(g,''+(idx+1),x,y-5,color);else if(r.id===game.w.end)txt(g,'별문',x,y-5,color);else if(r.id===0)txt(g,'야영지',x,y-5,color);}}}
  if(game.run.field){const goal=game.targetPoint;pixel(g,goal.x/TILE*sx-2,goal.y/TILE*sy-2,5,5,'#ffdfa1');}
  const px=game.p.x/TILE*sx,py=game.p.y/TILE*sy;pixel(g,px-2,py-2,5,5,'#25414b');pixel(g,px-1,py-1,3,3,'#fffceb');}
 screenPoint(clientX,clientY){const r=this.canvas.getBoundingClientRect();return {x:this.cam.x+(clientX-r.left)*this.canvas.width/r.width,y:this.cam.y+(clientY-r.top)*this.canvas.height/r.height};}
 prop(g,p){const b=this.scenery.palette,chapter=this.scenery.chapter,k=p.type+':'+(p.seed%5)+':'+Math.round(p.scale*4);let sprite=this.cache.get(k);
  if(!sprite){sprite=document.createElement('canvas');sprite.width=66;sprite.height=70;const ctx=sprite.getContext('2d');drawProp(ctx,{...p,x:32,y:63},b,chapter);this.cache.set(k,sprite);}g.drawImage(sprite,Math.round(p.x)-32,Math.round(p.y)-63);}
 draw(game,dt){
  const g=this.g,c=this.canvas,w=c.width,h=c.height,t=game.time,b=this.scenery.palette,p=game.p;
  const x=Math.round(clamp(p.x-w/2,0,Math.max(0,this.scenery.ground.width-w))),y=Math.round(clamp(p.y-h/2,0,Math.max(0,this.scenery.ground.height-h)));this.cam={x,y};
  g.imageSmoothingEnabled=false;g.fillStyle=b.dark;g.fillRect(0,0,w,h);g.save();g.translate(-x,-y);
  this.shake=Math.max(0,this.shake-dt*16);if(this.shake&&!this.reduceMotion)g.translate(Math.round(Math.sin(t*105)*this.shake),Math.round(Math.cos(t*95)*this.shake));
  g.drawImage(this.scenery.ground,x,y,w,h,x,y,w,h);
  const visible=o=>o.x>x-32&&o.x<x+w+32&&o.y>y-27&&o.y<y+h+58;
  for(const h of game.hazards)if(visible(h))drawHazard(g,h,t,b,game.s.chapter);
  for(const e of game.foes)if(visible(e))telegraph(g,e);
  for(const ward of game.foes.filter(f=>f.hp>0&&f.ward)){const boss=game.foes.find(e=>e.id===ward.ward);if(boss){g.save();g.strokeStyle='#b5ded18f';g.setLineDash([3,3]);g.beginPath();g.moveTo(ward.x,ward.y-7);g.lineTo(boss.x,boss.y-13);g.stroke();g.restore();}}
  const all=[];for(const o of this.scenery.props)if(visible(o))all.push([o.y,0,o]);for(const o of game.objects)if(visible(o))all.push([o.y,1,o]);for(const e of game.foes)if(visible(e))all.push([e.y,2,e]);all.push([p.y,2,p]);all.sort((a,b)=>a[0]-b[0]);
  for(const [,kind,o] of all){if(kind===0)this.prop(g,o);else if(kind===1){if(o.type==='landmark')landmark(g,o,t,b,game.s.chapter);else drawObject(g,o,t,b);}else{
   if(o===p&&o.dash>0){g.save();g.globalAlpha=.32;drawUnit(g,{...p,x:p.x-p.dx*7,y:p.y-p.dy*7},t,game.s.chapter);g.restore();}
   g.save();if(o===p&&p.imm>.05&&Math.floor(t*18)%2&&p.dash===0)g.globalAlpha=.68;drawUnit(g,o,t,game.s.chapter);g.restore();
   if(o.frozen>0){ring(g,o.x,o.y-6,9,'#b1ebee','#92e0ef33');}
  }}
  drawField(g,game,t);for(const s of game.shots){pixel(g,s.x-s.dx*.035-2,s.y-6-s.dy*.035,4,4,s.color);pixel(g,s.x-2,s.y-8,5,5,s.color);pixel(g,s.x-1,s.y-7,3,3,'#fff3d4');}
  for(const a of game.effects)if(visible(a)){g.save();g.translate(Math.round(a.x),Math.round(a.y));if(a.angle)g.rotate(a.angle);playEffect(g,a.kind,0,0,a.age);g.restore();}
  this.pulses=this.pulses.filter(o=>o.age<.42);for(const o of this.pulses){o.age+=dt;g.save();g.globalAlpha=Math.max(0,1-o.age/.42);ring(g,o.x,o.y,o.r*Math.min(1,o.age/.30),o.color);g.restore();}
  for(const v of game.loot){pixel(g,v.x-2,v.y-5-Math.sin(v.age/.7*Math.PI)*8,3,4,'#ffe098');pixel(g,v.x-1,v.y-5-Math.sin(v.age/.7*Math.PI)*8,1,3,'#d29d55');}
  for(const v of game.texts)txt(g,v.t,v.x,v.y-v.age*17,v.color);
  const goal=game.targetPoint;if(visible(goal)){const gy=goal.y-34+Math.sin(t*3)*2;pixel(g,goal.x-3,gy,7,2,'#fff0ac');pixel(g,goal.x-2,gy+2,5,1,'#fff0ac');pixel(g,goal.x-1,gy+3,3,1,'#fff0ac');}
  if(game.channel){const px=p.x-27,py=p.y-35;pixel(g,px-1,py-1,56,7,'#283b40');pixel(g,px,py,54,5,'#577174');pixel(g,px+15,py,24,5,'#cfac65');pixel(g,px+Math.floor(game.tunePosition()*51),py-2,2,9,'#fff5d3');}
  g.restore();
  const grad=g.createRadialGradient(w*.5,h*.47,h*.28,w*.5,h*.5,Math.max(w,h)*.65);grad.addColorStop(0,'transparent');grad.addColorStop(1,'#152a353c');g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let i=0;i<16;i++){const px=((i*67.4+t*(3+i%3)-x*.08)%w+w)%w,py=((i*31.6+Math.sin(t*.9+i)*4-y*.13)%h+h)%h;g.globalAlpha=.2+.2*(1+Math.sin(t+i));pixel(g,px,py,i%6===0?2:1,1,game.s.chapter===4?'#ffa573':'#ede6b0');}g.globalAlpha=1;
 }
}
