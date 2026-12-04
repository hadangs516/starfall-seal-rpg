import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHmac, randomUUID } from 'node:crypto';
import vm from 'node:vm';
import test from 'node:test';

const sample = {job:'knight',level:2,gold:8,region:'안개숲',inventory:{herb:3},equipment:{},cleared:[]};
const clientFile = new URL('../save.js',import.meta.url);

test('local saves survive logout and relogin and an older session cannot overwrite',async () => {
  const storage = new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)
  }});
  const client=await import(clientFile.href+'?first');
  if (client.cloudEnabled) return;
  await assert.rejects(client.openSession('abc','0123',true),{code:'INVALID_ID'});
  assert.equal((await client.openSession('테스트','0123',true)).job,null);
  await assert.rejects(client.openSession('테스트','0123',true),{code:'TAKEN'});
  await client.saveProgress(sample,'knight',30);
  await client.closeSession();
  assert.equal((await client.openSession('테스트','0123')).state.gold,8);
  const second=await import(clientFile.href+'?second');
  assert.equal((await second.openSession('테스트','0123')).playSeconds,30);
  await assert.rejects(client.saveProgress({...sample,gold:9},'knight',60),{code:'SESSION'});
  await second.saveProgress({...sample,gold:12},'knight',60);
  await second.closeSession();
  assert.deepEqual((await client.openSession('테스트','0123')).state,{...sample,gold:12});
  assert(![...storage.values()].some(value=>value.includes('"pin":"0123"')));
  for (let i=0;i<4;i++) await assert.rejects(client.openSession('테스트','0000'),{code:'AUTH'});
  await assert.rejects(client.openSession('테스트','0000'),{code:'LOCKED'});
  await assert.rejects(client.openSession('테스트','0123'),{code:'LOCKED'});
});

test('Apps Script registration, session rotation, rate limiting and replay-safe versioned saves',async () => {
  const rows=[[]], props=new Map([['book','test'],['pepper',randomUUID()]]), cache=new Map();
  const sheet={
    getLastRow:()=>rows.length,
    getRange(row) {
      return {
        createTextFinder(id) { return { matchEntireCell(){return this;},findNext(){const i=rows.findIndex(r=>r[0]===id);return i>0?{getRow:()=>i+1}:null;} }; },
        getValues:()=>[rows[row-1].slice()],
        setValues:values=>{rows[row-1]=values[0].slice();}
      };
    }
  };
  const env={
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
    SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},
    CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,hasLock:()=>true,releaseLock(){}})},
    Utilities:{getUuid:randomUUID,computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),base64EncodeWebSafe:v=>Buffer.from(v).toString('base64url')},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:val=>({setMimeType:()=>JSON.parse(val)})}
  };
  vm.runInNewContext(await readFile(new URL('../server/Code.gs',import.meta.url),'utf8'),env);
  const post=(payload)=>env.doPost({postData:{contents:JSON.stringify({id:'테스트',...payload})}});
  const auth=post({action:'register',pin:'0123'});
  assert.equal(auth.ok,true);
  assert.equal(post({action:'register',pin:'0123'}).code,'TAKEN');
  const packet={action:'save',token:auth.token,state:sample,job:'knight',playSeconds:30,revision:0,requestId:randomUUID()};
  assert.equal(post(packet).revision,1);
  assert.equal(post(packet).revision,1);
  assert.equal(post({...packet,requestId:randomUUID()}).code,'CONFLICT');
  const again=post({action:'login',pin:'0123'});
  assert.equal(again.playSeconds,30);assert.equal(again.state.gold,8);assert.equal(again.job,'knight');
  assert.equal(post(packet).code,'SESSION');
  assert.equal(post({action:'logout',token:again.token}).ok,true);
  assert(!rows[1].includes('0123')&&!rows[1].includes(auth.token));
  for(let i=0;i<4;i++)assert.equal(post({action:'login',pin:'0000'}).code,'AUTH');
  assert.equal(post({action:'login',pin:'0000'}).code,'LOCKED');
  assert.equal(post({action:'login',pin:'0123'}).code,'LOCKED');
});
