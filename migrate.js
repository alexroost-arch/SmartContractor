const fs   = require('fs');
const path = require('path');
require('dotenv').config();
const mariadb = require('mariadb');

// Andmebaasi ühenduse konfiguratsioon
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'salesman_ai',
  charset: 'utf8mb4'
};

let pool = null;

async function createConnection() {
  if (pool) return pool;

  try {
    // Ühenda ilma andmebaasi nimeta
    const configWithoutDb = { ...dbConfig };
    delete configWithoutDb.database;

    const connection = await mariadb.createConnection(configWithoutDb);

    // Loo andmebaas kui see ei eksisteeri
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
    await connection.query(`USE \`${dbConfig.database}\``);

    // Loo pool andmebaasiga
    pool = mariadb.createPool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      connectionLimit: 5,
      acquireTimeout: 30000,
      connectTimeout: 30000
    });

    await connection.end();
    return pool;
  } catch (error) {
    console.error('❌ Viga andmebaasiga ühendamisel:', error.message);
    throw error;
  }
}

async function ensureMigrationsTable() {
  const pool = await createConnection();
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       id VARCHAR(100) PRIMARY KEY,
       run_at DATETIME DEFAULT CURRENT_TIMESTAMP
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  );
}

async function getApplied() {
  const pool = await createConnection();
  const rows = await pool.query('SELECT id FROM schema_migrations');
  return new Set(rows.map(r => r.id));
}

async function markApplied(id) {
  const pool = await createConnection();
  await pool.query('INSERT INTO schema_migrations (id) VALUES (?)', [id]);
}

async function runMigrations() {
  await ensureMigrationsTable();
  const applied = await getApplied();
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir)
                   .filter(f => f.endsWith('.sql'))
                   .sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    console.log(`Applying migration: ${file}`);
    const raw = fs.readFileSync(path.join(dir, file), 'utf8');
    // Split file into individual SQL statements, stripping out comment lines
    const statements = raw
      .split(';')
      .map(stmt => stmt
        .split('\n')
        .filter(line => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
      )
      .filter(stmt => stmt.length);

    const pool = await createConnection();
    for (const stmt of statements) {
      await pool.query(stmt);
    }
    await markApplied(file);
  }
  console.log('Done migrations.');
  process.exit(0);
}

runMigrations().catch(err => {
  console.error(err);
  process.exit(1);
});