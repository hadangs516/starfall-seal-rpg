import {generateMap,rand,routeTo} from './world.js';
import {startField,tickField,fieldPoint,fieldHint,fieldRequired,fieldEnemyDown,fieldAct,fieldActionLabel} from './field.js';
import {hazardAt} from './landmarks.js';
import {chapters} from './chapters.js';
import {unlockLevels} from './talents.js';
export const JOBS={knight:'검사',mage:'마법사'};
export const charms=[['이끼 호박','타격 시 생명력 2 회복'],['파도 수정','회피 대기 시간 30% 단축'],['태양 파편','생명력 절반 이하에서 공격력 35% 증가']];
const phaseNames=['녹각의 숲','소용돌이의 노래','공명 수정','얼어붙은 분신','풀무의 숨결','분광의 장막'];
const mini=['이끼 파수꾼','닻의 망령','수정 집행자','서리 창기사','잿불 대장','별빛 감시자'];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const num=(v,d=0)=>Number.isFinite(v)?v:d;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const levelCost=level=>36+level*18;
export function newState(job){return {version:1,job:job==='mage'?'mage':'knight',level:1,xp:0,gold:18,chapter:0,stage:0,region:chapters[0].name,cleared:[],playSeconds:0,
 inventory:{shards:2,herbs:1,potions:3},equipment:{weapon:0,armor:0,charm:-1,owned:[]},talents:[],story:{},run:null,kills:0,deaths:0,loops:0};}
function cleanState(s,job){const defaults=newState(job);if(!s||typeof s!=='object')return defaults;const merged={...defaults,...s,inventory:{...defaults.inventory,...s.inventory},equipment:{...defaults.equipment,...s.equipment}};
 merged.chapter=clamp(Math.floor(num(merged.chapter)),0,5);merged.stage=clamp(Math.floor(num(merged.stage)),0,4);
 merged.level=clamp(Math.floor(num(merged.level,1)),1,150);merged.job=merged.job==='mage'?'mage':'knight';
 merged.cleared=Array.isArray(merged.cleared)?merged.cleared:[];merged.equipment.owned=Array.isArray(merged.equipment.owned)?merged.equipment.owned:[];
 merged.talents=unlockLevels.map((level,i)=>merged.level>=level&&[0,1].includes(s.talents?.[i])?s.talents[i]:null);
 merged.playSeconds=Math.max(0,num(merged.playSeconds));return merged;}
export class Adventure{
 constructor({state,job,emit=()=>{}}){
  this.s=cleanState(state,job);this.emit=emit;this.time=0;this.lastHit=-100;this.effectId=0;this.seconds=0;
  this.p={x:0,y:0,face:1,dx:0,dy:1,job:this.s.job,guard:0,flash:0,dash:0,imm:0,cd:0,skillCd:0,dashCd:0,swing:0,combo:0,moving:false};
  this.load(this.s.run);
 }
 get chapter(){return chapters[this.s.chapter];}
 get stage(){return this.chapter.stages[this.s.stage];}
 get depth(){return this.s.chapter*5+this.s.stage+this.s.loops*8;}
 get maxHP(){return 98+this.s.level*7+this.s.equipment.armor*14+(this.s.job==='knight'?15:0);}
 get attackPower(){return (this.s.job==='mage'?16:18)+this.s.level*1.9+this.s.equipment.weapon*3.7;}
 hasTalent(tier,choice){return this.s.talents[tier]===choice;}
 setTalent(tier,choice){
  if(!Number.isInteger(tier)||tier<0||tier>=unlockLevels.length||![0,1].includes(choice)||this.s.level<unlockLevels[tier])return false;
  this.s.talents[tier]=choice;this.sound('gather');this.dirty();return true;
 }
 get targetRoom(){if(this.run.field)return fieldPoint(this)?.room??this.run.field.origin;return this.w.goals.find(id=>!this.run.goals.includes(id))??this.w.end;}
 get targetPoint(){return fieldPoint(this)||this.w.rooms[this.targetRoom];}
 get objective(){if(this.run.field)return fieldHint(this);if(this.s.stage===4&&this.run.goals.length===3&&!this.run.expeditionSolved&&!this.run.hasBoss)return '별문에서 지역 봉인 원정';let n=this.run.goals.length;return this.run.won?'별문을 열고 다음 여정으로':n<this.w.goals.length?this.stage.targets[n]+' '+this.stage.verb:(this.s.stage===4?this.chapter.boss:mini[this.s.chapter])+' 만나기';}
 load(saved){
  this.w=generateMap(this.s.chapter,this.s.stage,this.s.loops);
  this.s.region=this.chapter.name;
  this.run={goals:[],fights:{},opened:[],visited:[0],hasBoss:false,won:false,checkpoint:0,...saved};
  this.rng=rand(this.w.seed+Math.floor(this.s.playSeconds));this.foes=[];this.shots=[];this.effects=[];this.texts=[];this.loot=[];this.path=[];this.channel=null;
  const start=this.w.rooms[this.run.checkpoint]||this.w.rooms[0];
  this.p.x=num(saved?.x,start.x);this.p.y=num(saved?.y,start.y);
  if(this.w.solid(this.p.x,this.p.y)){this.p.x=start.x;this.p.y=start.y;}
  this.p.hp=clamp(num(saved?.hp,this.maxHP),1,this.maxHP);this.p.imm=.75;this.p.guard=0;this.p.dash=0;this.p.skillCd=0;this.p.dashCd=0;this.p.cd=0;
  this.foes=Array.isArray(saved?.foes)?saved.foes.filter(e=>e.hp>0&&e.id!==undefined).map(e=>({...e,wind:null,lock:0,cd:Math.max(.45,e.cd||1)})):[];
  this.objects=[{type:'camp',x:this.w.rooms[0].x-32,y:this.w.rooms[0].y-10},{type:'fire',x:this.w.rooms[0].x+18,y:this.w.rooms[0].y+8}];
  for(const [index,id] of this.w.goals.entries()){const r=this.w.rooms[id];this.objects.push({type:'goal',id,index,label:this.stage.targets[index],x:r.x,y:r.y,done:this.run.goals.includes(id)});}
  const gate=this.w.rooms[this.w.end];this.objects.push({type:'gate',id:gate.id,x:gate.x,y:gate.y,done:this.run.won});
  for(const r of this.w.rooms.filter(r=>r.id>0)){
   const items=[['herb',-25,15],...(!this.w.goals.includes(r.id)&&r.id!==this.w.end?[['chest',16,-10]]:[])];
   for(const [type,dx,dy] of items){const id=type+r.id;this.objects.push({type,id,room:r.id,x:r.x+dx,y:r.y+dy,done:this.run.opened.includes(id)});}
  }
  this.effectId=Math.max(this.effectId,...this.foes.map(e=>e.id));
  this.hazards=this.w.rooms.filter(r=>r.id>0).map(r=>({x:r.x+(r.id%2?30:-32),y:r.y+17,r:13+(r.id%3)*2,phase:r.id*1.37,period:4.1+(r.id%3)*.6}));
  for(const r of this.w.rooms.filter(r=>[0,2,5,7].includes(r.id)))this.objects.push({type:'landmark',x:r.x+(r.id===0?36:-27),y:r.y-24});
  const camp=this.w.rooms[0];
  for(let c=0;c<6;c++)if(this.s.cleared.includes(c+':4')){
   this.objects.push({type:'lantern',id:c,x:camp.x+(c-2)*14,y:camp.y+28},{type:'visitor',id:c,x:camp.x-45+c*15,y:camp.y-33});
  }
  this.roomId=-1;this.call('world');
 }
 snapshot(){
  const {s,p}=this;return structuredClone({...s,run:{...this.run,x:Math.round(p.x),y:Math.round(p.y),hp:Math.ceil(p.hp),foes:this.foes.map(f=>({...f,wind:null}))}});
 }
 call(type,data){this.emit(type,data);}
 sound(s){this.call('sound',s);}
 msg(t){this.call('notice',t);}
 journal(kind,detail={}){this.call('journal',{kind,detail:{chapter:this.s.chapter,stage:this.s.stage,...detail}});}
 dirty(){this.call('change');}
 sparkle(kind,x,y,angle=0){this.effects.push({kind,x,y,angle,age:0,id:++this.effectId});}
 label(x,y,t,color='#fff1ba'){this.texts.push({x,y,t,color,age:0});}
 gainXP(amount){
  this.s.xp+=amount;let gained=false;
  while(this.s.xp>=levelCost(this.s.level)&&this.s.level<150){this.s.xp-=levelCost(this.s.level);this.s.level++;gained=true;}
  if(gained){this.p.hp=Math.min(this.maxHP,this.p.hp+28);this.sound('level');this.label(this.p.x,this.p.y-24,'레벨 '+this.s.level,'#ffe199');}
 }
 reward({gold=0,xp=0,item}){this.s.gold+=gold;this.gainXP(xp);if(item)this.s.inventory[item]=(this.s.inventory[item]||0)+1;this.dirty();}
 move(a,dx,dy){const radius=a===this.p?4:3.5;
  const clear=(x,y)=>!this.w.solid(x-radius,y-radius)&&!this.w.solid(x+radius,y-radius)&&!this.w.solid(x-radius,y+radius)&&!this.w.solid(x+radius,y+radius);
  if(clear(a.x+dx,a.y))a.x+=dx;if(clear(a.x,a.y+dy))a.y+=dy;
 }
 navigate(x,y){this.path=routeTo(this.w,this.p.x,this.p.y,x,y);return this.path.length>0;}
 nearby(range=70){return this.foes.filter(e=>e.hp>0&&dist(e,this.p)<=range).sort((a,b)=>dist(a,this.p)-dist(b,this.p));}
 facing(target){let dx=target.x-this.p.x,dy=target.y-this.p.y,len=Math.hypot(dx,dy)||1;this.p.dx=dx/len;this.p.dy=dy/len;if(Math.abs(dx)>1)this.p.face=Math.sign(dx);return [dx/len,dy/len];}
 strike(){
  const p=this.p;if(p.cd>0||p.dash>0||this.channel)return;
  if(p.job==='mage'){
   const far=this.hasTalent(0,0);
   p.cd=.42;p.swing=.23;const target=this.nearby(far?166:137)[0];if(target)this.facing(target);
   this.shots.push({player:true,x:p.x,y:p.y,dx:p.dx*188,dy:p.dy*188,life:far?1:.87,damage:this.attackPower,color:'#b3ebe4'});
   this.sound('cast');this.sparkle('frost',p.x+p.dx*9,p.y+p.dy*9);
  }else{
   p.combo=this.time-this.lastHit<.82?(p.combo+1)%3:0;this.lastHit=this.time;
   const heavy=p.combo===2;
   p.cd=heavy?(this.hasTalent(3,0)?.27:.46):.31;p.swing=.21;
   const targets=this.nearby((heavy?46:36)+(this.hasTalent(0,0)?10:0));if(targets[0])this.facing(targets[0]);
   for(const e of targets){
    const vx=e.x-p.x,vy=e.y-p.y;if(!heavy&&vx*p.dx+vy*p.dy< -7)continue;
    this.damage(e,this.attackPower*(heavy?1.5:1),heavy);
    if(heavy&&this.hasTalent(1,0))p.hp=Math.min(this.maxHP,p.hp+3);
   }
   if(heavy&&this.hasTalent(2,0))this.shots.push({player:true,blade:true,x:p.x+p.dx*12,y:p.y+p.dy*12,dx:p.dx*165,dy:p.dy*165,life:.57,damage:this.attackPower*.75,color:'#ffe19e'});
   this.sound('attack');this.sparkle('slash',p.x+p.dx*16,p.y+p.dy*16-5,Math.atan2(p.dy,p.dx));
  }
 }
 skill(){
  const p=this.p;if(p.skillCd>0||this.channel)return;
  if(p.job==='knight'){p.guard=this.hasTalent(0,1)?1.35:.95;p.skillCd=2.7;this.sound('ui');this.label(p.x,p.y-20,'받아치기','#bddbe4');}
  else{const radius=this.hasTalent(0,1)?94:73;
   p.skillCd=this.hasTalent(2,1)?3.4:4.4;this.sound('cast');this.sparkle('frost',p.x,p.y-4);this.call('pulse',{x:p.x,y:p.y,r:radius-2,color:'#bde4e6'});
   for(const e of this.nearby(radius)){e.frozen=e.boss?.7:2.0;this.damage(e,this.attackPower*1.1);}}
  this.journal('skill');
 }
 dodge(dx,dy){const p=this.p;if(p.dashCd>0||this.channel)return;let len=Math.hypot(dx,dy);if(len){p.dx=dx/len;p.dy=dy/len;}p.dash=this.hasTalent(1,1)?.24:.18;p.imm=Math.max(p.imm,.34);p.dashCd=this.s.equipment.charm===1?.85:1.3;p.guard=0;this.path=[];this.sound('dash');this.journal('dodge');}
 heal(){if(this.s.inventory.potions<1){this.msg('남은 약병이 없어. 공방에서 약초로 만들 수 있어.');return;}if(this.p.hp>=this.maxHP){this.msg('생명력이 가득 차 있어.');return;}this.s.inventory.potions--;this.p.hp=Math.min(this.maxHP,this.p.hp+Math.ceil(this.maxHP*.56));if(this.hasTalent(3,1))this.p.imm=2;this.sound('heal');this.label(this.p.x,this.p.y-16,'회복','#b8e5af');this.dirty();}
 damage(e,amount,stun=false){
  if(e.hp<=0)return;const pow=this.s.equipment.charm===2&&this.p.hp<this.maxHP/2?1.35:1;
  if(e.final&&this.foes.some(f=>f.hp>0&&f.ward===e.id)){amount*=.22;this.label(e.x,e.y-26,'결계를 깨뜨려!', '#a5d9d1');}
  amount=Math.max(1,Math.round(amount*pow));e.hp-=amount;e.flash=.12;
  if(stun){e.wind=null;e.lock=e.boss?.25:.6;this.call('hitstop',.047);this.call('shake',1.7);}
  this.label(e.x,e.y-18,amount,stun?'#ffe08a':'#fff0d2');this.sparkle('hit',e.x,e.y-7);
  if(this.s.equipment.charm===0)this.p.hp=Math.min(this.maxHP,this.p.hp+2);
  if(e.final&&e.hp>0&&!e.phase&&e.hp<e.maxHp*.57){
   e.phase=2;e.wind=null;e.lock=.45;const room=this.w.rooms[e.room];
   for(let i=0;i<2;i++){const f=this.monster(e.room,i+1);f.ward=e.id;f.hp=f.maxHp=Math.ceil(25+this.depth*3);
    f.name=phaseNames[this.s.chapter]+' 파편';f.x=f.homeX=room.x+(i?33:-33);f.y=f.homeY=room.y+(i?15:-14);
    f.style=[3,1,2,3,4,3][this.s.chapter];if(this.s.chapter===2||this.s.chapter===5)f.speed=0;this.foes.push(f);}
   this.sound('warn');this.msg(phaseNames[this.s.chapter]+' · 빛줄기로 연결된 파편을 깨뜨려!');
  }
  if(e.hp<=0){this.killed(e);}else this.sound('hit');
 }
 killed(e){
  this.s.kills++;let value=e.boss?18+this.depth*2:3+Math.floor(this.depth/3);
  this.s.gold+=value;this.gainXP(e.boss?30+this.depth*3:8+this.depth);
  if(e.boss||this.rng()<.24)this.s.inventory.shards+=e.boss?3:1;
  if(this.rng()<.23)this.s.inventory.herbs++;this.loot.push({x:e.x,y:e.y,age:0});
  this.journal('kill',{enemy:e.name||'수호령'});fieldEnemyDown(this,e);
  if(e.boss){this.foes.filter(f=>f.ward===e.id).forEach(f=>{f.hp=0;});this.run.won=true;this.objects.find(o=>o.type==='gate').done=true;this.sound('victory');this.msg('별문이 열렸다. 문에 다가가 여정을 이어 가자.');if(this.s.stage===4)this.journal('boss',{enemy:e.name});}
  const fight=this.run.fights[e.room];if(fight&&!this.foes.some(f=>f.room===e.room&&f.hp>0)){
   if(!e.boss&&!fight.done&&fight.wave<fight.total){fight.wave++;this.spawnWave(e.room,fight.wave);this.msg('증원 도착 · '+fight.wave+' / '+fight.total);}
   else{fight.done=true;if(!e.boss)this.label(e.x,e.y-28,'길이 열렸다','#d2eaba');}}
  this.dirty();
 }
 hurt(amount,source){let p=this.p;if(p.imm>0||p.dash>0)return;
  if(p.guard>0){this.sound('parry');this.call('hitstop',.085);this.call('shake',3);p.swing=.23;p.combo=2;p.guard=0;p.skillCd=.55;p.imm=.48;this.journal('parry');this.sparkle('slash',p.x,p.y-7,Math.atan2(p.dy,p.dx));this.label(p.x,p.y-26,'반격!','#fff0b0');
   let foes=this.nearby(65);if(source&&source.hp>0&&!foes.includes(source))foes.push(source);for(const e of foes)this.damage(e,this.attackPower*(this.hasTalent(2,1)?3.36:2.1),true);return;}
  p.hp=Math.max(0,p.hp-amount);p.imm=.68;p.flash=.22;this.sound('hurt');this.label(p.x,p.y-19,'−'+amount,'#ffb3a2');this.call('shake',3);
  if(p.hp===0){this.s.deaths++;const r=this.w.rooms[this.run.checkpoint]||this.w.rooms[0];p.x=r.x;p.y=r.y+14;p.hp=this.maxHP;p.imm=2;this.path=[];this.shots=[];this.channel=null;
   this.foes.forEach(e=>{e.wind=null;e.x=e.homeX;e.y=e.homeY;e.cd=1.4;});this.msg('별불이 너를 다시 불렀다. 마지막 제단에서 깨어났다.');this.dirty();}
 }
 monster(room,i,boss=false,wave=1){const r=this.w.rooms[room],ang=(i*.42+this.rng()*.44)*Math.PI*2,rad=24+this.rng()*24;
  let x=r.x+Math.cos(ang)*rad,y=r.y+Math.sin(ang)*rad;if(this.w.solid(x,y)){x=r.x;y=r.y;}
  const final=boss&&this.s.stage===4;let hp=Math.round((boss?(final?232:126):24+wave*3)+this.depth*(boss?(final?21:10):3.1));
  return {id:++this.effectId,x,y,homeX:x,homeY:y,room,hp,maxHp:hp,style:(this.s.chapter+room+i+wave)%5,boss,final,name:boss?(final?this.chapter.boss:mini[this.s.chapter]):['숲발톱','밤날개','돌지기','별도깨비','창 파수꾼'][(this.s.chapter+room+i+wave)%5],
   face:1,moving:false,flash:0,cd:.6+this.rng(),lock:0,frozen:0,wind:null,turn:0,speed:boss?29:22+this.rng()*11};}
 spawnWave(room,wave){const n=2+((room+wave+this.s.stage)%2)+(this.s.chapter>=2?1:0);
  for(let i=0;i<n;i++)this.foes.push(this.monster(room,i,false,wave));this.sound('warn');}
 enter(room){if(this.roomId===room.id)return;this.roomId=room.id;
  if(!this.run.visited.includes(room.id)){this.run.visited.push(room.id);this.journal('visit',{room:room.id});}
  if(room.id===0)return;
  if(room.id===this.w.end){if(this.run.goals.length===this.w.goals.length&&!this.run.hasBoss&&(this.s.stage!==4||this.run.expeditionSolved)){this.run.hasBoss=true;
    this.run.fights[room.id]={wave:1,total:1,done:false};let boss=this.monster(room.id,0,true);this.foes.push(boss);this.msg(boss.name+' 출현 · 붉은 예고선을 피해!');this.sound('warn');this.dirty();}return;}
  if(!this.run.fights[room.id]){const total=this.w.goals.includes(room.id)&&this.s.stage>=2?2:1;this.run.fights[room.id]={wave:1,total,done:false};this.spawnWave(room.id,1);}
 }
 attackMode(e){if(!e.boss)return ['lunge','fan','ring','bolt','lunge'][e.style];const patterns=[['lunge','ring','fan'],['fan','ring','bolt'],['ring','lunge','burst'],['bolt','fan','lunge'],['burst','ring','lunge'],['fan','burst','ring']];
  const seq=patterns[this.s.chapter];return seq[e.turn++%seq.length];}
 enemy(e,dt){
  if(e.hp<=0)return;let p=this.p;const d=dist(p,e),dx=(p.x-e.x)/(d||1),dy=(p.y-e.y)/(d||1);
  e.flash=Math.max(0,e.flash-dt);e.lock=Math.max(0,e.lock-dt);e.frozen=Math.max(0,e.frozen-dt);e.moving=false;
  if(e.lock||e.frozen)return;
  const homeDist=Math.hypot(e.x-e.homeX,e.y-e.homeY);
  if(homeDist>100||(d>135&&homeDist>8)){e.wind=null;const back=dt*e.speed*1.35;this.move(e,(e.homeX-e.x)/homeDist*back,(e.homeY-e.y)/homeDist*back);return;}
  if(d>235)return;
  if(e.wind){let w=e.wind;w.left-=dt;if(w.left>0)return;e.wind=null;
   const damage=6+Math.floor(this.depth*.9)+(e.boss?7:0);
   if(w.mode==='lunge'){const vx=p.x-w.x,vy=p.y-w.y,dot=vx*w.dx+vy*w.dy;
    if(dot>=-6&&dot<=w.r+7&&Math.abs(vx*w.dy-vy*w.dx)<13)this.hurt(damage,e);
    for(let s=0;s<8;s++)this.move(e,w.dx*w.r/10,w.dy*w.r/10);this.sparkle('slash',e.x,e.y-4,Math.atan2(w.dy,w.dx));}
   else if(w.mode==='ring'){if(dist(p,e)<w.r+4)this.hurt(damage,e);this.call('pulse',{x:e.x,y:e.y,r:w.r,color:'#f2aa85'});this.sparkle('fire',e.x,e.y-4);}
   else {const count=w.mode==='burst'?9:w.mode==='fan'?(e.final?5:3):1;
    for(let i=0;i<count;i++){const a=Math.atan2(w.dy,w.dx)+(w.mode==='burst'?i*Math.PI*2/count:(i-(count-1)/2)*.26);
     this.shots.push({player:false,x:e.x,y:e.y,dx:Math.cos(a)*87,dy:Math.sin(a)*87,life:1.8,damage,source:e.id,color:e.boss?'#ffb194':'#ebc098'});}}
   e.cd=e.boss?(e.hp<e.maxHp/2?.60:.94):1.1+this.rng()*.65;return;
  }
  e.cd-=dt;const ranged=e.style===1||e.style===3;
  const range=e.boss?73:ranged?82:e.style===2?31:28;
  if(e.final&&e.phase&&this.s.chapter===1&&d<46&&d>4){this.move(e,-dx*18*dt,-dy*18*dt);}
  if(d>range-5){this.move(e,dx*e.speed*dt,dy*e.speed*dt);e.moving=true;e.face=dx<0?-1:1;}
  if(e.final&&e.phase&&this.s.chapter===3&&e.cd<-.5&&d>46&&d<140){const room=this.w.rooms[e.room];e.x=room.x+(e.x<room.x?21:-21);e.y=room.y+12;}
  if(d<range+8&&e.cd<=0){let mode=this.attackMode(e);let duration=e.boss?.77:.64,r=mode==='ring'?(e.boss?57:35):mode==='lunge'?(e.boss?82:45):70;
   e.wind={mode,dx,dy,x:e.x,y:e.y,left:duration,total:duration,r};}
 }
 advanceShots(dt){for(const s of this.shots){s.life-=dt;if(s.life<=0)continue;s.x+=s.dx*dt;s.y+=s.dy*dt;if(this.w.solid(s.x,s.y)){s.life=0;continue;}
  if(s.player){
   const e=this.foes.find(e=>e.hp>0&&dist(s,e)<(e.boss?17:11));
   if(e){
    s.life=0;const frozen=!s.blade&&e.frozen>0;
    if(frozen){e.frozen=0;if(this.hasTalent(1,0))this.p.hp=Math.min(this.maxHP,this.p.hp+4);}
    this.damage(e,s.damage*(frozen?(this.hasTalent(3,0)?2.8:2.15):1),frozen);
    if(!s.blade&&this.hasTalent(2,0)){
     const second=this.foes.find(f=>f!==e&&f.hp>0&&dist(e,f)<34);
     if(second)this.damage(second,s.damage*.48);
    }
   }
  }
  else if(dist(s,this.p)<9){s.life=0;this.hurt(s.damage,this.foes.find(e=>e.id===s.source));}}
  this.shots=this.shots.filter(s=>s.life>0);}
 closestObject(){return this.objects.filter(o=>!(o.done&&['herb','chest','goal'].includes(o.type))&&!['camp','landmark','lantern','visitor'].includes(o.type)&&dist(o,this.p)<32).sort((a,b)=>dist(a,this.p)-dist(b,this.p))[0];}
 actionLabel(o=this.closestObject()){const field=fieldActionLabel(this);if(field)return field;if(!o)return '';if(o.type==='goal')return this.stage.targets[o.index]+' '+this.stage.verb;if(o.type==='gate')return this.run.won?'다음 여정':this.s.stage===4&&this.run.goals.length===3&&!this.run.expeditionSolved?'지역 봉인 원정 시작':'별문 조사';if(o.type==='herb')return '약초 채집';if(o.type==='chest')return '상자 열기';return '모닥불에서 쉬기';}
 interact(){
  if(this.channel){return this.finishTune();}if(fieldAct(this))return;
  const obj=this.closestObject();if(!obj){this.msg('가까운 제단이나 물건 옆에서 조사해 봐.');return;}
  if(obj.type==='fire'){this.p.hp=this.maxHP;this.sound('heal');this.msg('모닥불에 앉아 생명력을 모두 회복했다.');return;}
  if(obj.type==='gate'){if(this.run.won)this.call('clear');else if(this.run.goals.length<this.w.goals.length)this.msg('먼저 '+this.objective+' · '+this.run.goals.length+'/3');else if(this.s.stage===4&&!this.run.hasBoss&&!this.run.expeditionSolved)this.call('expedition');else this.msg('파수꾼을 쓰러뜨리면 별문이 열린다.');return;}
  if(obj.type==='goal'){
   if(this.run.field){this.msg(fieldHint(this));return;}
   if(obj.index!==this.run.goals.length){this.msg('이곳은 아직 잠들어 있다. 먼저 '+this.objective+'!');return;}
   if(this.run.fights[obj.id]&&!this.run.fights[obj.id].done){this.msg('주변 수호령을 물리치면 조사할 수 있어.');return;}
   if(fieldRequired(this,obj)){startField(this,obj);return;}
   if(obj.index===2&&!this.run.trialSolved){this.call('trial');return;}
   if(this.s.stage%2===1){this.channel={obj,age:0};this.path=[];this.msg('빛이 가운데 금빛 칸에 닿을 때 조사!');return;}
   this.activate(obj);return;
  }
  if(obj.type==='chest'&&this.run.fights[obj.room]&&!this.run.fights[obj.room].done){this.msg('상자를 지키는 수호령이 남아 있어.');return;}
  if(obj.type==='chest'){const gold=13+this.depth;this.s.gold+=gold;this.s.inventory.shards+=2;this.s.inventory.potions++;this.msg('여행자의 상자 · '+gold+'금화, 별가루 2개, 약병 1개');this.journal('chest');}
  else{this.s.inventory.herbs+=2;this.msg('달잎 약초 2개를 땄다. 공방에서 약병을 만들 수 있다.');this.journal('gather');}
  obj.done=true;this.run.opened.push(obj.id);this.sound('gather');this.dirty();
 }
 tunePosition(){return this.channel?(1-Math.cos(this.channel.age*3.15))/2:0;}
 trialDone(){if(this.run.trialSolved)return;this.run.trialSolved=true;const goal=this.objects.find(o=>o.type==='goal'&&o.index===2);if(goal&&!goal.done&&this.run.goals.length===2)this.activate(goal);this.dirty();}
 expeditionDone(){this.run.expeditionSolved=true;this.roomId=-1;const room=this.w.roomAt(this.p.x,this.p.y);if(room)this.enter(room);this.dirty();}
 finishTune(){if(!this.channel)return;let v=this.tunePosition();if(v>.27&&v<.73){const o=this.channel.obj;this.channel=null;this.activate(o);}else this.msg('금빛 칸 안에서 다시 눌러 봐.');}
 activate(o){o.done=true;this.run.goals.push(o.id);this.run.checkpoint=o.id;this.p.hp=Math.min(this.maxHP,this.p.hp+16);this.s.gold+=5;this.gainXP(10+this.depth);this.sound('seal');this.sparkle('fire',o.x,o.y-10);this.msg(this.stage.targets[o.index]+' · '+this.run.goals.length+'/3  |  다음은 '+this.objective);this.journal('gather');this.dirty();}
 finish(){
  if(!this.run.won)return;const key=this.s.chapter+':'+this.s.stage,first=!this.s.cleared.includes(key);
  if(first){this.s.cleared.push(key);this.s.gold+=30+this.depth*3;this.s.inventory.shards+=4;this.s.inventory.potions++;this.gainXP(45+this.depth*3);}
  if(this.s.chapter===5&&this.s.stage===4){this.s.ending=true;this.s.run=this.snapshot().run;this.dirty();return 'ending';}
  this.s.stage++;if(this.s.stage===5){this.s.stage=0;this.s.chapter++;}this.s.run=null;this.load(null);this.dirty();return 'next';
 }
 replay(c,s,loop=false){this.s.chapter=c;this.s.stage=s;if(loop)this.s.loops++;this.s.run=null;this.load(null);this.dirty();}
 craft(kind,index=0){let s=this.s,inv=s.inventory,eq=s.equipment;
  if(kind==='potion'){if(inv.herbs<2){this.msg('약초 2개가 필요해.');return false;}inv.herbs-=2;inv.potions++;}
  else if(kind==='charm'){if(!eq.owned.includes(index)){if(s.gold<45||inv.shards<5){this.msg('금화 45개와 별가루 5개가 필요해.');return false;}s.gold-=45;inv.shards-=5;eq.owned.push(index);}eq.charm=index;}
  else if(kind==='weapon'||kind==='armor'){const rank=eq[kind],cost=18+rank*12,mats=2+Math.floor(rank/2);if(s.gold<cost||inv.shards<mats){this.msg('강화 재료가 부족해.');return false;}s.gold-=cost;inv.shards-=mats;eq[kind]++;if(kind==='armor')this.p.hp+=14;}
  else return false;this.sound('gather');this.dirty();return true;
 }
 tick(dt,input={},elapsed=dt){
  this.time+=dt;this.seconds+=elapsed;while(this.seconds>=1){this.s.playSeconds++;this.seconds--;}
  const p=this.p;for(const key of ['cd','skillCd','dashCd','swing','guard','flash','imm'])p[key]=Math.max(0,p[key]-dt);
  let dx=input.x||0,dy=input.y||0;
  if(this.channel){this.channel.age+=dt;if(dx||dy)this.channel=null;}
  if(dx||dy)this.path=[];else if(this.path.length){let next=this.path[0],d=dist(p,next);if(d<4)this.path.shift();else{dx=(next.x-p.x)/d;dy=(next.y-p.y)/d;}}
  let l=Math.hypot(dx,dy);p.moving=l>.05;if(l>.05&&!p.dash){p.dx=dx/l;p.dy=dy/l;if(Math.abs(dx)>.05)p.face=Math.sign(dx);}
  if(p.dash>0){p.dash=Math.max(0,p.dash-dt);this.move(p,p.dx*216*dt,p.dy*216*dt);}
  else if(p.moving&&!this.channel){const speed=p.guard?32:77;this.move(p,dx/Math.max(1,l)*speed*dt,dy/Math.max(1,l)*speed*dt);}
  const room=this.w.roomAt(p.x,p.y);if(room)this.enter(room);else this.roomId=-1;
  for(const h of this.hazards)if(hazardAt(h,this.time).active&&Math.hypot(h.x-p.x,(h.y-p.y)/.70)<h.r&&p.imm<=0)this.hurt(4+Math.floor(this.depth*.45));
  tickField(this,dt);if(input.attack)this.strike();for(const e of [...this.foes])this.enemy(e,dt);this.advanceShots(dt);this.foes=this.foes.filter(e=>e.hp>0);
  for(const e of [...this.effects,...this.texts,...this.loot])e.age+=dt;
  this.effects=this.effects.filter(e=>e.age<.55);this.texts=this.texts.filter(e=>e.age<.72);this.loot=this.loot.filter(e=>e.age<.7);
 }
}
