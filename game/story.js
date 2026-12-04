import { chapters } from './chapters.js';
import { chamberNames, chamberInstructions, chamberTier, drawPuzzle, isPuzzleDone, puzzleMove, replayPuzzle } from './story-puzzles.js';
import { expeditions, loadExpedition, getRoom, newRun, stepRun, finishedRoom, onward, resolveEnding, solveRoom } from './expeditions.js';
import { expeditionBoard, directionKey } from './expedition-board.js';

const regionalFolks = ['숲지기 연우', '선장 미루', '광부 단비', '길잡이 온새', '불씨지기 보리', '종지기 해솔'];
const seals = ['이끼 종방울', '고래의 닻패', '교대종 열쇠', '유리 우편깃', '작은 별틀', '귀향의 인장'];
const dispatch = [
  ['아침마다 물통에 빠진 반딧불이 한 마리씩 늘었어. 작은 친구들이 맘 놓고 날 수 있게 숲길을 좀 돌아봐 줘.', '종이 다시 울리자 사슴들이 마을 우물까지 내려왔어. 내일은 우체부한테 풀 한 줌 얹어 줄래. 네 몫이야.'],
  ['배가 나가야 낚시꾼도 살지. 그런데 부표에 자꾸 이빨 자국이 나. 물러나는 법을 모르는 녀석들한테 물때를 좀 가르쳐 줘.', '고래가 먼바다로 돌아간 날 처음으로 부표가 세 개 다 떠 있었어. 등대 옆 벽에 네 자리를 남겨 뒀다.'],
  ['광산에선 손을 내미는 게 규칙이야. 막장에서 나는 소리를 따라가며 폐갱에서 쓸 만한 걸 건져 줘.', '퇴근종은 저녁에만 울리기로 했어. 아침에는 지각한 사람이 커피 끓이면 돼. 그게 우리 새 규칙이다.'],
  ['여긴 돌아나가는 법을 모르면 굴 속에서 겨울을 난다. 별을 보기 전에 길을 먼저 기억해 둬.', '잠이 든 왕이 코를 골 때마다 동백나무에 눈이 떨어져. 우리는 이제 그걸 겨울 시보로 쓴다.'],
  ['아빠 작업복에 작은 구멍이 너무 많아. 화로 가까이에서 기운이 새는지 알아봐 줘. 뜨거우면 바로 물러서!', '아빠 앞치마를 기웠어. 주머니엔 떨어진 별 대신 사탕이 들었는데, 그게 훨씬 마음에 들어.'],
  ['할머니가 그러셨어. 밤길에서는 별을 세지 말고, 그사이에 숨은 길을 세라고. 우리 함께 마지막 지도를 그리자.', '종을 울리면 이름 모를 별 하나가 반짝여. 편지가 도착했다는 표시래. 답장을 쓰고 나면 우리도 다시 놀러 가자.']
];
const questLines = [
  [['안개 속 순찰','kill',12],['약초꾼의 빈 바구니','gather',4],['우편길 발자국','visit',3]],
  [['부표를 지켜라','kill',16],['파도 위의 보물','chest',2],['선장의 파도타기','dodge',8]],
  [['막장의 쥐 떼','kill',18],['깨끗한 광석','gather',6],['새 철도 노선','visit',4]],
  [['산등성이의 그림자','kill',18],['눈길 답사','visit',4],['서리 돌파','skill',10]],
  [['살아 있는 불똥','kill',20],['식은 재 속에서','chest',3],['풀무 옆 발놀림','dodge',10]],
  [['오래된 감시병','kill',22],['마지막 공명','skill',14],['성채의 기록','visit',5]]
];
const conditions = {kill:'지역의 적 처치',gather:'채집·목표물 조사',chest:'보물상자 열기',dodge:'회피 사용',skill:'직업 기술 사용',visit:'서로 다른 구역 방문',parry:'받아치기',boss:'지역 수호자 격파'};
const validKinds = new Set(Object.keys(conditions));
const blankLedger = ()=>({counts:{},rooms:[],claimed:[],stars:[],progress:{}});
const safeInt = n=>Number.isSafeInteger(n)&&n>=0;
const maxChapter = chapters.length-1;
function ledger(src) {
  const out=blankLedger(); if(!src||typeof src!=='object')return out;
  Object.keys(conditions).forEach(k=>{if(safeInt(src.counts?.[k]))out.counts[k]=Math.min(src.counts[k],99999);});
  if(Array.isArray(src.rooms))out.rooms=[...new Set(src.rooms.filter(x=>typeof x==='string'&&x.length<=80))].slice(0,250);
  for(const key of ['claimed','stars'])if(Array.isArray(src[key]))out[key]=[...new Set(src[key].filter(i=>safeInt(i)&&i<3))];
  for(let i=0;i<3;i++)if(Array.isArray(src.progress?.[i]))out.progress[i]=src.progress[i].filter(m=>safeInt(m)&&m<9).slice(0,250);
  return out;
}
const validChapter=i=>safeInt(i)&&i<=maxChapter;
function sigil(chapter){
  const paths=[
    'M8 5 14 11 12 14 16 17 20 14 18 11 24 5 M12 14 8 15 6 12 M20 14 24 15 26 12 M12 18 16 25 20 18',
    'M3 18 Q9 11 15 18 T29 16 M3 24 Q9 18 15 23 T29 21 M15 6 V15 M11 10 H19',
    'M7 22 14 6 23 8 26 21 16 27 Z M7 22 17 18 23 8 M14 6 17 18 16 27',
    'M16 3 V29 M5 9 27 23 M5 23 27 9 M12 6 16 10 20 6 M12 26 16 22 20 26',
    'M10 25 Q4 18 13 10 Q12 16 16 16 Q21 11 18 4 Q31 16 22 25 Z M13 25 Q11 21 16 18 Q21 23 17 25',
    'M16 3 20 12 29 16 20 20 16 29 12 20 3 16 12 12 Z M16 11 19 16 16 21 13 16 Z'
  ];
  return '<svg class="ch-sigil" viewBox="0 0 32 32" aria-hidden="true"><path d="'+paths[chapter]+'"/></svg>';
}
function rewardFor(c,q) { return {gold:19+9*c+8*q,xp:30+12*c+10*q}; }
function puzzleReward(c,tier){return {gold:25+12*c+12*tier,xp:35+10*c+15*tier,...(tier===2?{item:seals[c]}:{})};}
function rewardText(r){return '금화 '+r.gold+' · 경험치 '+r.xp+(r.item?' · '+r.item:'');}
const btn=(text,act,cls='',extra='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+extra+'>'+text+'</button>';
function stylesheet(){
  if(document.querySelector('link[data-starfall-journal]'))return;
  const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=new URL('./story.css',import.meta.url).href;
  sheet.dataset.starfallJournal='';document.head.append(sheet);
}
export function createChronicle({container,data,onReward=()=>{},onChange=()=>{},onPause=()=>{},onNotice=()=>{}}) {
  stylesheet();
  const regions=chapters.map((_,i)=>ledger(data?.regions?.[i]));
  const routes=chapters.map((_,i)=>loadExpedition(i,data?.expeditions?.[i]));
  const panel=document.createElement('dialog');
  panel.className='ch-journal';panel.setAttribute('aria-label','별지기 수첩');container.append(panel);
  let chapter=0, tab='letters', highest=0, tier=0, message='', opened=false, paneKey='';
  let fieldStage=null, completedGate=null;
  for(let i=0;i<regions.length;i++)if(regions[i].rooms.length||Object.keys(regions[i].counts).length)highest=i;

  const count=(area,kind)=>kind==='visit'?area.rooms.length:area.counts[kind]||0;
  function event(kind,detail={}) {
    if(!validKinds.has(kind)||!validChapter(detail.chapter))return;
    const c=detail.chapter, area=regions[c];highest=Math.max(highest,c);
    if(kind==='visit'){
      const stage=Number.isInteger(detail.stage)?detail.stage:0;
      const id=(stage+'/'+String(detail.room??'start')).slice(0,80);
      if(area.rooms.includes(id)||area.rooms.length>=250)return;
      area.rooms.push(id);
    } else {
      area.counts[kind]=Math.min(99999,(area.counts[kind]||0)+1);
    }
    questLines[c].forEach(([name,type,target],i)=>{
      if(type===kind&&!area.claimed.includes(i)&&count(area,kind)===target)onNotice('지역 의뢰 달성 · '+name);
    });
    if(opened)render();
    onChange();
  }
  function snapshot(){
    return {regions:regions.map(r=>({counts:{...r.counts},rooms:[...r.rooms],claimed:[...r.claimed],stars:[...r.stars],progress:Object.fromEntries(Object.entries(r.progress).map(([k,v])=>[k,[...v]]))})),expeditions:structuredClone(routes)};
  }
  function setTab(key){tab=key;message='';render();}
  function firstUnsolved(){const idx=[0,1,2].find(i=>!regions[chapter].stars.includes(i));return idx??0;}
  function open(c=0,initial='letters') {
    chapter=validChapter(c)?c:0;highest=Math.max(highest,chapter);tier=firstUnsolved();message='';
    tab=['puzzle','letters','quests','expedition','trial'].includes(initial)?initial:'letters';
    if(!opened){
      opened=true;paneKey='';onPause(true);
      if(typeof panel.showModal==='function')panel.showModal();else panel.setAttribute('open','');
    }
    render();panel.querySelector('[data-act="close"]')?.focus({preventScroll:true});
  }
  function finishClose(){
    if(!opened)return;
    opened=false;completedGate=null;fieldStage=null;onPause(false);
  }
  function close(){
    if(!opened)return;
    if(typeof panel.close==='function')panel.close();else panel.removeAttribute('open');
    finishClose();
  }
  function questList(){
    const area=regions[chapter];return '<div class="ch-quests">'+questLines[chapter].map(([name,kind,target],i)=>{
      const n=Math.min(count(area,kind),target), done=area.claimed.includes(i), reward=rewardFor(chapter,i);
      return '<article><div class="ch-quest-head"><strong>'+name+'</strong><small>'+n+' / '+target+'</small></div><p>'+conditions[kind]+'</p><progress max="'+target+'" value="'+n+'"></progress><div class="ch-quest-foot"><small>'+rewardText(reward)+'</small>'+btn(done?'수령 완료':n===target?'보상 받기':'진행 중','claim-'+i,'',done||n<target?'disabled':'')+'</div></article>';
    }).join('')+'</div>';
  }
  function letters(){
    const region=regions[chapter];const quote=dispatch[chapter][region.counts.boss?1:0];
    return '<section class="ch-letter">'+sigil(chapter)+'<small>'+chapters[chapter].name+'에서 온 편지</small><h3>'+chapters[chapter].subtitle+'</h3><p>'+quote+'</p><footer>― '+regionalFolks[chapter]+'</footer></section><p class="ch-summary">완수한 의뢰 '+region.claimed.length+' / 3 · 복원한 별자리 '+region.stars.length+' / 3</p>';
  }
  function puzzle(){
    const area=regions[chapter], hist=area.progress[tier]||[], s=replayPuzzle(chapter,tier,hist);
    const done=area.stars.includes(tier), locked=tier>0&&!area.stars.includes(tier-1);
    const picker=[0,1,2].map(i=>btn((area.stars.includes(i)?'✦ ':'')+chamberTier[i],'tier-'+i,i===tier?'selected':'','aria-pressed="'+(i===tier)+'"')).join('');
    const tools=btn('한 수 되돌림','undo','',hist.length?'':'disabled')+btn('처음부터','reset','',hist.length?'':'disabled');
    const how=chamberInstructions[chapter];
    const content=locked?'<div class="ch-complete"><b>✧</b><h4>아직 닫힌 별자리</h4><p>앞 단계의 별자리를 완성하면 열린다.</p></div>':done?'<div class="ch-complete"><b>✦</b><h4>'+chamberTier[tier]+' 복원 완료</h4><p>'+rewardText(puzzleReward(chapter,tier))+'</p>'+ (tier<2?btn('다음 별자리','tier-'+(tier+1)):btn('편지 읽기','tab-letters'))+'</div>':'<div class="ch-board-wrap">'+drawPuzzle(chapter,tier,s)+'</div><div class="ch-move-foot"><small>'+hist.length+'수</small><div>'+tools+'</div></div>';
    return '<section class="ch-puzzle"><div class="ch-puzzle-copy"><small>별자리 방</small><h3>'+chamberNames[chapter]+'</h3><p>'+how+'</p><div class="ch-tiers">'+picker+'</div></div><div class="ch-puzzle-play">'+content+'</div></section>';
  }
  function roomNow(){
    const e=routes[chapter], field=tab==='trial';
    const board=getRoom(chapter,field?fieldStage:e.room,field);
    const run=field?(e.fieldRuns[fieldStage]??=newRun(board)):(e.run??=newRun(board));
    return {e,field,board,run};
  }
  function expedition(){
    const lore=expeditions[chapter],e=routes[chapter],field=tab==='trial';
    const heading=field?chapters[chapter].stages[fieldStage].targets[2]:lore.name;
    if(!field&&e.ending!==null)return '<h3>'+heading+'</h3><p>'+lore.endings[e.ending]+'</p><div class="exp-stats"><strong>획득한 유물 · '+lore.relic[e.ending]+'</strong></div>';
    if(!field&&e.talent===null)return '<h3>'+heading+'</h3><p>'+lore.premise+'</p><p>'+lore.rule+'</p><p>'+lore.guide+'의 준비물을 하나 골라.</p><div class="exp-fork">'+btn(lore.talent[0]+' · 탈출 경로 힌트','talent-0')+btn(lore.talent[1]+' · 보상 금화 추가','talent-1')+'</div>';
    const {board,run}=roomNow();
    const done=finishedRoom(board,run.state);
    const info=field?lore.rule:lore.rooms[e.room][1]+' '+lore.rule;
    let next='';
    if(done){
      if(field)next=btn('현장으로 돌아가기','trial-done','exp-go');
      else if(e.room===8)next=lore.decisions.map((s,i)=>btn(s,'resolve-'+i,'exp-go')).join('');
      else {
        const fork=e.room===0?lore.forks[0]:e.room===3?lore.forks[1]:e.room===6?['숨은 방까지 둘러보기','마지막 방으로 바로 가기']:null;
        next=onward(e.room).map((room,i)=>btn(fork?.[i]||lore.rooms[room][0]+'으로','branch-'+room,'exp-go')).join('');
      }
    }
    return '<section class="exp-panel"><div class="exp-copy"><small>'+heading+'</small><h3>'+(field?'현장 봉인':lore.rooms[e.room][0])+'</h3><p>'+info+'</p>'+(!field?'<p>지나온 방 '+e.route.length+'</p>':'')+
      (!field&&e.talent===0&&!done?btn('다음 한 수 확인','route-hint'):'')+'<div class="exp-fork">'+next+'</div></div><div>'+expeditionBoard(board,run,lore.signal,done)+'</div></section>';
  }
  function render(){
    if(!opened)return;
    const key=chapter+'/'+tab+'/'+tier;
    const scrollTop=paneKey===key?panel.querySelector('.ch-scroll')?.scrollTop||0:0;
    paneKey=key;
    const active=panel.contains(document.activeElement)?document.activeElement:null;
    const selected=active?.dataset.act?['act',active.dataset.act]:active?.dataset.move?['move',active.dataset.move]:null;
    const options=chapters.slice(0,highest+1).map((r,i)=>'<option value="'+i+'" '+(i===chapter?'selected':'')+'>'+r.name+'</option>').join('');
    const gate=completedGate?'disabled':'';
    const tabs=tab==='trial'?'':[['letters','편지'],['quests','의뢰'],['puzzle','별자리 방'],['expedition','봉인 원정']].map(([k,n])=>btn(n,'tab-'+k,tab===k?'selected':'','aria-pressed="'+(tab===k)+'" '+gate)).join('');
    const view=tab==='puzzle'?puzzle():tab==='quests'?questList():tab==='trial'||tab==='expedition'?expedition():letters();
    panel.innerHTML='<div class="ch-shell"><header><div><small>별지기의 기록</small><h2>여행 수첩</h2></div><select aria-label="기록을 볼 지역" '+gate+'>'+options+'</select>'+btn('✕','close','ch-close','aria-label="수첩 닫기"')+'</header><nav aria-label="수첩 항목">'+tabs+'</nav><div class="ch-scroll">'+view+'</div><div class="ch-status" role="status">'+message+'</div></div>';
    const focused=selected&&panel.querySelector('[data-'+selected[0]+'="'+selected[1]+'"]:not(:disabled)');
    if(focused)focused.focus({preventScroll:true});
    else if(tab==='trial'||tab==='expedition'){
      const next=panel.querySelector('.exp-go, .exp-arrows button:not(:disabled), [data-act^="talent-"]');
      next?.focus({preventScroll:true});
    }
    panel.querySelector('.ch-scroll').scrollTop=scrollTop;
  }
  function advanceRoute(action){
    if(tab!=='expedition'&&tab!=='trial')return;
    const e=routes[chapter];
    if(action==='talent-0'||action==='talent-1'){
      if(tab!=='expedition'||e.talent!==null)return;
      e.talent=Number(action.at(-1));onChange();render();return;
    }
    if(tab==='expedition'&&(e.ending!==null||e.talent===null))return;
    const {field,board,run}=roomNow();
    const done=finishedRoom(board,run.state);
    message='';
    if(action.startsWith('step-')){
      if(!stepRun(board,run,Number(action.slice(5))))return;
      if(finishedRoom(board,run.state))message='출구가 열렸다. 다음 길을 선택해.';
    }else if(action==='room-undo'){
      if(!run.history.length)return;
      run.state=run.history.pop();run.moves--;
    }else if(action==='room-reset'){
      Object.assign(run,newRun(board));
    }else if(action==='route-hint'){
      const hint=solveRoom(board,run.state)?.[0];
      message=hint===undefined?'되돌리거나 방을 처음부터 시도해.':'다음에는 '+['위로','오른쪽으로','아래로','왼쪽으로','도구 사용'][hint];render();return;
    }else if(action==='trial-done'&&field&&done){
      if(!e.trials.includes(fieldStage))e.trials.push(fieldStage);
      delete e.fieldRuns[fieldStage];onChange();const callback=completedGate;close();callback?.();return;
    }else if(action.startsWith('branch-')&&!field&&done){
      const next=Number(action.slice(7));if(!onward(e.room).includes(next))return;
      e.route.push(e.room);e.room=next;e.run=null;
    }else if(action.startsWith('resolve-')&&!field&&done){
      const end=Number(action.slice(8));e.rest=true;
      const reward=resolveEnding(chapter,e,end);if(!reward)return;
      onReward(reward);onChange();
      const callback=completedGate;
      if(callback){close();callback();onNotice('원정 완료 · '+reward.item);}
      else render();
      return;
    }else return;
    onChange();render();
  }
  function move(n) {
    const area=regions[chapter];if(area.stars.includes(tier)||tier>0&&!area.stars.includes(tier-1))return;
    const history=area.progress[tier]||[], s=replayPuzzle(chapter,tier,history), next=puzzleMove(chapter,tier,s,n);
    if(JSON.stringify(s)===JSON.stringify(next)){message=chapter===5?'그 별까지 이어지는 새 선이 없다.':'그 방향으로는 달라지는 게 없다.';render();return;}
    if(history.length>=250){message='수첩 한 장이 가득 찼다. 되돌리거나 처음부터 풀 수 있다.';render();return;}
    history.push(n);area.progress[tier]=history;message='';
    if(isPuzzleDone(chapter,tier,next)){area.stars.push(tier);delete area.progress[tier];onReward(puzzleReward(chapter,tier));message='별자리를 복원하고 보상을 받았다.';}
    onChange();render();
  }
  panel.addEventListener('change',e=>{if(e.target.tagName==='SELECT'){const n=Number(e.target.value);if(!validChapter(n)||n>highest)return;chapter=n;tier=firstUnsolved();message='';render();panel.querySelector('select').focus({preventScroll:true});}});
  panel.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.move!==undefined){move(Number(b.dataset.move));return;}
    const action=b.dataset.act||'';
    if(action==='close'){close();return;}
    if(tab==='trial'||tab==='expedition'){if(!action.startsWith('tab-')){advanceRoute(action);return;}}
    if(action.startsWith('tab-')){setTab(action.slice(4));return;}
    if(action.startsWith('tier-')){tier=Number(action.slice(5));message='';render();return;}
    const area=regions[chapter];
    if(action.startsWith('claim-')){
      const i=Number(action.slice(6)), q=questLines[chapter][i];
      if(!q||area.claimed.includes(i)||count(area,q[1])<q[2])return;
      area.claimed.push(i);const reward=rewardFor(chapter,i);onReward(reward);message=rewardText(reward)+' 획득';onChange();render();return;
    }
    if(action==='undo'||action==='reset'){const hist=area.progress[tier];if(!hist?.length)return;action==='undo'?hist.pop():delete area.progress[tier];message='';onChange();render();}
  });
  panel.addEventListener('keydown',e=>{
    e.stopPropagation();
    const dir=directionKey[e.code];
    if(dir===undefined||!['trial','expedition'].includes(tab)||e.target.tagName==='SELECT'||e.code==='Space'&&e.target.tagName==='BUTTON')return;
    e.preventDefault();advanceRoute('step-'+dir);
  });
  panel.addEventListener('keyup',e=>e.stopPropagation());
  panel.addEventListener('close',()=>{if(!panel.open)finishClose();});
  return {open,close,event,snapshot,
    hasTrial(c,s){return routes[c].trials.includes(s);},
    hasExpedition(c){return routes[c].ending!==null;},
    openTrial(c,s,callback){fieldStage=s;completedGate=callback;open(c,'trial');},
    openExpedition(c,callback){completedGate=callback;open(c,'expedition');},
    get isOpen(){return opened;},destroy(){if(opened)close();panel.remove();}};
}
