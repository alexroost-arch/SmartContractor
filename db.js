/**
 * ⚠️  IMPORTANT: DATABASE MANAGEMENT POLICY  ⚠️
 *
 * 🚫 DO NOT ADD ANY MIGRATION CODE TO THIS FILE! 🚫
 *
 * This file is ONLY for database connection management.
 * All database schema changes MUST be done through migration files in the /migrations/ directory.
 *
 * ❌ DO NOT ADD:
 * - CREATE TABLE statements
 * - ALTER TABLE statements
 * - ADD COLUMN statements
 * - DROP COLUMN statements
 * - ADD CONSTRAINT statements
 * - DROP CONSTRAINT statements
 * - Any other schema modification SQL
 *
 * ✅ ONLY ALLOWED:
 * - Database connection pool configuration
 * - Query wrapper functions
 * - Connection management utilities
 *
 * 📁 All migrations go in: /migrations/ directory
 * 🔧 Use migrate.js to run migrations
 *
 * This policy prevents:
 * - Duplicate constraint creation
 * - Schema conflicts
 * - Migration code running on every app startup
 * - Database inconsistency issues
 */

const mariadb = require('mariadb');
const {
  // Use IPv4 loopback as default to avoid IPv6 resolution issues
  DB_HOST = '127.0.0.1',
  DB_PORT = '3306',
  DB_USER = 'root',
  DB_PASSWORD = '',
  DB_NAME = 'mydatabase',
  DB_CONN_LIMIT = '5'
} = process.env;

// Configure MariaDB connection pool
const pool = mariadb.createPool({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  connectionLimit: Number(DB_CONN_LIMIT),
  acquireTimeout: 30000,
  connectTimeout: 30000
});

// Wrap pool.query to convert BigInt fields to string for JSON serialization
{
  const origQuery = pool.query.bind(pool);
  pool.query = async function(sql, params) {
    const result = await origQuery(sql, params);
    // Convert BigInt values
    function convert(obj) {
      for (const k in obj) {
        if (typeof obj[k] === 'bigint') {
          obj[k] = obj[k].toString();
        }
      }
      return obj;
    }
    if (Array.isArray(result)) {
      return result.map(row => convert(row));
    } else if (result && typeof result === 'object') {
      return convert(result);
    }
    return result;
  };
}

module.exports = pool;