const crypto = require('crypto');

function generateInviteToken() {
  return 'WT-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

module.exports = { generateInviteToken };
