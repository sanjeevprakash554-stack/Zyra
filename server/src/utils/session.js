const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const ENV = require('../config/env');
const { generateSessionId } = require('./token');

function parseDurationMs(expiresIn = '7d') {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn)) {
    return expiresIn * 1000;
  }
  const match = String(expiresIn).trim().match(/^(\d+)\s*([smhd])$/i);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return amount * multipliers[unit];
}

function extractClientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim().slice(0, 64);
  return req?.ip ? String(req.ip).slice(0, 64) : null;
}

function extractUserAgent(req) {
  const ua = req?.headers?.['user-agent'];
  return ua ? String(ua).slice(0, 255) : null;
}

async function createUserSession(user, req = null, client = prisma) {
  const sessionId = generateSessionId();
  const ttlMs = parseDurationMs(ENV.JWT_EXPIRES_IN);
  const expiresAt = new Date(Date.now() + ttlMs);

  const session = await client.userSession.create({
    data: {
      sessionId,
      userId: user.id,
      userAgent: extractUserAgent(req),
      ipAddress: extractClientIp(req),
      expiresAt,
    },
    select: {
      id: true,
      sessionId: true,
      userId: true,
      userAgent: true,
      ipAddress: true,
      expiresAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      sid: sessionId,
    },
    ENV.JWT_SECRET,
    { expiresIn: ENV.JWT_EXPIRES_IN }
  );

  return { token, session };
}

async function revokeSessionById(sessionId, revokedBy = null, client = prisma) {
  const cleanSid = String(sessionId || '').trim();
  if (!cleanSid) return { count: 0 };
  return client.userSession.updateMany({
    where: { sessionId: cleanSid, revokedAt: null },
    data: { revokedAt: new Date(), revokedBy: revokedBy ?? null },
  });
}

async function revokeAllUserSessions(userId, revokedBy = null, client = prisma) {
  const numericId = Number(userId);
  if (!Number.isInteger(numericId) || numericId <= 0) return { count: 0 };
  return client.userSession.updateMany({
    where: { userId: numericId, revokedAt: null },
    data: { revokedAt: new Date(), revokedBy: revokedBy ?? null },
  });
}

module.exports = {
  parseDurationMs,
  createUserSession,
  revokeSessionById,
  revokeAllUserSessions,
};
