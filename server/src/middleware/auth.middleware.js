const jwt = require('jsonwebtoken');
const ENV = require('../config/env');
const prisma = require('../config/db');

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, ENV.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  if (!decoded?.id || !decoded?.sid) {
    return res.status(401).json({ error: 'Session is invalid or outdated. Please sign in again.' });
  }

  let session;
  try {
    session = await prisma.userSession.findUnique({
      where: { sessionId: String(decoded.sid) },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            fullName: true,
            employmentStatus: true,
          },
        },
      },
    });
  } catch {
    // Fail closed — never allow access when session store cannot be verified.
    return res.status(503).json({ error: 'Authentication service unavailable' });
  }

  if (!session || session.userId !== Number(decoded.id)) {
    return res.status(401).json({ error: 'Session not found. Please sign in again.' });
  }

  if (session.revokedAt) {
    return res.status(401).json({ error: 'Session has been revoked. Please sign in again.' });
  }

  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    return res.status(401).json({ error: 'Session has expired. Please sign in again.' });
  }

  if (!session.user) {
    return res.status(401).json({ error: 'Account no longer exists' });
  }

  if (session.user.employmentStatus === 'exited') {
    return res.status(403).json({ error: 'Account has been deactivated' });
  }

  req.user = {
    id: session.user.id,
    email: session.user.email,
    role: session.user.role,
    fullName: session.user.fullName,
    sid: session.sessionId,
  };
  req.session = {
    id: session.id,
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
    createdAt: session.createdAt,
  };
  return next();
}

module.exports = authMiddleware;
