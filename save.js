// The deployment URL is public. All spreadsheet access and PIN verification stay in the web app.
const ENDPOINT = '';
export const cloudEnabled = Boolean(ENDPOINT);
const PREFIX = 'starfall:account:v1:';
const ERRORS = {
  INVALID_ID:'아이디는 한글 2~12글자로 입력해 주세요.', INVALID_PIN:'PIN은 숫자 4자리예요.',
  TAKEN:'이미 사용 중인 아이디예요.', AUTH:'아이디와 PIN을 확인해 주세요.',
  LOCKED:'로그인 시도가 많아요. 잠시 뒤 다시 시도해 주세요.',
  SESSION:'다시 로그인해 주세요. 다른 기기로 접속했거나 세션이 끝났어요.',
  CONFLICT:'다른 곳에서 더 최근에 저장했어요. 다시 로그인해 주세요.',
  BUSY:'저장소가 잠시 바빠요. 잠시 뒤 다시 시도해 주세요.',
  LARGE:'저장 데이터가 너무 커요.', INVALID:'저장할 정보를 확인해 주세요.',
  SERVICE:'저장소에 연결하지 못했어요. 네트워크를 확인해 주세요.'
};
let active = null;
function failure(code) { return Object.assign(new Error(ERRORS[code] || ERRORS.SERVICE), {code}); }
function random() { return Array.from(crypto.getRandomValues(new Uint8Array(18)), b=>b.toString(16).padStart(2,'0')).join(''); }
async function request(body) {
  const controller = new AbortController();
  const stop = setTimeout(() => controller.abort(), 22000);
  try {
    const response = await fetch(ENDPOINT, {
      method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(body),
      credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw failure(data.code || 'SERVICE');
    return data;
  } catch (error) { throw failure(ERRORS[error.code] ? error.code : 'SERVICE'); }
  finally { clearTimeout(stop); }
}
async function localPin(pin,salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:160000,hash:'SHA-256'},key,256);
  return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
}
function localLock(id, run) {
  return navigator.locks ? navigator.locks.request(PREFIX+id, async () => run()) : run();
}
function read(id) { return JSON.parse(localStorage.getItem(PREFIX+id) || 'null'); }
function write(id,data) { localStorage.setItem(PREFIX+id,JSON.stringify(data)); }
async function loginLocal(id,pin,register) {
  return localLock(id, async () => {
    let row = read(id);
    if (register) {
      if (row) throw failure('TAKEN');
      const salt=random();
      row = {salt, verifier:await localPin(pin,salt), state:null, job:null, playSeconds:0, revision:0, attempts:0};
    } else {
      if (!row) throw failure('AUTH');
      if (row.lockedUntil > Date.now()) throw failure('LOCKED');
      if (await localPin(pin,row.salt) !== row.verifier) {
        row.attempts = (row.attempts||0)+1;
        if (row.attempts>=5) row.lockedUntil = Date.now()+Math.min(3600000,60000*2**Math.min(6,row.attempts-5));
        write(id,row); throw failure(row.attempts>=5?'LOCKED':'AUTH');
      }
    }
    row.attempts=0; row.lockedUntil=0; row.token = random();
    write(id,row); return row;
  });
}
export async function openSession(id,pin,register=false) {
  id = String(id || '').trim().normalize('NFC');
  if (!/^[가-힣]{2,12}$/.test(id)) throw failure('INVALID_ID');
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) throw failure('INVALID_PIN');
  const data = cloudEnabled ? await request({action:register?'register':'login',id,pin}) : await loginLocal(id,pin,register);
  active = {id,token:data.token,revision:data.revision,pending:null,queue:Promise.resolve()};
  return {state:data.state,job:data.job,playSeconds:data.playSeconds};
}
async function sendSave(s, payload) {
  if (cloudEnabled) return request({action:'save',id:s.id,token:s.token,...payload});
  return localLock(s.id, () => {
    const row = read(s.id);
    if (!row || row.token!==s.token) throw failure('SESSION');
    if (row.requestId===payload.requestId) return {revision:row.revision};
    if (row.revision!==payload.revision || (row.job && row.job!==payload.job)) throw failure('CONFLICT');
    row.state = payload.state; row.job=payload.job; row.requestId=payload.requestId;
    row.playSeconds = Math.max(row.playSeconds,payload.playSeconds); row.revision++;
    write(s.id,row); return {revision:row.revision};
  });
}
export async function saveProgress(state,job,playSeconds) {
  const s = active;
  if (!s) throw failure('SESSION');
  if (!state || !['knight','mage'].includes(job) || !Number.isFinite(playSeconds) || playSeconds<0) throw failure('INVALID');
  const serialized = JSON.stringify(state);
  if (serialized.length > 46000) throw failure('LARGE');
  const snapshot = JSON.parse(serialized);
  const flush = async () => {
    if (active!==s) throw failure('SESSION');
    // A timed-out response may have committed. Replay its id before sending a new revision.
    if (s.pending) { s.revision=(await sendSave(s,s.pending)).revision; s.pending=null; }
    s.pending={state:snapshot,job,playSeconds:Math.floor(playSeconds),revision:s.revision,requestId:random()};
    s.revision=(await sendSave(s,s.pending)).revision; s.pending=null;
    return {revision:s.revision};
  };
  s.queue=s.queue.catch(()=>{}).then(flush); return s.queue;
}
export async function closeSession() {
  const s=active;
  if (!s) return;
  await s.queue.catch(()=>{});
  if (active!==s) return;
  active=null;
  if (cloudEnabled) { await request({action:'logout',id:s.id,token:s.token}).catch(()=>{}); }
  else await localLock(s.id,()=>{ const row=read(s.id); if(row && row.token===s.token){ row.token=''; write(s.id,row); } });
}
