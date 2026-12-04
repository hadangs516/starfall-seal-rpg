// Bound to the game's private spreadsheet. Only the owner can read this file's properties.
const HEADINGS = [
  '모험가 아이디', '직업', '레벨', '현재 지역', '골드', '아이템', '장비', '완료한 구역 수',
  '누적 플레이 시간', '누적 플레이 초', '가입 시각', '최근 접속', '최근 저장', '로그인 횟수',
  '저장 버전', '진행 데이터', '계정 소금', 'PIN 검증값', '실패 횟수', '다음 로그인 가능 시각',
  '세션 검증값', '세션 만료', '최근 저장 요청'
];
const F = Object.freeze(Object.fromEntries(HEADINGS.map((h, i) => [h, i])));
const DATA_TAB = '모험가';

function setup() {
  const props = PropertiesService.getScriptProperties();
  const bookId = props.getProperty('book') || (typeof STARFALL_SHEET_ID === 'string' ? STARFALL_SHEET_ID : null);
  const book = bookId ? SpreadsheetApp.openById(bookId) : SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw new Error('게임 시트에 연결된 스크립트에서 설정을 실행하세요.');
  if (!props.getProperty('book')) props.setProperty('book', book.getId());
  if (!props.getProperty('pepper')) props.setProperty('pepper', Utilities.getUuid() + Utilities.getUuid());
  let tab = book.getSheetByName(DATA_TAB);
  if (!tab) {
    const initial = book.getSheets()[0];
    tab = initial.getLastRow() === 0 ? initial.setName(DATA_TAB) : book.insertSheet(DATA_TAB);
  }
  if (tab.getLastRow() === 0) {
    tab.getRange(1, 1, 1, HEADINGS.length).setValues([HEADINGS]).setFontWeight('bold').setBackground('#192b44').setFontColor('#f9dfac');
    tab.setFrozenRows(1); tab.setFrozenColumns(1);
    tab.setColumnWidths(1, HEADINGS.length, 126); tab.setColumnWidths(6, 2, 205);
    tab.setColumnWidths(11, 3, 160); tab.hideColumns(16, HEADINGS.length - 15);
    tab.setRowHeight(1, 36); tab.setTabColor('#dbac68');
  }
  return tab;
}

function deny_(code) { throw new Error(code); }
function token_() { return Utilities.getUuid() + Utilities.getUuid(); }
function digest_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value, PropertiesService.getScriptProperties().getProperty('pepper')));
}
function same_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let changed = 0;
  for (let i = 0; i < a.length; i++) changed |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return changed === 0;
}
function snapshot_(row) {
  return {
    state: row[F['진행 데이터']] ? JSON.parse(row[F['진행 데이터']]) : null,
    job: row[F['직업']] === '검사' ? 'knight' : row[F['직업']] === '마법사' ? 'mage' : null,
    revision: Number(row[F['저장 버전']]) || 0, playSeconds: Number(row[F['누적 플레이 초']]) || 0
  };
}
function setRow_(sheet, n, row) {
  sheet.getRange(n, 1, 1, row.length).setValues([row]);
}
function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() { return reply_({ game: 'starfall', version: 1 }); }
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const contents = e.postData.contents;
    if (contents.length > 55000) deny_('LARGE');
    const p = JSON.parse(contents);
    if (typeof p.id !== 'string' || !/^[가-힣]{2,12}$/.test(p.id)) deny_('INVALID_ID');
    if (!['register', 'login', 'save', 'logout'].includes(p.action)) deny_('INVALID');
    if (!lock.tryLock(9000)) deny_('BUSY');
    const sheet = setup();
    const last = sheet.getLastRow();
    const found = last > 1 && sheet.getRange(2, 1, last - 1, 1).createTextFinder(p.id).matchEntireCell(true).findNext();
    const n = found ? found.getRow() : last + 1;
    let row = found ? sheet.getRange(n, 1, 1, HEADINGS.length).getValues()[0] : Array(HEADINGS.length).fill('');
    const now = Date.now();
    if (p.action === 'login' || p.action === 'register') {
      if (typeof p.pin !== 'string' || !/^\d{4}$/.test(p.pin)) deny_('INVALID_PIN');
      if (p.action === 'register') {
        if (found) deny_('TAKEN');
        if (last > 5000) deny_('BUSY');
        const cache = CacheService.getScriptCache(), minute = 'reg' + Math.floor(now / 60000);
        const count = Number(cache.get(minute)) || 0;
        if (count >= 20) deny_('BUSY');
        cache.put(minute, String(count + 1), 90);
        row[F['모험가 아이디']] = p.id; row[F['계정 소금']] = token_();
        row[F['PIN 검증값']] = digest_('pin|' + row[F['계정 소금']] + '|' + p.pin);
        row[F['가입 시각']] = new Date(now);
      } else {
        if (!found) deny_('AUTH');
        if (Number(row[F['다음 로그인 가능 시각']]) > now) deny_('LOCKED');
        if (!same_(String(row[F['PIN 검증값']]), digest_('pin|' + row[F['계정 소금']] + '|' + p.pin))) {
          const failures = (Number(row[F['실패 횟수']]) || 0) + 1;
          row[F['실패 횟수']] = failures;
          if (failures >= 5) row[F['다음 로그인 가능 시각']] = now + Math.min(3600000, 60000 * Math.pow(2, Math.min(failures - 5, 6)));
          setRow_(sheet, n, row); deny_(failures >= 5 ? 'LOCKED' : 'AUTH');
        }
      }
      row[F['실패 횟수']] = 0; row[F['다음 로그인 가능 시각']] = 0;
      row[F['로그인 횟수']] = (Number(row[F['로그인 횟수']]) || 0) + 1;
      row[F['최근 접속']] = new Date(now);
      const token = token_();
      row[F['세션 검증값']] = digest_('session|' + token);
      row[F['세션 만료']] = now + 7 * 86400000;
      setRow_(sheet, n, row);
      return reply_(Object.assign({ok:true,token:token}, snapshot_(row)));
    }
    if (!found || typeof p.token !== 'string' || p.token.length !== 72 || Number(row[F['세션 만료']]) < now ||
      !same_(String(row[F['세션 검증값']]),digest_('session|' + p.token))) deny_('SESSION');
    if (p.action === 'logout') {
      row[F['세션 검증값']] = ''; setRow_(sheet, n, row); return reply_({ok:true});
    }
    const revision = Number(row[F['저장 버전']]) || 0;
    if (typeof p.requestId !== 'string' || !/^[a-zA-Z\d-]{10,80}$/.test(p.requestId)) deny_('INVALID');
    if (row[F['최근 저장 요청']] === p.requestId) return reply_({ok:true, revision:revision});
    if (p.revision !== revision) deny_('CONFLICT');
    const s=p.state, json=JSON.stringify(s);
    if (!s || typeof s !== 'object' || Array.isArray(s) || json.length > 46000 ||
        !['knight','mage'].includes(p.job) || !Number.isSafeInteger(p.playSeconds) || p.playSeconds < 0 || p.playSeconds > 315576000) deny_('INVALID');
    const previous = snapshot_(row);
    if (previous.job && previous.job !== p.job) deny_('CONFLICT');
    const seconds = Math.max(previous.playSeconds, p.playSeconds);
    row[F['직업']] = p.job === 'knight' ? '검사' : '마법사';
    row[F['레벨']] = Math.max(1, Math.floor(Number(s.level) || 1));
    row[F['현재 지역']] = typeof s.region === 'string' ? "'" + s.region.slice(0,80) : String(Number(s.chapter) + 1 || 1) + '장';
    row[F['골드']] = Math.max(0,Math.floor(Number(s.gold) || 0));
    row[F['아이템']] = "'" + JSON.stringify(s.inventory || {}).slice(0,4000);
    row[F['장비']] = "'" + JSON.stringify(s.equipment || {}).slice(0,4000);
    row[F['완료한 구역 수']] = Array.isArray(s.cleared) ? s.cleared.length : 0;
    row[F['누적 플레이 시간']] = Math.floor(seconds/3600) + '시간 ' + Math.floor(seconds%3600/60) + '분';
    row[F['누적 플레이 초']] = seconds; row[F['저장 버전']] = revision + 1;
    row[F['최근 저장']] = new Date(now); row[F['진행 데이터']] = json; row[F['최근 저장 요청']] = p.requestId;
    setRow_(sheet, n, row); return reply_({ok:true,revision:revision+1});
  } catch (error) {
    const code = String(error.message);
    return reply_({ok:false,code:/^(INVALID(_ID|_PIN)?|LARGE|AUTH|TAKEN|LOCKED|SESSION|BUSY|CONFLICT)$/.test(code)?code:'SERVICE'});
  } finally {
    if (lock.hasLock()) { SpreadsheetApp.flush(); lock.releaseLock(); }
  }
}
