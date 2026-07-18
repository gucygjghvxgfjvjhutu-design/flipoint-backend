const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

function signUserToken(user) {
  return jwt.sign({ sub: user.id, role: 'user' }, JWT_SECRET, { expiresIn: '7d' });
}

function signAdminToken(admin) {
  return jwt.sign({ sub: admin.id, role: 'admin', adminRole: admin.role }, JWT_SECRET, { expiresIn: '1d' });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token tidak ditemukan. Silakan login.' });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.auth = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token tidak valid atau kadaluarsa.' });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.auth.role !== 'admin') {
      return res.status(403).json({ error: 'Akses khusus staf TCEC.' });
    }
    next();
  });
}

// Middleware opsional: melanjutkan request walau tanpa token (untuk laporan anonim)
function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();
  try {
    req.auth = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    // token tidak valid, abaikan saja dan lanjutkan sebagai anonim
  }
  next();
}

module.exports = { signUserToken, signAdminToken, requireAuth, requireAdmin, optionalAuth };
