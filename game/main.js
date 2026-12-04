import {Adventure,JOBS,levelCost,charms} from './engine.js';
import {chapters} from './chapters.js';
import {Scene} from './scene.js';
import {createAudio} from './audio.js';
import {createChronicle} from './story.js';
import {talents,unlockLevels} from './talents.js';
const css=new URL('./game.css',import.meta.url).href;
const escapeText=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(id,label,small='',classes='')=>'<button type="button" data-do="'+id+'" class="'+classes+'">'+label+(small?'<small>'+small+'</small>':'')+'</button>';
export function startGame({canvas,container,state=null,job='knight',onChange=()=>{},onNotice=()=>{},onExit=()=>{},onMuteChange=()=>{}}){
 if(!document.querySelector('link[data-starfallsheet]')){const link=document.createElement('link');link.rel='stylesheet';link.href=css;link.dataset.starfallsheet='';document.head.append(link);}
 const ui=document.createElement('div');ui.className='sf-game';container.append(ui);
 ui.innerHTML='<div class="sf-vitals sf-pane"><span class="sf-medal"></span><div class="sf-vdata"><div class="sf-vhead"><strong></strong><span></span></div><div class="sf-hp"><i></i></div><div class="sf-xp"><i></i></div></div></div><button class="sf-goal" data-do="map"><small></small><b></b></button><div class="sf-bossbar" hidden><b></b><i></i></div><div class="sf-topright"><button class="sf-map-btn sf-pane" data-do="map" aria-label="지역 지도"><canvas width="91" height="58"></canvas></button><button class="sf-menu-btn sf-pane" data-do="menu" aria-label="여행 메뉴">☰</button></div><div class="sf-toast" role="status"></div><button class="sf-context" data-do="interact"></button><div class="sf-hotbar">'+[['attack','Z','공격'],['skill','X','특기'],['dodge','Space','회피'],['interact','E','조사'],['heal','Q','약병'],['map','M','지도'],['menu','Tab','메뉴']].map(([id,key,t])=>button(id,'<kbd>'+key+'</kbd>'+t)).join('')+'</div><div class="sf-stick" aria-label="이동 조이스틱"><i class="sf-knob"></i></div><div class="sf-actions">'+[['attack','✦','공격'],['skill','◇','특기'],['dodge','»','회피'],['heal','+','약병']].map(([id,s,t])=>'<button type="button" data-act="'+id+'" aria-label="'+t+'"><span>'+s+'</span>'+t+'</button>').join('')+'</div><div class="sf-modal" hidden></div>';
 const $=q=>ui.querySelector(q),audio=createAudio(),modal=$('.sf-modal'),toast=$('.sf-toast'),keys=new Set(),ctrl=new AbortController(),signal=ctrl.signal;
 let app,scene,journal,active=true,muted=false,hostPaused=false,journalPaused=false,dialog='',raf=0,prev=0,hudClock=0,toastEnd=0,hold=false,stickId=null,stickX=0,stickY=0,atlasChapter=0,pendingRoute=null,postSoon=false,freezeUntil=0;
 function announce(message){const inline=modal.querySelector('.sf-inline-status');if(inline)inline.textContent=message;toast.textContent=message;toast.classList.add('visible');toastEnd=performance.now()+3300;}
 function snapshot(){const data=app.snapshot();if(journal)data.story=journal.snapshot();return data;}
 function change(){if(postSoon||!active)return;postSoon=true;queueMicrotask(()=>{postSoon=false;if(active)onChange(snapshot());});}
 function events(type,data){
  if(type==='world'&&scene){scene.reset(app);hudClock=1;return;}
  if(type==='sound'){audio.sfx(data);return;}
  if(type==='notice'){announce(data);return;}
  if(type==='hitstop'){freezeUntil=Math.max(freezeUntil,performance.now()+data*1000);return;}
  if(type==='shake'&&scene){scene.shake=Math.max(scene.shake,data);return;}
  if(type==='pulse'&&scene){scene.pulses.push({...data,age:0});return;}
  if(type==='change'){change();return;}
  if(type==='journal'){journal?.event(data.kind,data.detail);return;}
  if(type==='trial'){if(journal.hasTrial(app.s.chapter,app.s.stage))app.trialDone();else journal.openTrial(app.s.chapter,app.s.stage,()=>app.trialDone());return;}
  if(type==='expedition'){if(journal.hasExpedition(app.s.chapter))app.expeditionDone();else journal.openExpedition(app.s.chapter,()=>app.expeditionDone());return;}
  if(type==='clear')renderDialog('clear');
 }
 app=new Adventure({state,job,emit:events});scene=new Scene(canvas,app);
 const paused=()=>hostPaused||journalPaused||!!dialog||document.hidden;
 function resetInput(){keys.clear();hold=false;stickId=null;stickX=stickY=0;$('.sf-knob').style.transform='';}
 function updatePause(){if(paused())resetInput();audio.pause(paused());prev=performance.now();}
 journal=createChronicle({container:ui,data:app.s.story,onReward:r=>app.reward(r),onChange:change,onPause:v=>{journalPaused=v;updatePause();},onNotice:announce});
 function closeDialog(){dialog='';modal.hidden=true;modal.replaceChildren();updatePause();}
 function openJournal(tab){closeDialog();journal.open(app.s.chapter,tab);}
 function intro(){announce(app.stage.name+' · '+app.objective);app.journal('visit',{stage:app.s.stage,room:0});}
 function route(){const r=app.targetPoint;closeDialog();app.navigate(r.x,r.y+3);announce('금빛 표식까지 이동해. 방향키나 조이스틱으로 멈출 수 있어.');}
 function money(){return '<div class="sf-wallet"><span>금화 '+app.s.gold+'</span><span>별가루 '+app.s.inventory.shards+'</span><span>약초 '+app.s.inventory.herbs+'</span><span>약병 '+app.s.inventory.potions+'</span></div>';}
 function available(c,i){const n=c*5+i;return !n||app.s.cleared.includes(c+':'+i)||app.s.cleared.includes(Math.floor((n-1)/5)+':'+((n-1)%5));}
 function renderDialog(type){
  dialog=type;modal.hidden=false;updatePause();const c=app.s.chapter,i=app.s.stage,s=app.s,eq=s.equipment;
  let title='',body='',caption=app.chapter.name+'  /  '+(c+1)+'장';
  if(type==='menu'){
   title='여행 가방';body='<p>'+app.stage.story+'</p>'+money()+'<div class="sf-menu-grid" style="margin-top:9px">'+button('map','지역 지도','목적지와 이동 경로')+button('forge','야영 공방','장비 강화와 약병 제작')+button('talents','직업 재능','레벨마다 두 가지 중 하나 선택')+button('journal','별지기 수첩','의뢰 · 퍼즐 · 유물')+button('atlas','여정 목록','완료한 임무 다시 걷기')+button('guide','모험 안내','직업과 조작 방법')+button('sound',muted?'소리 켜기':'소리 끄기','음악 · 전투 효과음')+button('exit','타이틀로','현재 여정을 저장')+'</div>';
  }else if(type==='guide'){
   title='모험 안내';body='<p>금빛 표식 세 곳을 차례로 조사하고 별문의 파수꾼을 쓰러뜨려. 휴대폰에서는 왼손으로 움직이고 오른손으로 싸워.</p><p>검사는 3연격과 받아치기, 마법사는 서리 폭발 뒤 일반 공격으로 빙결을 깨뜨릴 수 있어. 붉은 예고선이 차오르면 회피해.</p><div class="sf-wallet">WASD / 방향키 이동 · Z 공격 · X 특기 · Space 회피 · E 조사 · Q 약병 · G 길 안내 · J 수첩</div>';
  }else if(type==='map'){
   title=app.stage.name;caption='현장 지도  /  '+app.chapter.name;body='<canvas class="sf-map-large" width="364" height="210" aria-label="현재 위치와 제단 위치"></canvas><p>'+app.stage.story+'</p><div class="sf-wallet">'+app.stage.targets.map((t,k)=>'<span>'+(k<app.run.goals.length?'✓ ':k+1+'. ')+t+'</span>').join('')+'</div><div class="sf-tools">'+button('route','목적지로 이동','','sf-primary')+button('journal','수첩')+'</div>';
  }else if(type==='forge'){
   title='야영 공방';body=money()+'<h3>장비</h3><div class="sf-list">'+['weapon','armor'].map(k=>{const rank=eq[k];return button('craft-'+k,'<span>'+(k==='weapon'?(s.job==='mage'?'지팡이':'검'):'방어구')+' +'+rank+' 강화</span><em>'+(18+rank*12)+'금화 · 별가루 '+(2+Math.floor(rank/2))+'</em>');}).join('')+button('craft-potion','<span>회복 약병 제작</span><em>약초 2</em>')+'</div><h3>부적 하나 장착</h3><div class="sf-list">'+charms.map(([name,info],j)=>button('charm-'+j,'<span>'+name+'<small>'+info+'</small></span><em>'+(eq.charm===j?'장착 중':eq.owned.includes(j)?'장착':'45금화 · 별가루 5')+'</em>')).join('')+'</div>';
  }else if(type==='talents'){
   title=JOBS[s.job]+' 재능';
   body='<p>각 단계에서 재능을 하나 골라. 여행 메뉴에서 무료로 바꿀 수 있어.</p>'+
    talents[s.job].map((options,tier)=>{
     const level=unlockLevels[tier];
     return '<h3>Lv. '+level+(level>s.level?' · 잠김':'')+'</h3><div class="sf-list">'+options.map(([name,desc],i)=>{
      const equipped=app.hasTalent(tier,i);
      return '<button type="button" data-do="talent-'+tier+'-'+i+'" aria-pressed="'+equipped+'" '+(level>s.level?'disabled':'')+'><span>'+name+'<small>'+desc+'</small></span><em>'+(equipped?'선택 중':level>s.level?'잠김':'선택')+'</em></button>';
     }).join('')+'</div>';
    }).join('');
  }else if(type==='atlas'){
   title='여정 목록';let ch=chapters[atlasChapter];body='<div class="sf-atlas">'+chapters.map((d,k)=>button('atlas-'+k,d.name,'',k===atlasChapter?'current':'')).join('')+'</div><div class="sf-list">'+ch.stages.map((st,k)=>'<button type="button" data-do="trip-'+atlasChapter+'-'+k+'" '+(available(atlasChapter,k)?'':'disabled')+'><span>'+st.name+'</span><em>'+(s.cleared.includes(atlasChapter+':'+k)?'완료':atlasChapter===c&&k===i?'진행 중':available(atlasChapter,k)?'출발':'잠김')+'</em></button>').join('')+'</div>';
  }else if(type==='trip'){
   title='여정을 바꿀까?';body='<p>이 임무에서 조사 중인 제단과 수호령이 처음 상태로 돌아가. 성장 기록과 보유한 물건은 유지돼.</p><div class="sf-tools">'+button('confirm-trip','다른 임무로 출발','','sf-primary')+button('atlas','돌아가기')+'</div>';
  }else if(type==='clear'){
   title=app.stage.name;caption='별문 개방  /  임무 완료';body='<p>'+app.stage.finish+'</p><div class="sf-wallet">완료 보상 · 금화 '+(30+app.depth*3)+' · 별가루 4 · 약병 1</div><div class="sf-tools">'+button('next',c===5&&i===4?'마지막 편지 열기':'다음 임무로','','sf-primary')+button('journal','수첩 열기')+'</div>';
  }else if(type==='ending'){
   title='별불이 돌아온 밤';caption='별불의 봉인  /  에필로그';body='<p>'+chapters[5].stages[4].finish+'</p><p>폐허였던 야영지에 집집마다 등불이 켜진다. 마지막 편지는 먼 길을 걸은 당신에게 도착했다.</p>'+money()+'<div class="sf-tools">'+button('journal','수첩 돌아보기')+button('atlas','이전 지역 탐험')+button('challenge','별밤 원정 +1','','sf-primary')+'</div>';
  }else if(type==='exit'){
   title='야영을 마칠까?';body='<p>현재 위치와 장비를 저장하고 타이틀로 돌아가.</p><div class="sf-tools">'+button('confirm-exit','저장하고 돌아가기','','sf-primary')+button('close','계속하기')+'</div>';
  }
  modal.innerHTML='<section class="sf-window" role="dialog" aria-modal="true" aria-label="'+escapeText(title)+'"><header><div><small class="sf-caption">'+caption+'</small><h2>'+title+'</h2></div>'+button('close','×','','sf-close')+'</header>'+body+'<div class="sf-inline-status" role="status"></div></section>';
  if(type==='map')scene.mini($('.sf-map-large'),app,true);
 }
 function act(id){audio.unlock();
  if(id==='sound'){muted=!muted;audio.setMuted(muted);onMuteChange(muted);renderDialog('menu');return;}
  if(id==='close'){closeDialog();return;}
  if(id==='menu'||id==='map'||id==='guide'||id==='forge'||id==='talents'||id==='exit'){renderDialog(id);return;}
  if(id.startsWith('talent-')){
   const [,tier,choice]=id.split('-');
   if(app.setTalent(Number(tier),Number(choice))){
    renderDialog('talents');modal.querySelector('[data-do="'+id+'"]')?.focus({preventScroll:true});announce('재능을 익혔다.');
   }
   return;
  }
  if(id==='journal'){openJournal();return;}
  if(id==='atlas'){atlasChapter=app.s.chapter;renderDialog('atlas');return;}
  if(id.startsWith('atlas-')){atlasChapter=Number(id.slice(6));renderDialog('atlas');return;}
  if(id.startsWith('trip-')){const [,c,i]=id.split('-').map(Number);if(c===app.s.chapter&&i===app.s.stage){closeDialog();return;}if(!available(c,i))return;pendingRoute=[c,i];renderDialog('trip');return;}
  if(id==='confirm-trip'&&pendingRoute){app.replay(...pendingRoute);pendingRoute=null;closeDialog();intro();return;}
  if(id==='confirm-exit'){change();onExit(snapshot());return;}
  if(id==='route'){route();return;}
  if(id.startsWith('craft-')||id.startsWith('charm-')){const [a,b]=id.split('-');const success=a==='charm'?app.craft('charm',Number(b)):app.craft(b);if(success){renderDialog('forge');announce('공방 작업을 마쳤다.');}return;}
  if(id==='next'){const where=app.finish();if(where==='ending'){renderDialog('ending');return;}closeDialog();intro();return;}
  if(id==='challenge'){app.replay(0,0,true);closeDialog();intro();return;}
  if(paused())return;
  if(id==='attack')app.strike();else if(id==='skill')app.skill();else if(id==='dodge')app.dodge(stickX+(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),stickY+(keys.has('KeyS')?1:0)-(keys.has('KeyW')?1:0));else if(id==='interact')app.interact();else if(id==='heal')app.heal();
 }
 const listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal});
 listen(ui,'click',ev=>{const b=ev.target.closest('[data-do]');if(b&&!b.disabled)act(b.dataset.do);else if(ev.target===modal)closeDialog();});
 listen(canvas,'pointerdown',e=>{if(paused())return;audio.unlock();const point=scene.screenPoint(e.clientX,e.clientY);const enemy=app.foes.find(f=>Math.hypot(f.x-point.x,f.y-10-point.y)<20);if(enemy&&Math.hypot(enemy.x-app.p.x,enemy.y-app.p.y)<(app.s.job==='mage'?145:42)){app.strike();return;}if(Math.hypot(point.x-app.p.x,point.y-app.p.y)<29&&app.closestObject()){app.interact();return;}app.navigate(point.x,point.y);});
 for(const b of ui.querySelectorAll('[data-act]')){listen(b,'pointerdown',ev=>{ev.preventDefault();b.setPointerCapture?.(ev.pointerId);if(b.dataset.act==='attack')hold=true;act(b.dataset.act);});listen(b,'lostpointercapture',()=>{if(b.dataset.act==='attack')hold=false;});listen(b,'pointerup',()=>{if(b.dataset.act==='attack')hold=false;});}
 const stick=$('.sf-stick'),knob=$('.sf-knob');
 function moveStick(ev){if(ev.pointerId!==stickId)return;const r=stick.getBoundingClientRect(),x=ev.clientX-r.x-r.width/2,y=ev.clientY-r.y-r.height/2,l=Math.hypot(x,y),radius=r.width*.35;
  stickX=x/Math.max(l,radius);stickY=y/Math.max(l,radius);if(l<4)stickX=stickY=0;knob.style.transform='translate('+stickX*radius+'px,'+stickY*radius+'px)';}
 listen(stick,'pointerdown',ev=>{ev.preventDefault();if(stickId!==null)return;stickId=ev.pointerId;stick.setPointerCapture(ev.pointerId);audio.unlock();moveStick(ev);});
 listen(stick,'pointermove',moveStick);listen(stick,'lostpointercapture',ev=>{if(ev.pointerId!==stickId)return;stickId=null;stickX=stickY=0;knob.style.transform='';});
 const bindings={KeyZ:'attack',KeyJ:'journal',KeyX:'skill',Space:'dodge',ShiftLeft:'dodge',KeyE:'interact',KeyQ:'heal',KeyG:'route',KeyM:'map',Tab:'menu',Escape:'menu',KeyI:'forge'};
 listen(window,'keydown',e=>{
  if(hostPaused||journalPaused||e.altKey||e.ctrlKey||e.metaKey||e.target?.matches('input,textarea,[contenteditable]'))return;
  if(e.target?.closest('button')&&(e.code==='Enter'||e.code==='Space')){if(dialog)return;e.target.blur();}
  if(/^Arrow/.test(e.code)||['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){if(dialog)return;e.preventDefault();keys.add(e.code);audio.unlock();return;}
  if(!bindings[e.code])return;e.preventDefault();if(e.repeat)return;keys.add(e.code);
  if(dialog){if(['Escape','Tab','KeyM','KeyI'].includes(e.code))closeDialog();return;}act(bindings[e.code]);
 });
 listen(window,'keyup',e=>keys.delete(e.code));listen(window,'blur',resetInput);listen(document,'visibilitychange',updatePause);
 function hud(){const p=app.p,s=app.s;
  $('.sf-medal').textContent=p.job==='mage'?'✧':'⚔';$('.sf-vhead strong').textContent='Lv.'+s.level+' '+JOBS[p.job];
  $('.sf-vhead span').textContent=Math.ceil(p.hp)+' / '+app.maxHP;$('.sf-hp i').style.width=(100*p.hp/app.maxHP)+'%';$('.sf-xp i').style.width=Math.min(100,100*s.xp/levelCost(s.level))+'%';
  $('.sf-goal small').textContent=app.chapter.name+'  ·  '+(s.stage+1)+' / 5';$('.sf-goal b').textContent=app.objective;
  $('.sf-context').textContent=app.channel?'지금 조사 · E':app.actionLabel();
  const boss=app.nearby(190).find(e=>e.boss),bossbar=$('.sf-bossbar');bossbar.hidden=!boss;if(boss){bossbar.querySelector('b').textContent=boss.name;bossbar.querySelector('i').style.width=100*boss.hp/boss.maxHp+'%';}
  scene.mini($('.sf-map-btn canvas'),app);$('.sf-actions [data-act="skill"]').classList.toggle('cooling',p.skillCd>0);$('.sf-actions [data-act="dodge"]').classList.toggle('cooling',p.dashCd>0);
  if(performance.now()>toastEnd)toast.classList.remove('visible');
 }
 function frame(ts){if(!active)return;const raw=Math.max(0,(ts-(prev||ts))/1000),dt=Math.min(.059,raw);prev=ts;
  if(!paused()){
   if(ts>=freezeUntil)app.tick(dt,{x:stickX+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),y:stickY+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0),attack:keys.has('KeyZ')||hold},raw);else app.seconds+=raw;
   hudClock+=dt;scene.draw(app,dt);if(hudClock>.13){hudClock=0;hud();audio.scene(app.s.chapter,app.nearby(130).length>0,app.s.ending);}
  }raf=requestAnimationFrame(frame);
 }
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{scene.size();scene.draw(app,0);}):null;observer?.observe(canvas);
 listen(window,'resize',()=>{scene.size();scene.draw(app,0);});scene.size();scene.draw(app,0);hud();intro();raf=requestAnimationFrame(frame);
 // The title screen starts the session from a user gesture on mobile Safari.
 audio.unlock();
 return {getState:snapshot,setPaused(v){hostPaused=!!v;updatePause();},setMuted(v){muted=!!v;audio.setMuted(muted);},destroy(){if(!active)return;active=false;ctrl.abort();observer?.disconnect();cancelAnimationFrame(raf);journal.destroy();audio.destroy();ui.remove();}};
}
