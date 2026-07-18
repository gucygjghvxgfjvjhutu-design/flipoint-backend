const express = require('express');
const prisma = require('../lib/prisma');
const { optionalAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const SPECIES_MAP = {
  Penyu: 'PENYU',
  Paus: 'PAUS',
  'Lumba-lumba': 'LUMBA_LUMBA',
  'Tidak Tahu': 'TIDAK_TAHU',
  PENYU: 'PENYU',
  PAUS: 'PAUS',
  LUMBA_LUMBA: 'LUMBA_LUMBA',
  TIDAK_TAHU: 'TIDAK_TAHU'
};

const CONDITION_MAP = {
  Hidup: 'HIDUP',
  Terluka: 'TERLUKA',
  Mati: 'MATI',
  HIDUP: 'HIDUP',
  TERLUKA: 'TERLUKA',
  MATI: 'MATI'
};

const SIZE_MAP = {
  Kecil: 'KECIL',
  Sedang: 'SEDANG',
  Besar: 'BESAR',
  KECIL: 'KECIL',
  SEDANG: 'SEDANG',
  BESAR: 'BESAR'
};

const POINTS_BY_STATUS_COMPLETION = 50;

// POST /api/reports
// Bisa dipakai tanpa login (laporan anonim) atau dengan token (poin otomatis tersimpan ke akun)
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { species, condition, size, color, notes, latitude, longitude, beachName, photo, video } = req.body;

    const speciesEnum = SPECIES_MAP[species] || 'TIDAK_TAHU';
    const conditionEnum = condition ? CONDITION_MAP[condition] : undefined;
    const sizeEnum = size ? SIZE_MAP[size] : undefined;

    const userId = req.auth && req.auth.role === 'user' ? req.auth.sub : null;

    const report = await prisma.report.create({
      data: {
        userId,
        species: speciesEnum,
        condition: conditionEnum,
        size: sizeEnum,
        color,
        notes,
        latitude: latitude ? Number(latitude) : null,
        longitude: longitude ? Number(longitude) : null,
        beachName,
        photoUrl: photo || null,
        videoUrl: video || null,
        status: 'RECEIVED',
        statusHistory: {
          create: { status: 'RECEIVED', note: 'Laporan diterima dari aplikasi.' }
        }
      },
      include: { statusHistory: true }
    });

    return res.status(201).json({ report });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Gagal menyimpan laporan.' });
  }
});

// GET /api/reports — daftar laporan (untuk Admin Dashboard)
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { status, species, limit = 50 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (species) where.species = species;

    const reports = await prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Number(limit),
      include: { user: { select: { fullName: true, whatsapp: true } } }
    });

    return res.json({ reports });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Gagal mengambil daftar laporan.' });
  }
});

// GET /api/reports/:id — detail + histori status (untuk progress tracking di frontend)
router.get('/:id', async (req, res) => {
  try {
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      include: {
        statusHistory: { orderBy: { changedAt: 'asc' } },
        user: { select: { fullName: true } }
      }
    });
    if (!report) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
    return res.json({ report });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Gagal mengambil detail laporan.' });
  }
});

// PATCH /api/reports/:id/status — admin verifikasi / update status
// Body: { status: "VERIFIED" | "DISPATCHED" | "COMPLETED" | "REJECTED" | ..., note?, assignedVolunteerId? }
router.patch('/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status, note, assignedVolunteerId } = req.body;
    const validStatuses = [
      'RECEIVED', 'AI_VERIFICATION', 'VERIFIED', 'DISPATCHED',
      'REWARD_PENDING', 'COMPLETED', 'REJECTED'
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Status tidak valid.' });
    }

    const existing = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    const data = { status };
    if (assignedVolunteerId) data.assignedVolunteerId = assignedVolunteerId;

    // Jika laporan diselesaikan dan pelapor teridentifikasi (bukan anonim), berikan poin
    if (status === 'COMPLETED' && existing.userId && existing.pointsAwarded === 0) {
      data.pointsAwarded = POINTS_BY_STATUS_COMPLETION;
    }

    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: {
        ...data,
        statusHistory: { create: { status, note: note || null } }
      },
      include: { statusHistory: true }
    });

    if (status === 'COMPLETED' && existing.userId && existing.pointsAwarded === 0) {
      const user = await prisma.user.update({
        where: { id: existing.userId },
        data: { points: { increment: POINTS_BY_STATUS_COMPLETION } }
      });
      await recalculateLevel(user.id, user.points);
    }

    return res.json({ report });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Gagal memperbarui status laporan.' });
  }
});

async function recalculateLevel(userId, points) {
  let level = 'BRONZE';
  if (points >= 700) level = 'PLATINUM';
  else if (points >= 300) level = 'GOLD';
  else if (points >= 100) level = 'SILVER';

  await prisma.user.update({ where: { id: userId }, data: { level } });
}

module.exports = router;
