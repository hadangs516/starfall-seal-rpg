import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getRoom,newRun,stepRun,finishedRoom,loadExpedition,onward,resolveEnding} from '../game/expeditions.js';

test('all 30 field trials and 54 expedition rooms are solvable and survive saving',()=>{
 let total=0;
 for(let c=0;c<6;c++)for(const field of [true,false]){
   for(let id=0;id<(field?5:9);id++){
    const board=getRoom(c,id,field),run=newRun(board);
    const halfway=Math.floor(board.shortest.length/2);
    for(const dir of board.shortest.slice(0,halfway))assert.ok(stepRun(board,run,dir));
    assert.equal(finishedRoom(board,run.state),false);
    const saved=field?{fieldRuns:{[id]:run}}:{room:id,run};
    const loaded=loadExpedition(c,JSON.parse(JSON.stringify(saved)));
    const copy=field?loaded.fieldRuns[id]:loaded.run;
    assert.deepEqual(copy,run);
    for(const dir of board.shortest.slice(halfway))assert.ok(stepRun(board,copy,dir));
    assert.ok(finishedRoom(board,copy.state));
    total+=copy.moves;
   }
 }
 assert.ok(total>2000);
 console.log('84 boards,',total,'legal shortest-path moves');
});

test('route choices converge on both distinct endings and reward only once',()=>{
 for(let c=0;c<6;c++)for(let choice=0;choice<2;choice++){
  const e=loadExpedition(c,{talent:choice});const entered=[];
  while(e.room!==8){
    entered.push(e.room);
    const choices=onward(e.room);
    e.route.push(e.room);
    e.room=choices[Math.min(choice,choices.length-1)];
  }
  assert.notDeepEqual(entered,[0]);assert.equal(e.route.includes(7),choice===0);
  assert.equal(resolveEnding(c,e,choice),null);
  e.rest=true;
  const reward=resolveEnding(c,e,choice);
  assert.ok(reward.item);assert.ok(reward.gold>0);assert.equal(e.ending,choice);
  assert.equal(resolveEnding(c,e,1-choice),null);
 }
});
