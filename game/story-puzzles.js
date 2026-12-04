// Every chamber has three fixed layouts. Layouts never depend on wall time.
// Solvers used for map generation also make the hint at a crossroads actionable.
export const chamberNames = ['숲지기의 반딧불판', '달물 수로', '광부의 열차표', '미끄럼 우편로', '대장장이의 물항아리', '별지기의 성도'];
export const chamberInstructions = [
  '반딧불을 누르면 그 칸과 상하좌우의 불이 뒤집힌다. 아홉 칸을 모두 밝혀라.',
  '수로 조각을 눌러 시계 방향으로 돌려라. 왼쪽 위로 들어온 물을 오른쪽 아래 출구까지 이어라.',
  '각 줄 옆의 화살표로 표를 한 칸씩 민다. 위에서부터 가로로 1~9번 표를 차례로 놓아라.',
  '우편새는 얼음 위에서 벽에 닿을 때까지 미끄러진다. 별 우편함에 정확히 멈춰라.',
  '두 항아리를 채우고 비우거나 서로 옮겨라. 어느 한쪽에 의뢰인이 부탁한 만큼의 물을 남겨라.',
  '지금 빛나는 별에서 이웃 별을 눌러 선을 그어라. 같은 선을 두 번 쓰지 않고 별자리를 완성하라.'
];
export const chamberTier = ['조각', '기억', '서약'];
const pathSets = [[0,1,4,3,6,7,8], [0,3,4,1,2,5,8], [0,3,6,7,4,1,2,5,8]];
const starPos = [[15,68],[34,22],[54,62],[72,22],[89,71],[50,91]];
const starWalks = [[0,1,2,0,5,2,3,4], [0,1,2,0,5,2,3,4,2], [1,0,2,1,3,2,5,0,4,2]];
const pourSets = [[5,3,4],[7,5,6],[9,7,8]];
const directions = [[0,-1],[1,0],[0,1],[-1,0]];
const guidePaths = new Map();
const stars = '✦';

function cross(mask, i) {
  const x=i%3, y=Math.floor(i/3);
  mask ^= 1<<i;
  for(const [dx,dy] of directions) {
    if(x+dx>=0 && x+dx<3 && y+dy>=0 && y+dy<3) mask ^= 1<<((y+dy)*3+x+dx);
  }
  return mask;
}
function turn(mask) { return ((mask<<1)&15) | (mask>>3); }
function link(a,b) { return b===a+1?2:b===a-1?8:b===a+3?4:1; }
function waterCells(values) {
  if(!(values[0]&8)) return [];
  const queue=[0]; const seen=new Set(queue);
  for(let at=0;at<queue.length;at++) {
    const i=queue[at], x=i%3, y=Math.floor(i/3);
    directions.forEach(([dx,dy],d)=>{
      const nx=x+dx, ny=y+dy, j=ny*3+nx;
      if(nx<0||nx>2||ny<0||ny>2||seen.has(j)) return;
      if(values[i]&(1<<d) && values[j]&(1<<((d+2)%4))) {seen.add(j);queue.push(j);}
    });
  }
  return queue;
}
function solvedRails() { return [1,2,3,4,5,6,7,8,9]; }
function shiftRail(values,i) {
  const order=i<3?[3*i,3*i+1,3*i+2]:[i-3,i,i+3];
  const result=[...values];
  order.forEach((v,k)=>{result[order[(k+1)%3]]=values[v]});
  return result;
}
function slide(map, pos, d) {
  const size=map[0].length;
  let x=pos%size, y=Math.floor(pos/size); const [dx,dy]=directions[d];
  while(map[y+dy]?.[x+dx]==='.') {x+=dx;y+=dy;}
  return y*size+x;
}
function iceMap(tier) {
  const key='ice'+tier;
  if(guidePaths.has(key)) return guidePaths.get(key);
  let seed=157680+57131*tier;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const size=7;
  for(let attempt=0;attempt<10000;attempt++) {
    const map=Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>x===0||y===0||x===size-1||y===size-1||random()<.20?'#':'.'));
    const start=size+1;map[1][1]='.';
    const queue=[start], distance=new Map([[start,0]]);
    for(let head=0;head<queue.length;head++){
      const v=queue[head], dist=distance.get(v);
      for(let d=0;d<4;d++){const n=slide(map,v,d);if(distance.has(n))continue;distance.set(n,dist+1);queue.push(n);}
    }
    const target=queue.find(pos=>distance.get(pos)>=3+2*tier);
    if(target!==undefined){const layout={map:map.map(r=>r.join('')),start,target};guidePaths.set(key,layout);return layout;}
  }
  throw new Error('우편로를 열 수 없습니다.');
}
const edgeId=(a,b)=>a<b?a+'-'+b:b+'-'+a;
function constellation(t) {
  const walk=starWalks[t]; return walk.slice(1).map((end,i)=>[walk[i],end]);
}

export function initialPuzzle(c,t) {
  if(c===0){let mask=511;for(const p of [[0,2,5],[1,3,6,8],[0,2,3,4,7,8]][t]) mask=cross(mask,p);return mask;}
  if(c===1){
    const path=pathSets[t], values=[3,6,9,5,10,6,9,12,3];
    path.forEach((p,i)=>{values[p]=(i===0?8:link(p,path[i-1]))|(i===path.length-1?2:link(p,path[i+1]));});
    return values.map((v,i)=>{for(let k=0;k<(i*7+t+1)%4;k++)v=turn(v);return v;});
  }
  if(c===2){
    const scramble=[[0,5,2],[4,2,3,0],[3,2,4,1,5,0]][t];
    return scramble.reduce((values,i)=>shiftRail(shiftRail(values,i),i),solvedRails());
  }
  if(c===3)return iceMap(t).start;
  if(c===4)return [0,0];
  return [starWalks[t][0]];
}
export function puzzleMove(c,t,state,act) {
  if(!Number.isInteger(act)||act<0)return state;
  if(c===0&&act<9)return cross(state,act);
  if(c===1&&act<9)return state.map((v,i)=>i===act?turn(v):v);
  if(c===2&&act<6)return shiftRail(state,act);
  if(c===3&&act<4)return slide(iceMap(t).map,state,act);
  if(c===4&&act<6){
    const [a,b]=state,[maxA,maxB]=pourSets[t];
    const ab=Math.min(a,maxB-b), ba=Math.min(b,maxA-a);
    return [[maxA,b],[a,maxB],[0,b],[a,0],[a-ab,b+ab],[a+ba,b-ba]][act];
  }
  if(c===5&&act<6){
    const current=state.at(-1), edge=edgeId(current,act);
    if(!constellation(t).some(([a,b])=>edgeId(a,b)===edge))return state;
    if(state.slice(1).some((v,i)=>edgeId(state[i],v)===edge))return state;
    return [...state,act];
  }
  return state;
}
export function isPuzzleDone(c,t,state) {
  if(c===0)return state===511;
  if(c===1)return Boolean((state[8]&2)&&waterCells(state).includes(8));
  if(c===2)return state.every((v,i)=>v===i+1);
  if(c===3)return state===iceMap(t).target;
  if(c===4)return state.includes(pourSets[t][2]);
  return state.length===starWalks[t].length;
}

// UI consists of trusted markup assembled from small integer boards.
const control=(label,action,cls='',extra='')=>'<button type="button" class="ch-control '+cls+'" data-move="'+action+'" '+extra+'>'+label+'</button>';
const grid=(cells,cls='')=>'<div class="ch-board '+cls+'">'+cells.join('')+'</div>';
export function drawPuzzle(c,t,s) {
  if(c===0)return grid(Array.from({length:9},(_,i)=>control((s>>i)&1?'✦':'·',i,(s>>i)&1?'lit':'','aria-label="'+(i+1)+'번 반딧불" aria-pressed="'+Boolean((s>>i)&1)+'"')));
  if(c===1) {
    const wet=waterCells(s);
    const cells=s.map((mask,i)=>{
      const lines=directions.map(([dx,dy],d)=>mask&(1<<d)?'<path d="M16 16 L'+(16+16*dx)+' '+(16+16*dy)+'"/>':'').join('');
      return control('<svg aria-hidden="true" viewBox="0 0 32 32">'+lines+'</svg>',i,wet.includes(i)?'wet':'','aria-label="'+(i+1)+'번 수로 회전"');
    });
    return '<div class="ch-flow">입구 ↘</div>'+grid(cells,'ch-pipes')+'<div class="ch-flow end">↘ 출구</div>';
  }
  if(c===2){
    const cells=s.map((v,i)=>{const mark='<span class="ch-ticket '+(v===i+1?'right':'')+'">'+v+'</span>';return i%3===2?mark+control('→',Math.floor(i/3),'rail','aria-label="'+(Math.floor(i/3)+1)+'번째 행 밀기"'):mark;});
    for(let i=0;i<3;i++)cells.push(control('↓',i+3,'rail','aria-label="'+(i+1)+'번째 열 밀기"'));
    return grid(cells,'ch-rails');
  }
  if(c===3){
    const {map,target}=iceMap(t);const cells=map.flatMap((row,y)=>[...row].map((tile,x)=>{const i=y*7+x;return '<span class="'+(tile==='#'?'wall':i===s?'bird':i===target?'goal':'ice')+'">'+(i===s?'◆':i===target?'✉':'')+'</span>';}));
    return grid(cells,'ch-ice')+'<div class="ch-moves">'+['↑','→','↓','←'].map((v,i)=>control(v,i,'','aria-label="'+['위','오른쪽','아래','왼쪽'][i]+'로 이동"')).join('')+'</div>';
  }
  if(c===4) {
    const caps=pourSets[t];
    const jugs=s.map((v,i)=>'<div class="ch-jug"><div class="ch-jar"><i style="height:'+Math.round(v/caps[i]*100)+'%"></i><b>'+v+'</b></div><small>'+['왼쪽','오른쪽'][i]+' · '+caps[i]+'잔 용량</small></div>').join('');
    return '<div class="ch-jugs">'+jugs+'</div><p class="ch-target">목표 '+caps[2]+'잔</p><div class="ch-pour">'+['왼쪽 채움','오른쪽 채움','왼쪽 비움','오른쪽 비움','왼쪽 → 오른쪽','오른쪽 → 왼쪽'].map((v,i)=>control(v,i)).join('')+'</div>';
  }
  const route=constellation(t), used=new Set(s.slice(1).map((v,i)=>edgeId(s[i],v)));
  const paths=route.map(([a,b])=>'<line x1="'+starPos[a][0]+'" y1="'+starPos[a][1]+'" x2="'+starPos[b][0]+'" y2="'+starPos[b][1]+'" class="'+(used.has(edgeId(a,b))?'traced':'')+'"/>').join('');
  const nodes=[...new Set(route.flat())].map(i=>control(stars,i,'node '+(s.at(-1)===i?'active':''),'aria-label="'+(i+1)+'번 별" style="left:'+starPos[i][0]+'%;top:'+starPos[i][1]+'%"')).join('');
  return '<div class="ch-chart"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+paths+'</svg>'+nodes+'</div><p class="ch-target">연결한 선 '+used.size+' / '+route.length+'</p>';
}

// Chamber history is bounded and replayed through validated moves on load.
export function replayPuzzle(chapter,tier,history) {
  return history.reduce((s,a)=>puzzleMove(chapter,tier,s,a),initialPuzzle(chapter,tier));
}
