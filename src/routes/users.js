const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/me — profil user yang sedang login
router.get('/me', requireAuth, async (req, res) => {
  try {
    if (req.auth.role !== 'user') return res.status(403).json({ error: 'Bukan akun pengguna.' });

    const user = await prisma.user.findUnique({
      where: { id: req.auth.sub },
      include: {
        reports: { orderBy: { createdAt: 'desc' }, take: 10 },
        achievements: { include: { achievement: true } }
      }
    });
    if (!user) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });

    const { passwordHash, ...safeUser } = user;
    return res.json({ user: safeUser });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Gagal mengambil profil.' });
  }
});

// GET /api/users/leaderboard?limit=10
router.get('/leaderboard', async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const users = await prisma.user.findMany({
      orderBy: { points: 'desc' },
      take: limit,
      select: { id: true, fullName: true, points: true, level: true }
    });
    return res.json({ leaderboard: users });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Gagal mengambil leaderboard.' });
  }
});

module.exports = router;
