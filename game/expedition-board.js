const icons = {
 '#':'', '.':'', A:'≡', B:'≡', I:'❄', H:'▧', F:'♨', P:'◇', Q:'◈'
};
const names = {
 '#':'벽', '.':'길', A:'금빛 길', B:'청록 길', I:'얼음',
 H:'잿빛 격자', F:'화로', P:'별문 하나', Q:'별문 둘'
};
const directions = ['↑','→','↓','←'];
export const directionKey = { ArrowUp:0, ArrowRight:1, ArrowDown:2, ArrowLeft:3, KeyW:0, KeyD:1, KeyS:2, KeyA:3, Space:4 };
const actionLabels = ['피리 불기','닻 내리기',null,'쐐기 준비',null,null];
export function expeditionBoard(board,run,label,done){
 const {state,moves,history}=run;
 const tiles=board.map.map((tile,index)=>{
   let icon=icons[tile], name=names[tile], kind=tile==='.'?'path':tile==='#'?'wall':tile.toLowerCase();
   const key=board.bits[index] && !(state.mask & board.bits[index]);
   if(key){icon='✦';name=label;kind+=' pickup';}
   if(index===board.exit){icon='◎';name='출구';kind+=' exit';}
   if(index===board.socket){icon='⊙';name='광차 홈';kind+=' socket';}
   if(index===state.ore){icon='■';name='광차';kind+=' ore';}
   if(index===state.p){icon='◆';name='모험가';kind+=' player';}
   return '<span title="'+name+'" class="'+kind+'">'+icon+'</span>';
 }).join('');
 const taken=board.keys.filter(p=>state.mask & board.bits[p]).length;
 const modes=[state.mode?'높은 음':'낮은 음',state.mode?'밀물':'썰물','',state.mode?'쐐기 준비됨':'쐐기 대기','열기 '+state.mode+' / 2',''];
 const alt=actionLabels[board.c];
 return '<div class="exp-stats"><strong>'+label+' '+taken+' / '+board.keys.length+'</strong><span>'+modes[board.c]+'</span><span>'+moves+'수</span></div>'+
 '<div class="exp-board" style="--cols:'+board.w+'" role="img" aria-label="'+label+' '+taken+'개를 찾은 지도. 화살표 키나 아래 방향 버튼으로 이동할 수 있다.">'+tiles+'</div>'+
 '<div class="exp-toolbar"><div class="exp-arrows">'+directions.map((arrow,i)=>'<button type="button" data-act="step-'+i+'" aria-label="'+['위','오른쪽','아래','왼쪽'][i]+'" '+(done?'disabled':'')+'>'+arrow+'</button>').join('')+'</div>'+
 (alt?'<button type="button" data-act="step-4" '+(done?'disabled':'')+'>'+alt+'</button>':'')+
 '<button type="button" data-act="room-undo" '+(history.length?'':'disabled')+'>되돌리기</button><button type="button" data-act="room-reset" '+(moves?'':'disabled')+'>재시작</button></div>';
}
