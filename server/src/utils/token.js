const crypto = require('crypto');

function generateInviteToken() {
  return 'WT-' + crypto.randomBytes(32).toString('hex').toUpperCase();
}

function generateSessionId() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function generatePasswordResetToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
  };
}

module.exports = {
  generateInviteToken,
  generateSessionId,
  hashToken,
  generatePasswordResetToken,
};
