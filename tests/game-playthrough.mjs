import assert from 'node:assert/strict';
import {Adventure} from '../game/engine.js';
import {generateMap,routeTo} from '../game/world.js';
import {chapters} from '../game/chapters.js';
for(let c=0;c<6;c++)for(let s=0;s<5;s++){
 const w=generateMap(c,s);assert.equal(w.goals.length,3);
 const walk=[0,...w.goals,w.end];
 for(let i=1;i<walk.length;i++){const a=w.rooms[walk[i-1]],b=w.rooms[walk[i]];assert.ok(routeTo(w,a.x,a.y,b.x,b.y).length);}
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function run(job){
 let a; const gates={trial:0,expedition:0},events=(type)=>{if(type==='trial'){gates.trial++;a.trialDone();}if(type==='expedition'){gates.expedition++;a.expeditionDone();}};a=new Adventure({job,emit:events});let simSeconds=0,regions=[],stageMs=0,farthest=-1,deadBosses=0;
 const dt=1/24;
 for(let chapter=0;chapter<6;chapter++){
  let before=simSeconds;
  for(let stage=0;stage<5;stage++){
   assert.equal(a.s.chapter,chapter);assert.equal(a.s.stage,stage);
   let resolved=false,t=0,interactions=0,saveChecked=false,stall=0,prev={x:a.p.x,y:a.p.y},targetKey='';
   for(let i=0;i<24*60*22;i++){
    let next=a.targetRoom,r=a.w.rooms[next],o=a.objects.find(o=>o.id===next&&o.type===(a.run.goals.length<3?'goal':'gate')),p=a.p;
    const field=a.run.field,point=a.targetPoint;if(field)o=point;
    const nearby=a.nearby(116),local=a.foes.filter(f=>f.hp>0&&f.room===next);
    const guard=local.length&&a.w.roomAt(p.x,p.y)?.id===next ? [...local].sort((u,v)=>distance(u,p)-distance(v,p))[0] : null;
    const fieldMob=field&&a.foes.find(e=>e.hp>0&&e.fieldKey===field.origin+':'+field.step);const focus=fieldMob||guard || nearby.find(f=>distance(f,p)<24);
    const hazard=!!a.hazards.find(h=>Math.hypot(h.x-p.x,(h.y-p.y)/.7)<h.r);
    if(p.hp<a.maxHP*.48&&a.s.inventory.potions>0)a.heal();
    const threat=nearby.find(f=>f.wind&&f.wind.left<.20&&distance(f,p)<52);
    if(threat&&p.skillCd===0&&job==='knight')a.skill();
    else if(job==='mage'&&p.skillCd===0&&nearby.some(f=>distance(f,p)<69))a.skill();
    if(threat&&p.guard===0&&p.dashCd===0&&p.hp<a.maxHP*.55)a.dodge(-threat.wind.dy,threat.wind.dx);
    if(focus) {
     const f=focus,reach=job==='mage'?100:29,d=distance(f,p);
     if(d>reach){if(i%8===0||!a.path.length)a.navigate(f.x,f.y);}else a.path=[];
     a.tick(dt,{attack:d<=reach+7});
    }else {
     if(distance(p,o)<(field?13:25)&&(!local.length||a.run.won||field)){
      a.path=[];
      if(a.run.won){deadBosses++;const ending=a.finish();if(chapter===5&&stage===4)assert.equal(ending,'ending');resolved=true;break;}
      if(a.channel){const v=a.tunePosition();if(v>.35&&v<.65)a.interact();}
      else if(i%3===0){a.interact();interactions++;}
     }else if(targetKey!==next||!a.path.length||i%96===0){a.navigate(point.x,point.y+(field?0:5));targetKey=next;}
     a.tick(dt,{attack:true});
    }
    if(!saveChecked&&a.run.goals.length===1){const saved=a.snapshot();let again=new Adventure({state:saved,emit:events});assert.deepEqual(again.run.goals,a.run.goals);assert.equal(again.s.job,job);assert.equal(again.p.hp,Math.ceil(a.p.hp));a=again;saveChecked=true;}
    if(i%120===0){if(distance(prev,a.p)<2)stall++;else stall=0;prev={x:a.p.x,y:a.p.y};}
    t+=dt;simSeconds+=dt;
    if(stall>48)throw Error(JSON.stringify({job,chapter,stage,sec:t,goals:a.run.goals,won:a.run.won,room:a.roomId,foes:a.foes.map(f=>[f.room,f.hp,Math.round(distance(f,p))]),hp:p.hp,path:a.path.length,objective:a.objective,nearest:a.closestObject(),p:[p.x,p.y],target:[r.x,r.y],channel:!!a.channel,field:a.run.field,hazard,interactions}));
   }
   assert.ok(resolved,job+' stage timed out: '+chapter+'/'+stage+' '+JSON.stringify({goals:a.run.goals,kills:a.s.kills,deaths:a.s.deaths,foes:a.foes.map(e=>[e.room,e.hp]),objective:a.objective,x:a.p.x,y:a.p.y}));
   stageMs+=t;
   if(t>farthest)farthest=t;
   while(a.s.inventory.herbs>=2&&a.s.inventory.potions<7)a.craft('potion');
   for(const kind of ['weapon','armor'])a.craft(kind);
   if(a.s.equipment.charm!==0)a.craft('charm',0);
  }
  regions.push(Math.round(simSeconds-before));
 }
 assert.equal(gates.trial,30);assert.equal(gates.expedition,6);assert.equal(a.s.cleared.length,30);assert.equal(deadBosses,30);assert.equal(a.s.ending,true);
 console.log(job,JSON.stringify({stages:a.s.cleared.length,regionBosses:chapters.map(c=>c.boss),simulatedMinutes:Math.round(simSeconds/60),longestStageSeconds:Math.round(farthest),regionalMinutes:regions.map(n=>Math.round(n/60)),kills:a.s.kills,deaths:a.s.deaths,finishLevel:a.s.level}));
}
run('knight');run('mage');
