const sql = require('mssql');
require('dotenv').config();

let pool;

async function getPool() {
  try {
    const config = {
      server: process.env.DB_SERVER,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      port: 1433,
      options: {
        encrypt: false,
        trustServerCertificate: true
      },
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
      }
    };

    if (!pool) {
      pool = await sql.connect(config);
      console.log('[Capstone] ✅ SQL Server connected');
    }

    return pool;

  } catch (err) {
    console.error('[Capstone] ❌ DB connection error:', err.message);
    pool = null;
    throw err;
  }
}

async function closePool() {
  if (pool) {
    await pool.close();
    pool = null;
    console.log('[Capstone] 🔌 DB connection closed');
  }
}

module.exports = {
  getPool,
  closePool,
  sql
};
