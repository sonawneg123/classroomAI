const { customAlphabet } = require('nanoid');

// Unambiguous alphabet — no 0/O or 1/I/L mix-ups when students type the code
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const generate = customAlphabet(ALPHABET, 8);

/**
 * Generates an 8-character classroom join code, e.g. "K7P2QXNB",
 * retrying until it's unique in the classrooms table.
 */
async function generateClassCode(pool) {
  let code;
  let exists = true;
  while (exists) {
    code = generate();
    const [rows] = await pool.query('SELECT id FROM classrooms WHERE class_code = ?', [code]);
    exists = rows.length > 0;
  }
  return code;
}

module.exports = { generateClassCode };
