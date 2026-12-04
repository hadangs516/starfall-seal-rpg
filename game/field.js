import {routeTo} from './world.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const routes=['trace','escort','hunt','runes','convoy','sentries'];
const regional=[
 ['숲지기의 흔적','길 잃은 반딧불','종채를 문 밤발톱','이끼 종판','종탑의 심지','덩굴 군락'],
 ['갯벌 발자국','표류한 물정령','닻줄 도둑','조수의 문양','등대 보급품','의식의 부표'],
 ['광부들의 표식','길 잃은 광석새','광맥 차지꾼','승강기 부호','광석 수레','폐갱의 뿌리'],
 ['눈길의 이정표','눈 속의 우편새','서리 표범','얼음 인장','산장의 땔감','서리 이빨'],
 ['숯가루 흔적','불씨 나방','불꽃을 훔친 그림자','재의 망치판','대장장이의 철틀','불꽃 고치'],
 ['밤하늘의 주소','떠돌이 별씨','별그림자','옛 천구의','별의 편지함','그림자 기둥']
];
const signs=['달','잎','불','별'];
function itinerary(a,id,count,seed){
 const reach=[];let room=id;
 for(let i=0;i<count;i++){const adjacent=a.w.edges.filter(e=>e.includes(room)).map(e=>e[0]===room?e[1]:e[0]).filter(r=>r!==a.w.end&&r!==0&&r!==id&&!reach.includes(r));
  const pool=adjacent.length?adjacent:a.w.rooms.map(r=>r.id).filter(r=>r!==id&&r!==0&&r!==a.w.end&&!reach.includes(r));const choice=pool[(seed+i*3)%pool.length];reach.push(choice);room=choice;}
 return reach;
}
export function fieldRequired(a,o){return o.index===0&&a.s.stage>0||o.index===1;}
export function startField(a,o){
 const id=(a.s.chapter*2+a.s.stage+o.index*3)%6,kind=routes[id],w=a.w.rooms[o.id];
 const run={kind,title:regional[a.s.chapter][id],origin:o.id,index:o.index,step:0,pts:[],companion:null,marked:false,pattern:[]};
 const seed=a.s.stage*7+a.s.chapter*11+o.index*3,travel=itinerary(a,o.id,kind==='runes'?1:kind==='trace'?3:2,seed);
 for(const [i,room] of travel.entries()){
  const r=a.w.rooms[room];run.pts.push({room,x:r.x+((i+seed)%2?14:-14),y:r.y-4});}
 if(kind==='runes'){
  const room=run.pts[0];run.pts=[[-29,-17],[27,-16],[-28,21],[26,19]].map(([x,y],k)=>({room:room.room,x:room.x+x,y:room.y+y,glyph:k}));
  run.pattern=Array.from({length:4+(a.s.chapter>2?1:0)},(_,i)=>(i*3+seed+Math.floor(i/2))%4);
 }else if(kind==='escort'||kind==='convoy'){
  run.companion={x:w.x,y:w.y+3,hp:3,route:[],clock:0,lit:0};
 }
 a.run.field=run;a.channel=null;a.path=[];a.sound('seal');a.msg(run.title+' · '+fieldHint(a));a.dirty();
}
function point(f){return f.kind==='runes'?f.pts[f.pattern[f.step]]:f.pts[f.step];}
export function fieldPoint(a){const f=a.run.field;if(!f)return null;
 if(f.companion&&distance(f.companion,a.p)>66)return f.companion;
 if(f.kind==='hunt'||f.kind==='sentries'){const mob=a.foes.find(e=>e.fieldKey===f.origin+':'+f.step&&e.hp>0);if(mob)return mob;}
 return point(f);}
export function fieldHint(a){const f=a.run.field;if(!f)return '';
 const pt=point(f),n=f.kind==='runes'?f.pattern.length:f.pts.length,progress=' ('+(f.step+1)+'/'+n+')';
 if(f.kind==='runes')return signs[f.pattern[f.step]]+' 문양 밟고 조사'+progress;
 if(f.kind==='trace')return ['흔적 살피기','흔적 따라가기','마지막 단서 찾기'][f.step]+progress;
 if(f.kind==='escort'||f.kind==='convoy')return distance(f.companion,a.p)>66?'뒤에 남은 '+f.title+'에게 돌아가기':(f.kind==='escort'?'동행과 표식까지 이동':'수레를 표식까지 호위')+progress;
 return (f.kind==='hunt'?'표식의 수호령 추적':'근원 결정 파괴')+progress;
}
function finishStep(a){
 const f=a.run.field,n=f.kind==='runes'?f.pattern.length:f.pts.length;
 a.sparkle('frost',a.p.x,a.p.y-7);f.step++;f.marked=false;a.sound('gather');
 if(f.step<n){a.msg(f.title+' · '+fieldHint(a));a.dirty();return;}
 const goal=a.objects.find(o=>o.type==='goal'&&o.id===f.origin);a.run.field=null;
 a.s.gold+=9+a.s.chapter;a.s.inventory.shards++;a.msg('현장 임무 완료 · '+f.title);a.activate(goal);
}
export function fieldAct(a){
 const f=a.run.field;if(!f)return false;const target=point(f);
 if(f.companion&&distance(f.companion,a.p)<24&&distance(a.p,target)>28){
  if(f.companion.hp<3){f.companion.hp=3;a.sound('heal');a.msg('동행이 기운을 되찾았다.');}else a.msg(fieldHint(a));return true;
 }
 if(f.kind==='runes'){
  const tile=f.pts.find(k=>distance(k,a.p)<17);
  if(tile){if(tile.glyph===f.pattern[f.step])finishStep(a);else{a.msg('새겨진 순서는 '+f.pattern.map(k=>signs[k]).join(' → '));a.sound('ui');}return true;}return false;
 }
 if(distance(target,a.p)>28)return false;
 if(f.kind==='trace'){finishStep(a);return true;}
 if(f.companion){if(distance(f.companion,target)>32){a.msg('동행이 표식 가까이 올 때까지 곁을 지켜 줘.');return true;}
  const enemies=a.foes.filter(e=>e.room===target.room&&e.hp>0&&distance(e,target)<90);
  if(enemies.length){a.msg('표식을 지키는 수호령을 물리쳐 줘.');return true;}finishStep(a);return true;}
 a.msg(fieldHint(a));return true;
}
export function tickField(a,dt){
 const f=a.run.field;if(!f)return;const pt=point(f);
 if(f.kind==='sentries'||f.kind==='hunt'){
  if(!f.marked&&distance(pt,a.p)<110){const e=a.monster(pt.room,1,false);e.x=e.homeX=pt.x;e.y=e.homeY=pt.y;e.fieldKey=f.origin+':'+f.step;e.name=f.title;e.hp=Math.ceil(e.hp*1.9);e.maxHp=e.hp;
   if(f.kind==='sentries'){e.speed=0;e.style=3;e.cd=.4;}else{e.speed=40;e.style=4;}
   a.foes.push(e);f.marked=true;a.sound('warn');a.label(e.x,e.y-23,f.title,'#f0cf91');a.dirty();}
 }else if(f.companion){
  const companion=f.companion;companion.clock-=dt;companion.lit=Math.max(0,companion.lit-dt);
  const d=distance(companion,a.p);if(d>14&&d<90){if(companion.clock<=0||!companion.route?.length){companion.route=routeTo(a.w,companion.x,companion.y,a.p.x,a.p.y);companion.clock=.35;}
   const node=companion.route[0]||a.p,dist=distance(node,companion);
   if(dist<3)companion.route.shift();else{const step=Math.min(dist,dt*(f.kind==='escort'?81:77));companion.x+=(node.x-companion.x)/dist*step;companion.y+=(node.y-companion.y)/dist*step;}}
  if(companion.lit<=0&&a.foes.some(e=>e.hp>0&&distance(e,companion)<12)){companion.hp=Math.max(1,companion.hp-1);companion.lit=2.6;}
  if(d>96&&companion.clock<=0){companion.clock=2.4;a.label(companion.x,companion.y-16,'이쪽이야!','#f4deb1');}
 }
}
export function fieldEnemyDown(a,e){const f=a.run.field;if(!f||e.fieldKey!==f.origin+':'+f.step)return;finishStep(a);}
export function fieldActionLabel(a){
 const f=a.run.field;if(!f)return '';if(f.companion&&distance(a.p,f.companion)<23&&f.companion.hp<3)return '동행 돌보기';
 if(f.kind==='runes')return f.pts.some(k=>distance(k,a.p)<17)?'문양 확인':'';
 if(distance(a.p,point(f))<27)return f.kind==='trace'?'흔적 조사':f.companion?'표식에 도착':'';
 return '';
}
export function drawField(g,a,t){
 const f=a.run.field;if(!f)return;
 const pixel=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
 const marker=(p,label,color)=>{g.fillStyle='#273f40';g.fillRect(p.x-7,p.y-3,14,6);pixel(p.x-6,p.y-4,12,2,color);g.font='bold 9px sans-serif';g.textAlign='center';g.fillStyle='#172d30';g.fillText(label,p.x+1,p.y-9+Math.sin(t*2)*1.4+1);g.fillStyle=color;g.fillText(label,p.x,p.y-9+Math.sin(t*2)*1.4);};
 if(f.kind==='runes'){for(const k of f.pts)marker(k,signs[k.glyph],k.glyph===f.pattern[f.step]?'#ffe099':'#bac7bc');}
 else{const p=point(f);marker(p,f.kind==='trace'?'⌕':'✦','#ffe3a4');}
 if(f.companion){const p=f.companion,x=Math.round(p.x),y=Math.round(p.y);pixel(x-6,y-1,12,2,'#31454c70');
  if(f.kind==='escort'){const lift=Math.sin(t*4)*2;pixel(x-4,y-9+lift,9,7,'#639791');pixel(x-2,y-11+lift,5,10,'#b5d0aa');pixel(x,y-8+lift,2,2,'#3a5c61');pixel(x+3,y-11+lift,3,2,'#e7daad');}
  else{pixel(x-6,y-8,13,8,'#685442');pixel(x-5,y-10,11,3,'#b08f63');pixel(x-5,y-4,11,1,'#cfaa70');pixel(x-5,y,3,3,'#343f3e');pixel(x+4,y,3,3,'#343f3e');}
  if(p.hp<3)marker({x,y:y-8},'✚','#e5cf9d');
 }
}
