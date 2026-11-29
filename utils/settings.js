/**
 * Fetch an effective setting value for a given key and user.
 * Looks for a user-specific override (scope=USER, user_id), then a default USER scope (scope=USER, user_id IS NULL),
 * then a system default (scope=SYSTEM). Returns null if not found.
 *
 * @param {string} key the setting key
 * @param {?number} userId the current user's ID (nullable for system contexts)
 * @returns {Promise<string|null>} the setting value as UTF-8 string, or null if not defined
 */
async function getSettingValue(key, userId) {
  const rows = await db.query(
    "SELECT value, scope, user_id FROM settings"
    + " WHERE `key` = ?"
    + " AND ((scope = 'USER' AND (user_id = ? OR user_id IS NULL))"
    + " OR scope = 'SYSTEM')",
    [key, userId]
  );
  if (!rows.length) {
    return null;
  }
  const row = rows.find(r => r.scope === 'USER' && r.user_id === userId)
             || rows.find(r => r.scope === 'USER' && r.user_id === null)
             || rows.find(r => r.scope === 'SYSTEM');
  let val = row.value;
  if (Buffer.isBuffer(val)) {
    val = val.toString('utf-8');
  } else {
    val = String(val);
  }
  return val;
}

// require db after function declaration to avoid circular load timing
const db = require('../db');

module.exports = { getSettingValue };