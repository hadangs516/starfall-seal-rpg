// Low resolution regional landmarks use the same sixteen-pixel tile scale as the field.
const r=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
function p(g,pts,c){g.fillStyle=c;g.beginPath();for(let i=0;i<pts.length;i+=2){if(!i)g.moveTo(pts[i],pts[i+1]);else g.lineTo(pts[i],pts[i+1]);}g.closePath();g.fill();}
export function landmark(g,o,t,b,chapter){
 const x=Math.round(o.x),y=Math.round(o.y);g.save();g.translate(x,y);const wood='#674d40',lightWood='#aa8060';
 if(chapter===0){ // The little bell shed and its moss-covered frame.
  r(g,-16,-2,33,4,'#354d43');r(g,-12,-25,4,25,wood);r(g,9,-25,4,25,wood);r(g,-11,-24,1,23,lightWood);r(g,10,-24,1,23,lightWood);
  p(g,[-18,-26,-1,-36,17,-27,17,-24,-18,-24],'#314e44');p(g,[-18,-28,-1,-37,17,-28,12,-28,11,-26,5,-28,2,-26,-4,-29,-10,-27], '#71926a');
  r(g,-2,-26,2,7,'#aa9770');p(g,[-2,-22,2,-22,4,-19,4,-13,6,-10,-6,-10,-4,-13,-4,-19],'#b9945a');r(g,-6,-11,12,2,'#e3c17b');r(g,-1,-9,3,2,'#735b3e');r(g,-4,-18,2,5,'#ddc18a');
 }else if(chapter===1){
  p(g,[-18,-7,17,-9,12,-1,5,2,-10,1],wood);p(g,[-18,-8,17,-10,15,-7,-15,-5],lightWood);r(g,0,-32,2,24,wood);
  p(g,[-1,-30,-1,-12,-14,-13,-9,-21],'#e0c9a1');p(g,[3,-29,13,-18,15,-13,3,-12],'#ad846b');r(g,-10,1,18,1,'#46686c');
 }else if(chapter===2){
  for(let i=-21;i<21;i+=6)r(g,i,-2,3,7,wood);r(g,-22,-2,44,1,'#a2a5a2');r(g,-22,3,44,1,'#a2a5a2');
  p(g,[-12,-16,12,-16,9,-5,-8,-5],'#4d5360');r(g,-12,-16,25,3,'#a69580');r(g,-8,-11,17,2,'#77798b');r(g,-8,-5,4,4,'#303944');r(g,5,-5,4,4,'#303944');
  p(g,[-9,-16,-6,-24,-2,-18,1,-28,6,-23,7,-18,11,-20,11,-16],b.glow);
 }else if(chapter===3){
  r(g,-2,-31,4,31,wood);r(g,-1,-30,1,29,lightWood);p(g,[-13,-26,8,-26,13,-22,8,-19,-13,-19],'#886e56');r(g,-13,-27,22,3,'#e0e4d2');
  p(g,[-12,-15,-8,-19,11,-19,11,-12,-8,-12],'#a88a64');r(g,-8,-20,20,2,'#ccd7d0');r(g,-4,-2,9,2,'#b5c8c3');r(g,3,-30,7,3,'#d5a27c');
 }else if(chapter===4){
  r(g,-12,-16,24,16,b.stone[0]);r(g,-11,-17,22,3,b.stone[2]);r(g,-10,-4,20,4,b.stone[1]);r(g,-6,-12,13,10,'#393541');
  p(g,[-4,-3,-3,-9,0,-11,0,-8,3,-13,5,-8,4,-3], '#db784c');r(g,-2,-6,5,3,'#f3ba75');r(g,7,-29,5,13,b.stone[1]);r(g,6,-29,7,3,b.stone[2]);
 }else{
  r(g,-14,-1,29,3,b.stone[0]);r(g,-12,-3,24,3,b.stone[1]);r(g,-2,-21,4,19,b.stone[2]);
  for(let i=0;i<12;i++){let a=i*Math.PI/6;r(g,Math.cos(a)*12-2,-20+Math.sin(a)*9-1,4,2,i%3===0?b.glow:'#b8a78c');}
  p(g,[0,-29,2,-23,7,-21,2,-19,0,-13,-2,-19,-7,-21,-2,-23], '#edd2ac');
 }
 g.restore();
}
export const hazardNames=['가시덩굴','물살','낙석','눈보라','불기둥','유성'];
export function hazardAt(h,time){const cycle=(time+h.phase)%h.period,active=cycle>h.period-.42,warning=cycle>h.period-1.5;return {active,warning,fill:Math.min(1,Math.max(0,(cycle-(h.period-1.5))/1.08))};}
export function drawHazard(g,h,t,b,c){
 const {active,warning,fill}=hazardAt(h,t);const x=Math.round(h.x),y=Math.round(h.y),rad=h.r;
 g.save();g.translate(x,y);g.strokeStyle=warning?'#eab580':b.ground[3];g.fillStyle=warning?'#b77c5129':'#18343116';
 g.beginPath();g.ellipse(0,0,rad,rad*.70,0,0,Math.PI*2);g.fill();g.stroke();
 if(warning){g.beginPath();g.ellipse(0,0,Math.max(1,rad*fill),Math.max(1,rad*.70*fill),0,0,Math.PI*2);g.strokeStyle=active?'#fece97':'#dc9f78';g.stroke();}
 const col=active?['#9db77a','#9cd8dc','#d6b5ed','#d9f3f2','#ffd58c','#f6bcea'][c]:b.road[2];
 for(let i=-2;i<=2;i++){let bx=i*6,by=Math.round(Math.sin(i*13+3)*4);if(active){p(g,[bx-3,by+2,bx+2,by-8-(i+4)%3*3,bx+4,by+1],col);r(g,bx,by-6,1,6,'#f4ddbc');}else{r(g,bx,by,3,1,col);}}
 g.restore();
}
