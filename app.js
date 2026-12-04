import { openSession, saveProgress, closeSession, cloudEnabled } from './save.js';
import { chapters } from './game/chapters.js';

const $ = s => document.querySelector(s);
const icons = {
 book:'M3 4h7l2 2 2-2h7v14h-7l-2 2-2-2H3z M12 6v14',
 sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3z M16 9l5 6m0-6-5 6',
 map:'M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2z M8 3v15 M16 6v15',
 user:'M8 3h8v7H8z M5 14l3-2h8l3 2v6H5z',
 key:'M4 6l3-3h5l3 3v5l-3 3H8l-5 6H1v-4l5-5z M10 7h1',
 sword:'M4 20l5-5 M5 11l8 8 M9 13l9-10h4l-1 5-10 8',
 gamepad:'M6 6h12l3 3 1 9-3 1-4-4H9l-4 4-3-1 1-9z M6 10v4m-2-2h4 M16 10h1m1 3h1',
 install:'M12 2v12m-5-5 5 5 5-5 M4 14v6h16v-6'
};
function paintIcons(){
 for(const el of document.querySelectorAll('i[data-i]')){
   const path=icons[el.dataset.i];
   el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"><path d="'+path+'"></path></svg>';
 }
}
const glints=$('.glints');
for (let i=0;i<17;i++){
 const dot=document.createElement('b');
 dot.style.left=(3+((i*37)%92))+'%'; dot.style.top=(13+(i*19)%78)+'%';
 dot.style.animationDelay=(-i*.67)+'s'; glints.append(dot);
}
let registering=false, muted=localStorage.getItem('starfall:mute')==='1', session=null, game=null, exiting=false, saveTimer=0, badgeTimer=0, installedPrompt=null;
let playElapsed=0, enteredAt=null;
function countPlayTime(active){
 const now=performance.now();
 if(enteredAt!==null)playElapsed+=now-enteredAt;
 enteredAt=active?now:null;
}
function showMode(register){
 registering=register;
 $('#tabLogin').setAttribute('aria-pressed',String(!register));
 $('#tabRegister').setAttribute('aria-pressed',String(register));
 $('#pin').autocomplete=register?'new-password':'current-password';
 $('#submit span').textContent=register?'계정 만들고 시작':'모험 이어가기';
 $('#formMessage').textContent=register?'한글 2~12글자의 이름과 PIN을 정해 줘.':'';
}
function updateSound(){
 const b=$('#sound');b.setAttribute('aria-pressed',String(!muted));
 b.setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');
 b.querySelector('i').dataset.i=muted?'mute':'sound';b.querySelector('span').textContent=muted?'소리 꺼짐':'소리 켜짐';paintIcons();
}
updateSound();
$('#sound').onclick=()=>{muted=!muted;localStorage.setItem('starfall:mute',muted?'1':'0');updateSound();game?.setMuted(muted);};
$('#saveMode').textContent=cloudEnabled?'구름 저장 · 30초마다 자동 저장':'이 기기에 30초마다 자동 저장';
$('#tabLogin').onclick=()=>showMode(false);
$('#tabRegister').onclick=()=>showMode(true);
function dialog(body){$('#bookBody').innerHTML=body;$('#book').showModal();}
$('#dismiss').onclick=()=>$('#book').close();
$('#book').onclick=e=>{if(e.target===$('#book')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}};
$('#help').onclick=()=>dialog('<h2>모험 안내</h2><p>첫 방문이라면 새 계정을 만들고 직업을 골라 줘. 안개숲의 꺼진 종을 찾으면 첫 여정이 시작돼.</p><dl class="guide-table"><dt>이동</dt><dd>방향키 · WASD · 터치 조이스틱</dd><dt>전투</dt><dd>공격을 이어가고, 적의 예고 동작에 맞춰 회피하거나 기술을 써.</dd><dt>탐색</dt><dd>빛나는 표식과 야영지에 다가가 조사해.</dd><dt>기록</dt><dd>30초마다 저장해. 게임 메뉴에서 저장하고 나갈 수도 있어.</dd></dl>');
const colors=['#9cc486','#72bdd0','#ba99dd','#a9dbe7','#ec9c71','#eed093'];
function showGuardian(index){
 const chapter=chapters[index], preview=$('.guardian-view'), image=preview.querySelector('img');
 image.src='./assets/guardian-'+index+'.webp';image.alt=chapter.boss;
 preview.querySelector('strong').textContent=chapter.boss;
 preview.querySelector('small').textContent=chapter.subtitle;
 preview.style.setProperty('--glow',colors[index]);
 document.querySelectorAll('[data-place]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
}
$('#atlas').onclick=()=>{
 dialog('<h2>왕국 지도</h2><p>여섯 봉인의 길. 지역을 누르면 그곳의 수호자가 나타나.</p><div class="atlas-spread"><ol class="places">'+chapters.map((c,i)=>'<li><button data-place="'+i+'"><i class="region-dot" style="--color:'+colors[i]+'"></i>'+c.name+'</button></li>').join('')+'</ol><figure class="guardian-view"><img alt=""><figcaption><small></small><strong></strong></figcaption></figure></div>');
 for(const button of document.querySelectorAll('[data-place]'))button.onclick=()=>showGuardian(Number(button.dataset.place));
 showGuardian(0);
};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installedPrompt=e;});
$('#install').onclick=async()=>{
 if(installedPrompt){await installedPrompt.prompt();await installedPrompt.userChoice;installedPrompt=null;return;}
 dialog('<h2>홈 화면에 설치</h2><p>아이폰은 Safari에서 공유 버튼을 누르고 <strong>홈 화면에 추가</strong>를 선택해. ‘웹 앱으로 열기’가 보이면 켜 줘.</p><p>안드로이드와 PC는 브라우저 메뉴에서 앱 설치를 선택하면 돼.</p>');
};
function badge(msg,delay=2600){clearTimeout(badgeTimer);$('#saveBadge').textContent=msg;if(delay)badgeTimer=setTimeout(()=>$('#saveBadge').textContent='',delay);}
async function save(silent=false){
 if(!game||!session)return;
 const state=game.getState();
 const elapsed=playElapsed+(enteredAt===null?0:performance.now()-enteredAt);
 state.playSeconds=Math.floor(elapsed/1000);
 await saveProgress(state,session.job,state.playSeconds);
 if(!silent)badge('모험 기록 저장됨');
}
function saveFailed(e){badge(e.message||'저장 실패 · 연결을 확인해 줘.',8500);}
async function exitGame(){
 if(exiting||!game)return;
 exiting=true;game.setPaused(true);countPlayTime(false);
 try{await save(true);}
 catch(e){
  saveFailed(e);
  if(!['SESSION','CONFLICT'].includes(e.code)){game.setPaused(document.hidden);countPlayTime(!document.hidden);exiting=false;return;}
 }
 clearInterval(saveTimer);game.destroy();game=null;await closeSession();
 session=null;$('#play').hidden=true;$('#landing').hidden=false;exiting=false;
 showMode(false);$('#pin').value='';$('#pin').focus();
}
async function enter(job){
 const {startGame}=await import('./game/main.js');
 session.job=job;$('#jobs').close();$('#landing').hidden=true;$('#play').hidden=false;
 try{
  game=startGame({canvas:$('#world'),container:$('#gameOverlay'),state:session.state,job,onChange:()=>{},onNotice:msg=>badge(msg),onExit:exitGame,
   onMuteChange:value=>{muted=value;localStorage.setItem('starfall:mute',value?'1':'0');updateSound();}});
  playElapsed=Math.max(0,Number(session.playSeconds)||0,Number(session.state?.playSeconds)||0)*1000;
  enteredAt=document.hidden?null:performance.now();
  game.setMuted(muted);saveTimer=setInterval(()=>{if(!document.hidden&&!exiting)save().catch(saveFailed);},30000);
  save(true).catch(saveFailed);
 }catch(e){$('#play').hidden=true;$('#landing').hidden=false;throw e;}
}
$('#auth').addEventListener('submit',async e=>{
 e.preventDefault();
 const buttons=[...document.querySelectorAll('#loginPanel button')];buttons.forEach(b=>b.disabled=true);
 $('#formMessage').textContent='모험 기록을 확인하는 중…';
 try{
  session=await openSession($('#playerId').value,$('#pin').value,registering);
  $('#pin').value='';$('#formMessage').textContent='';
  if(session.job)await enter(session.job);else $('#jobs').showModal();
 }catch(err){$('#formMessage').textContent=err.message||'로그인할 수 없어.';}
 finally{buttons.forEach(b=>b.disabled=false);}
});
for(const b of document.querySelectorAll('[data-job]'))b.onclick=async()=>{
 const buttons=[...document.querySelectorAll('#jobs button')];buttons.forEach(x=>x.disabled=true);
 try{await enter(b.dataset.job);}catch(e){$('#jobs').close();$('#formMessage').textContent='게임을 불러오지 못했어. 새로 고침 후 다시 접속해 줘.';console.error(e);}
 finally{buttons.forEach(x=>x.disabled=false);}
};
async function cancelJobs(){if($('#jobs').open)$('#jobs').close();await closeSession();session=null;showMode(false);}
$('#back').onclick=cancelJobs;
$('#jobs').addEventListener('cancel',e=>{e.preventDefault();cancelJobs();});
document.addEventListener('visibilitychange',()=>{if(game&&!exiting){
 countPlayTime(!document.hidden);game.setPaused(document.hidden);
 if(document.hidden)save(true).catch(saveFailed);
}});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
