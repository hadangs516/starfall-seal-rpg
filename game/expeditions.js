import {expeditions} from './expeditions-lore.js';
export {expeditions};

const cache=new Map();
const offsets=width=>[-width,1,width,-1];
const seedRand=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
const shuffled=(arr,random)=>{for(let i=arr.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;};
const neighbours=(p,w)=>offsets(w).map(n=>n+p);
function distances(map,from,w){
  const result=new Map([[from,0]]), queue=[from];
  for(let h=0;h<queue.length;h++){const p=queue[h];for(const n of neighbours(p,w)){if(map[n]==='#'||map[n]===undefined||result.has(n))continue;result.set(n,result.get(p)+1);queue.push(n);}}
  return result;
}
function carve(w,h,random){
  const map=Array(w*h).fill('#'),start=w+1;map[start]='.';const stack=[start];
  while(stack.length){
    const p=stack.at(-1), x=p%w,y=Math.floor(p/w);
    const choices=shuffled(offsets(w),random).filter(d=>{const n=p+2*d;return n%w>0&&n%w<w-1&&Math.floor(n/w)>0&&Math.floor(n/w)<h-1&&Math.abs(n%w-x)+Math.abs(Math.floor(n/w)-y)===2&&map[n]==='#';});
    if(!choices.length){stack.pop();continue;}
    const d=choices[0];map[p+d]=map[p+2*d]='.';stack.push(p+2*d);
  }
  // Side passages create a choice between taking a short gated lane and a wide detour.
  const holes=[];
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const n=y*w+x;if(map[n]==='#'&&((map[n-1]==='.'&&map[n+1]==='.'&&map[n-w]==='#'&&map[n+w]==='#')||(map[n-w]==='.'&&map[n+w]==='.'&&map[n-1]==='#'&&map[n+1]==='#')))holes.push(n);}
  for(const p of shuffled(holes,random).slice(0,Math.floor(w/5)))map[p]='.';
  return map;
}
function construct(c,id,field,attempt){
  const random=seedRand(77411+c*393241+id*17749+(field?17:911)+attempt*257);
  const w=field?(id>1?11:9):13,h=field?(id>2?9:7):11;
  const map=carve(w,h,random),start=w+1,dist=distances(map,start,w);
  const positions=[...dist.keys()].filter(n=>n!==start);
  const far=[...positions].sort((a,b)=>dist.get(b)-dist.get(a));
  const exit=far[0], selected=[start,exit], keys=[];
  for(let i=0;i<(field?(id>=3?3:2):id===8?4:3);i++){
    const ds=selected.map(n=>distances(map,n,w));
    const next=positions.filter(n=>!selected.includes(n)).map(n=>[n,Math.min(...ds.map(layer=>layer.get(n)))+random()*1.6]).sort((a,b)=>b[1]-a[1])[0][0];
    selected.push(next);keys.push(next);
  }
  const randomCells=shuffled(positions.filter(n=>!selected.includes(n)),random);
  const candidates=randomCells.filter(p=>neighbours(p,w).filter(n=>map[n]!== '#').length>=2);
  let ore=-1,socket=-1,portals=[];
  if(c===0||c===1){
    for(const [idx,p] of candidates.slice(0,Math.floor(positions.length*.30)).entries())map[p]=idx%2?'A':'B';
  }else if(c===2){
    // Only spawn a cart where a real straight push from behind reaches its dock.
    for(const p of candidates){const directions=shuffled(offsets(w),random);const d=directions.find(d=>map[p-d]==='.'&&map[p+d]==='.'&&!selected.includes(p+d)&&p-d!==start+1);
      if(d!==undefined){ore=p;socket=p+d;break;}}
    if(ore===-1)return null;
  }else if(c===3){
    for(const p of candidates)if(random()<.77)map[p]='I';
  }else if(c===4){
    for(const p of candidates.slice(0,Math.floor(positions.length*.34)))map[p]='H';
    for(const p of positions){if(map[p]==='H'){for(const n of neighbours(p,w))if(map[n]==='.'&&random()<.52)map[n]='F';}}
    map[start]='F';
  }else{
    const ends=randomCells.slice(0,field?2:4);
    for(let i=0;i<ends.length;i+=2){portals[ends[i]]=ends[i+1];portals[ends[i+1]]=ends[i];map[ends[i]]=map[ends[i+1]]=i===0?'P':'Q';}
  }
  const bits=Object.fromEntries(keys.map((p,i)=>[p,1<<i]));
  return {c,id,field,w,h,map,start,exit,keys,ore,socket,portals,bits,goal:(1<<keys.length)-1};
}

export function initialRoom(b){return {p:b.start,mask:0,mode:b.c===4?2:0,ore:b.ore};}
export function finishedRoom(b,s){return s.p===b.exit&&s.mask===b.goal&&(b.c!==2||s.ore===-1);}
export function roomMove(b,s,dir){
  if(!Number.isInteger(dir)||dir<0||dir>4||finishedRoom(b,s))return s;
  if(dir===4){
    if(b.c===0||b.c===1||b.c===3)return {...s,mode:1-s.mode};
    return s;
  }
  const delta=offsets(b.w)[dir];let p=s.p+delta,mode=s.mode,ore=s.ore,mask=s.mask;
  const tile=b.map[p];
  if(!tile||tile==='#')return s;
  if((b.c===0||b.c===1)&&((tile==='A'&&mode!==0)||(tile==='B'&&mode!==1)))return s;
  if(b.c===2&&p===ore){
    const forward=p+delta;if(b.map[forward]==='#'||!b.map[forward])return s;
    ore=forward===b.socket?-1:forward;
  }
  if(b.c===3){
    if(!mode)while(b.map[p]==='I'&&b.map[p+delta]!=='#'){mask|=b.bits[p]||0;p+=delta;}
    mode=0;
  }
  if(b.c===1)mode=1-mode;
  if(b.c===4){
    if(tile==='H'&&!mode)return s;
    if(tile==='H')mode--;
    if(tile==='F')mode=2;
  }
  if(b.c===5&&b.portals[p]!==undefined)p=b.portals[p];
  mask|=b.bits[p]||0;
  return {p,mode,ore,mask};
}
const stateKey=s=>(((s.ore+1)*5+s.mode)*16+s.mask)*256+s.p;
export function solveRoom(b,from=initialRoom(b)){
  if(finishedRoom(b,from))return [];
  const queue=[from], seen=new Set([stateKey(from)]), previous=[-1], command=[-1];
  for(let i=0;i<queue.length&&i<130000;i++){
    for(let d=0;d<(b.c===0||b.c===1||b.c===3?5:4);d++){
      const next=roomMove(b,queue[i],d),key=stateKey(next);
      if(seen.has(key))continue;
      seen.add(key);
      const idx=queue.length;queue.push(next);previous.push(i);command.push(d);
      if(finishedRoom(b,next)){
        const path=[];for(let k=idx;k>0;k=previous[k])path.push(command[k]);return path.reverse();
      }
    }
  }
  return null;
}
export function getRoom(c,id,field=false){
  if(!Number.isInteger(c)||c<0||c>5||!Number.isInteger(id)||id<0||id>(field?4:8))throw new RangeError('원정 구역 범위');
  const key=[c,id,field].join('/');if(cache.has(key))return cache.get(key);
  for(let attempt=0;attempt<90;attempt++){
    const b=construct(c,id,field,attempt);if(!b)continue;
    const path=solveRoom(b);if(path&&path.length>6){b.shortest=path;cache.set(key,b);return b;}
  }
  throw new Error('연결된 원정 길을 찾지 못했습니다.');
}
const initialExp=()=>({room:0,route:[],talent:null,rest:false,ending:null,trials:[],fieldRuns:{},run:null});
const num=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
function loadRun(raw,b){
  if(!raw||!num(raw.moves,999999)||!Array.isArray(raw.history))return null;
  const read=s=>s&&num(s.p,b.map.length-1)&&b.map[s.p]!=='#'&&num(s.mask,b.goal)&&num(s.mode,b.c===4?2:1)&&Number.isInteger(s.ore)&&((b.c!==2&&s.ore===-1)||(b.c===2&&(s.ore===-1||num(s.ore,b.map.length-1)&&b.map[s.ore]!=='#')))?{p:s.p,mode:s.mode,mask:s.mask,ore:s.ore}:null;
  const state=read(raw.state);if(!state)return null;
  return {state,history:raw.history.slice(-12).map(read).filter(Boolean),moves:raw.moves};
}
export function loadExpedition(c,src){
  const result=initialExp();if(!src||typeof src!=='object')return result;
  result.room=num(src.room,8)?src.room:0;
  result.route=Array.isArray(src.route)?[...new Set(src.route.filter(n=>num(n,8)))]:[];
  result.talent=num(src.talent,1)?src.talent:null;result.ending=num(src.ending,1)?src.ending:null;result.rest=src.rest===true;
  result.trials=Array.isArray(src.trials)?[...new Set(src.trials.filter(n=>num(n,4)))]:[];
  if(src.run)result.run=loadRun(src.run,getRoom(c,result.room));
  for(let f=0;f<5;f++)if(src.fieldRuns?.[f]&&!result.trials.includes(f)){
    const r=loadRun(src.fieldRuns[f],getRoom(c,f,true));if(r)result.fieldRuns[f]=r;
  }
  return result;
}
export function newRun(b){return {state:initialRoom(b),history:[],moves:0};}
export function stepRun(b,run,d){
  const s=roomMove(b,run.state,d);if(s===run.state)return false;
  run.history.push(run.state);if(run.history.length>12)run.history.shift();run.state=s;run.moves++;return true;
}
export function onward(room){
  return [[1,2],[3],[3],[4,5],[6],[6],[7,8],[8],[]][room]||[];
}
export function resolveEnding(c,e,n){
  if(e.ending!==null||!e.rest||e.room!==8||!num(n,1))return null;
  e.ending=n;e.rest=false;e.run=null;
  return {gold:105+20*c+(e.route.includes(7)?65:0)+(e.talent===1?28:0),xp:140+18*c+(e.route.includes(7)?45:0),item:expeditions[c].relic[n]};
}
