/* Copy the existing SQLite state into an empty MySQL database. SQLite is never modified. */
const { DatabaseSync } = require('node:sqlite');
const mysql = require('mysql2/promise');
const path = require('node:path');
const fs = require('node:fs');

async function main() {
  const source = process.env.OPS_DB_PATH ? path.resolve(process.env.OPS_DB_PATH) : path.join(__dirname, 'data', 'ops-report.db');
  if (!fs.existsSync(source)) throw new Error('Database SQLite tidak ditemukan; migrasi dibatalkan.');
  const name = process.env.OPS_MYSQL_DATABASE || 'ops_report';
  if (!/^[a-zA-Z0-9_]+$/.test(name)) throw new Error('Nama database hanya boleh berisi huruf, angka, dan garis bawah.');
  const sqlite = new DatabaseSync(source, { readOnly:true });
  const app = sqlite.prepare('SELECT payload,updated_at FROM app_state WHERE id=1').get();
  if (!app) throw new Error('Database SQLite belum berisi data aplikasi; migrasi dibatalkan.');
  JSON.parse(app.payload);
  const hasInternet = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='internet_state'").get();
  const internet = hasInternet ? sqlite.prepare('SELECT payload,updated_at FROM internet_state WHERE id=1').get() : null;
  if (internet) JSON.parse(internet.payload);
  const connection = await mysql.createConnection({host:process.env.OPS_MYSQL_HOST || '127.0.0.1',port:Number(process.env.OPS_MYSQL_PORT || 3306),user:process.env.OPS_MYSQL_USER || 'root',password:process.env.OPS_MYSQL_PASSWORD || '',charset:'utf8mb4'});
  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.changeUser({database:name});
    for (const table of ['app_state','internet_state']) await connection.query(`CREATE TABLE IF NOT EXISTS ${table} (id INT PRIMARY KEY,payload LONGTEXT NOT NULL,updated_at VARCHAR(40) NOT NULL)`);
    await connection.beginTransaction();
    const [[appCount]] = await connection.query('SELECT COUNT(*) AS total FROM app_state');
    const [[internetCount]] = await connection.query('SELECT COUNT(*) AS total FROM internet_state');
    if (appCount.total || internetCount.total) throw new Error('Database MySQL tujuan sudah berisi data. Migrasi dibatalkan agar data tidak tertimpa.');
    await connection.execute('INSERT INTO app_state (id,payload,updated_at) VALUES (1,?,?)',[app.payload,app.updated_at]);
    if (internet) await connection.execute('INSERT INTO internet_state (id,payload,updated_at) VALUES (1,?,?)',[internet.payload,internet.updated_at]);
    const [[check]] = await connection.query('SELECT payload FROM app_state WHERE id=1');
    if (check.payload !== app.payload) throw new Error('Verifikasi salinan gagal; migrasi dibatalkan.');
    if (internet) { const [[checkInternet]] = await connection.query('SELECT payload FROM internet_state WHERE id=1'); if (checkInternet.payload !== internet.payload) throw new Error('Verifikasi data Internet gagal; migrasi dibatalkan.'); }
    await connection.commit();
    console.log(`Migrasi berhasil ke database ${name}. Database SQLite asli tetap ada.`);
  } catch (error) { await connection.rollback(); throw error; }
  finally { sqlite.close(); await connection.end(); }
}
main().catch(error=>{console.error(`Migrasi gagal: ${error.message}`);process.exitCode=1;});
