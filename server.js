import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import mysql from 'mysql2/promise';

const scrypt = promisify(scryptCb);
const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const port = Number(process.env.PORT || 3000);
const allowedAnimals = new Set(['cat', 'rabbit', 'bear', 'fox']);
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.ico':'image/x-icon' };

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for ranking and account sync.');
const dsn = new URL(process.env.DATABASE_URL);
const db = mysql.createPool({
  host: dsn.hostname, port: Number(dsn.port || 3306), user: decodeURIComponent(dsn.username), password: decodeURIComponent(dsn.password), database: decodeURIComponent(dsn.pathname.replace(/^\//,'')),
  waitForConnections: true, connectionLimit: 8, queueLimit: 80, timezone: 'Z', charset: 'utf8mb4',
  ssl: dsn.hostname === 'localhost' || dsn.hostname === '127.0.0.1' ? undefined : { rejectUnauthorized: true },
});

async function schema() {
  await db.query(`CREATE TABLE IF NOT EXISTS study_users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(48) NOT NULL,
    username_key VARCHAR(80) NOT NULL,
    animal_id VARCHAR(12) NOT NULL,
    secret_salt BINARY(16) NOT NULL,
    secret_hash BINARY(32) NOT NULL,
    total_answers INT UNSIGNED NOT NULL DEFAULT 0,
    correct_answers INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_username_key (username_key),
    KEY idx_total_answers (total_answers DESC)
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await db.query(`CREATE TABLE IF NOT EXISTS study_sessions (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_session_user (user_id), KEY idx_session_expiry (expires_at),
    CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES study_users(id) ON DELETE CASCADE
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await db.query(`CREATE TABLE IF NOT EXISTS study_events (
    user_id BIGINT UNSIGNED NOT NULL,
    event_id CHAR(36) NOT NULL,
    was_correct TINYINT(1) NOT NULL DEFAULT 0,
    studied_on DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, event_id), KEY idx_events_day (user_id, studied_on),
    CONSTRAINT fk_event_user FOREIGN KEY (user_id) REFERENCES study_users(id) ON DELETE CASCADE
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await db.query(`CREATE TABLE IF NOT EXISTS study_word_progress (
    user_id BIGINT UNSIGNED NOT NULL,
    word_id INT UNSIGNED NOT NULL,
    correct_count INT UNSIGNED NOT NULL DEFAULT 0,
    wrong_count INT UNSIGNED NOT NULL DEFAULT 0,
    streak INT UNSIGNED NOT NULL DEFAULT 0,
    wrong_list TINYINT(1) NOT NULL DEFAULT 0,
    last_studied BIGINT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, word_id), KEY idx_progress_user_wrong (user_id, wrong_list),
    CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES study_users(id) ON DELETE CASCADE
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  for (const statement of [
    `ALTER TABLE study_events ADD COLUMN word_id INT UNSIGNED NULL`,
    `ALTER TABLE study_events ADD COLUMN occurred_at BIGINT UNSIGNED NULL`,
    `ALTER TABLE study_events ADD INDEX idx_event_word (user_id,word_id,occurred_at)`,
  ]) {
    try { await db.query(statement); } catch (err) {
      if (err.code !== 'ER_DUP_FIELDNAME' && err.code !== 'ER_DUP_KEYNAME') throw err;
    }
  }
  await db.query(`CREATE TABLE IF NOT EXISTS study_auth_limits (
    username_key VARCHAR(80) NOT NULL,
    ip_hash CHAR(64) NOT NULL,
    failures SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    window_start DATETIME NOT NULL,
    locked_until DATETIME NULL,
    PRIMARY KEY (username_key, ip_hash), KEY idx_auth_lock (locked_until)
  ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', ...headers });
  res.end(JSON.stringify(body));
}
function normalizeUsername(input) {
  if (typeof input !== 'string') return null;
  const name = input.normalize('NFKC').trim();
  if ([...name].length < 2 || [...name].length > 24 || !/^[\p{L}\p{N}_-]+$/u.test(name)) return null;
  return { name, key: name.toLocaleLowerCase('ja-JP') };
}
function validAnimal(a) { return typeof a === 'string' && allowedAnimals.has(a); }
function hashToken(token) { return createHash('sha256').update(token).digest('hex'); }
function ipFingerprint(req) {
  const ip = req.socket.remoteAddress || 'unknown';
  return createHash('sha256').update(ip).digest('hex');
}
async function readJson(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > 1_500_000) throw new Error('リクエストが大きすぎます。'); chunks.push(chunk); }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new Error('送信データを読み取れませんでした。'); }
}
async function currentUser(req) {
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  if (token.length < 30 || token.length > 160) return null;
  const [rows] = await db.execute(`SELECT u.id,u.username,u.animal_id,u.total_answers FROM study_sessions s JOIN study_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() LIMIT 1`, [hashToken(token)]);
  return rows[0] || null;
}
async function issueSession(userId) {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + 180 * 86400_000);
  await db.execute(`INSERT INTO study_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)`, [hashToken(token), userId, expires]);
  return token;
}
async function checkThrottle(usernameKey, ipHash) {
  const [rows] = await db.execute(`SELECT failures,window_start,locked_until FROM study_auth_limits WHERE username_key=? AND ip_hash=?`, [usernameKey, ipHash]);
  const row = rows[0];
  if (!row) return false;
  const now = Date.now();
  if (row.locked_until && new Date(row.locked_until).getTime() > now) return true;
  if (now - new Date(row.window_start).getTime() > 15 * 60_000) {
    await db.execute(`DELETE FROM study_auth_limits WHERE username_key=? AND ip_hash=?`, [usernameKey, ipHash]);
    return false;
  }
  return Number(row.failures) >= 6;
}
async function failedLogin(usernameKey, ipHash) {
  const [rows] = await db.execute(`SELECT failures,window_start FROM study_auth_limits WHERE username_key=? AND ip_hash=?`, [usernameKey, ipHash]);
  const row = rows[0];
  if (!row || Date.now() - new Date(row.window_start).getTime() > 15 * 60_000) {
    await db.execute(`INSERT INTO study_auth_limits (username_key,ip_hash,failures,window_start,locked_until) VALUES (?,?,1,UTC_TIMESTAMP(),NULL) ON DUPLICATE KEY UPDATE failures=1,window_start=UTC_TIMESTAMP(),locked_until=NULL`, [usernameKey, ipHash]);
    return;
  }
  const next = Number(row.failures) + 1;
  await db.execute(`UPDATE study_auth_limits SET failures=?,locked_until=IF(? >= 6,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 15 MINUTE),NULL) WHERE username_key=? AND ip_hash=?`, [next,next,usernameKey,ipHash]);
}
async function staticFile(req, res, pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { res.writeHead(400); res.end(); return; }
  let target = path.resolve(publicDir, `.${decoded === '/' ? '/index.html' : decoded}`);
  if (!target.startsWith(`${publicDir}${path.sep}`)) { res.writeHead(403); res.end(); return; }
  if (!existsSync(target)) { res.writeHead(404, { 'Content-Type':'text/plain; charset=utf-8' }); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type':mime[path.extname(target).toLowerCase()] || 'application/octet-stream', 'X-Content-Type-Options':'nosniff', 'Cache-Control':path.basename(target)==='index.html'?'no-cache':'public, max-age=300' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://local');
  const pathname = url.pathname;
  try {
    if (req.method === 'GET' && pathname === '/_app/health') {
      await db.query('SELECT 1'); return send(res, 200, { ok:true });
    }
    if (req.method === 'GET' && pathname === '/api/leaderboard') {
      const [rows] = await db.query(`SELECT username,total_answers AS totalAnswers,correct_answers AS correctAnswers FROM study_users ORDER BY total_answers DESC,created_at ASC LIMIT 100`);
      return send(res, 200, { leaderboard: rows });
    }
    if (req.method === 'POST' && (pathname === '/api/auth/register' || pathname === '/api/auth/login')) {
      const data = await readJson(req); const username = normalizeUsername(data.username);
      if (!username) return send(res, 400, { error:'ユーザー名は2〜24文字で入力してください（日本語・英数字・_ - が使えます）。' });
      if (!validAnimal(data.animal)) return send(res, 400, { error:'動物をひとつ選んでください。' });
      const ipHash = ipFingerprint(req);
      if (await checkThrottle(username.key, ipHash)) return send(res, 429, { error:'確認が続いたため一時的にお休み中です。15分ほどしてからもう一度お試しください。' }, { 'Retry-After':'900' });
      if (pathname.endsWith('/register')) {
        const salt = randomBytes(16); const secret = await scrypt(data.animal, salt, 32);
        try {
          const [result] = await db.execute(`INSERT INTO study_users (username,username_key,animal_id,secret_salt,secret_hash) VALUES (?,?,?,?,?)`, [username.name, username.key, data.animal, salt, secret]);
          const token = await issueSession(result.insertId);
          await db.execute(`DELETE FROM study_auth_limits WHERE username_key=? AND ip_hash=?`,[username.key,ipHash]);
          return send(res, 201, { token, user:{ username:username.name, animal:data.animal, totalAnswers:0 } });
        } catch (err) {
          if (err.code === 'ER_DUP_ENTRY') return send(res, 409, { error:'このユーザー名はすでに使われています。別の名前を選んでください。' });
          throw err;
        }
      }
      const [rows] = await db.execute(`SELECT id,username,animal_id,secret_salt,secret_hash FROM study_users WHERE username_key=? LIMIT 1`,[username.key]);
      const user = rows[0]; let accepted = false;
      if (user) {
        const candidate = await scrypt(data.animal, user.secret_salt, 32);
        accepted = timingSafeEqual(candidate, user.secret_hash);
      } else {
        const salt = Buffer.alloc(16, 7); const dummy = await scrypt(data.animal, salt, 32); timingSafeEqual(dummy, Buffer.alloc(32));
      }
      if (!accepted) { await failedLogin(username.key,ipHash); return send(res,401,{error:'ユーザー名か動物の選択が一致しません。登録時の組み合わせを確認してください。'}); }
      await db.execute(`DELETE FROM study_auth_limits WHERE username_key=? AND ip_hash=?`,[username.key,ipHash]);
      const token = await issueSession(user.id);
      return send(res,200,{token,user:{username:user.username,animal:user.animal_id,totalAnswers:Number(user.total_answers)||0}});
    }
    if (pathname.startsWith('/api/')) {
      const user = await currentUser(req);
      if (!user) return send(res, 401, { error:'ログイン情報の有効期限が切れました。もう一度ログインしてください。' });
      if (req.method === 'GET' && pathname === '/api/auth/me') return send(res,200,{user:{username:user.username,animal:user.animal_id,totalAnswers:Number(user.total_answers)||0}});
      if (req.method === 'POST' && pathname === '/api/auth/logout') {
        const token = String(req.headers.authorization||'').slice(7); await db.execute(`DELETE FROM study_sessions WHERE token_hash=?`,[hashToken(token)]); return send(res,200,{ok:true});
      }
      if (req.method === 'GET' && pathname === '/api/progress') {
        const [rows] = await db.execute(`SELECT word_id,correct_count,wrong_count,streak,wrong_list,last_studied FROM study_word_progress WHERE user_id=?`,[user.id]);
        const progress = Object.fromEntries(rows.map(r=>[String(r.word_id),{correct:Number(r.correct_count),wrong:Number(r.wrong_count),streak:Number(r.streak),wrongList:!!r.wrong_list,lastStudied:Number(r.last_studied)}]));
        const [days] = await db.execute(`SELECT DATE_FORMAT(studied_on,'%Y-%m-%d') AS day,COUNT(*) AS answers FROM study_events WHERE user_id=? AND studied_on>=DATE_SUB(UTC_DATE(),INTERVAL 30 DAY) GROUP BY studied_on`,[user.id]);
        const [totals] = await db.execute(`SELECT total_answers FROM study_users WHERE id=?`,[user.id]);
        const daily=Object.fromEntries(days.map(r=>[r.day,Number(r.answers)||0]));
        return send(res,200,{progress,daily,totalAnswers:Number(totals[0]?.total_answers)||0});
      }
      if (req.method === 'POST' && pathname === '/api/progress/events') {
        const body=await readJson(req); const id=String(body.eventId||'');
        if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res,400,{error:'学習イベントIDが不正です。'});
        const wordId=Number(body.wordId);
        if (!Number.isInteger(wordId)||wordId<1||wordId>2300) return send(res,400,{error:'単語番号が不正です。'});
        const day=typeof body.day==='string'?body.day:'';
        const parsedDay=new Date(`${day}T00:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)||Number.isNaN(parsedDay.getTime())||parsedDay.toISOString().slice(0,10)!==day) return send(res,400,{error:'学習日が不正です。'});
        const correct=body.correct===true?1:0;
        const occurredAt=Math.max(0,Math.min(Date.now()+300000,Math.trunc(Number(body.occurredAt)||Date.now())));
        const conn=await db.getConnection(); let recorded=false, totalAnswers=0;
        try {
          await conn.beginTransaction();
          const [insert]=await conn.execute(`INSERT IGNORE INTO study_events (user_id,event_id,was_correct,studied_on,word_id,occurred_at) VALUES (?,?,?,?,?,?)`,[user.id,id,correct,day,wordId,occurredAt]);
          recorded=!!insert.affectedRows;
          if (recorded) {
            await conn.execute(`UPDATE study_users SET total_answers=total_answers+1,correct_answers=correct_answers+? WHERE id=?`,[correct,user.id]);
            const [events]=await conn.execute(`SELECT was_correct,occurred_at FROM study_events WHERE user_id=? AND word_id=? ORDER BY occurred_at ASC,created_at ASC,event_id ASC`,[user.id,wordId]);
            let correctCount=0,wrongCount=0,streak=0,wrongList=false,lastStudied=0;
            for(const e of events){ lastStudied=Math.max(lastStudied,Number(e.occurred_at)||0); if(Number(e.was_correct)){correctCount++;streak++;if(streak>=3)wrongList=false;}else{wrongCount++;streak=0;wrongList=true;} }
            await conn.execute(`INSERT INTO study_word_progress (user_id,word_id,correct_count,wrong_count,streak,wrong_list,last_studied) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE correct_count=VALUES(correct_count),wrong_count=VALUES(wrong_count),streak=VALUES(streak),wrong_list=VALUES(wrong_list),last_studied=VALUES(last_studied)`,[user.id,wordId,correctCount,wrongCount,streak,wrongList?1:0,lastStudied]);
          }
          const [totals]=await conn.execute(`SELECT total_answers FROM study_users WHERE id=?`,[user.id]);
          totalAnswers=Number(totals[0]?.total_answers)||0;
          await conn.commit();
        } catch(err) { await conn.rollback(); throw err; } finally { conn.release(); }
        return send(res,200,{ok:true,recorded,totalAnswers});
      }
      return send(res,404,{error:'APIが見つかりません。'});
    }
    if (req.method === 'GET' || req.method === 'HEAD') return staticFile(req,res,pathname);
    return send(res,405,{error:'この操作は利用できません。'},{Allow:'GET, HEAD'});
  } catch (error) {
    console.error('Request failed:', error?.message || 'unknown');
    const status = error?.message?.includes('大きすぎます') || error?.message?.includes('送信データ') ? 400 : 500;
    return send(res,status,{error:status===400?error.message:'通信に失敗しました。少し待ってからもう一度お試しください。'});
  }
});
await schema();
server.listen(port,'0.0.0.0',()=>console.log(`LEAP Study Desk listening on ${port}`));
