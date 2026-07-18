const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../lib/prisma');
const { signUserToken, signAdminToken } = require('../middleware/auth');

const router = express.Router();

const GENDER_MAP = {
  L: 'LAKI_LAKI',
  P: 'PEREMPUAN',
  R: 'TIDAK_DISEBUTKAN',
  LAKI_LAKI: 'LAKI_LAKI',
  PEREMPUAN: 'PEREMPUAN',
  TIDAK_DISEBUTKAN: 'TIDAK_DISEBUTKAN'
};

// POST /api/auth/register
// Body wajib: fullName, whatsapp, email, origin, age, gender, password
router.post('/register', async (req, res) => {
  try {
    const { fullName, whatsapp, email, origin, age, gender, password } = req.body;

    const required = { fullName, whatsapp, email, origin, age, gender, password };
    const missing = Object.entries(required)
      .filter(([, v]) => v === undefined || v === null || v === '')
      .map(([k]) => k);

    if (missing.length > 0) {
      return res.status(400).json({ error: `Field wajib belum diisi: ${missing.join(', ')}` });
    }

    const genderEnum = GENDER_MAP[gender];
    if (!genderEnum) {
      return res.status(400).json({ error: 'Jenis kelamin tidak valid.' });
    }

    const numericAge = Number(age);
    if (!Number.isFinite(numericAge) || numericAge < 13) {
      return res.status(400).json({ error: 'Umur minimal 13 tahun.' });
    }

    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password minimal 8 karakter.' });
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { whatsapp }] }
    });
    if (existing) {
      return res.status(409).json({ error: 'Email atau nomor WhatsApp sudah terdaftar.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        fullName,
        whatsapp,
        email,
        origin,
        age: numericAge,
        gender: genderEnum,
        passwordHash
      }
    });

    const token = signUserToken(user);
    return res.status(201).json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        level: user.level,
        points: user.points
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Terjadi kesalahan saat mendaftar.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email dan password wajib diisi.' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: 'Email atau password salah.' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Email atau password salah.' });

    const token = signUserToken(user);
    return res.json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        level: user.level,
        points: user.points
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Terjadi kesalahan saat login.' });
  }
});

// POST /api/auth/admin-login (staf TCEC)
router.post('/admin-login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email dan password wajib diisi.' });
    }

    const admin = await prisma.adminUser.findUnique({ where: { email } });
    if (!admin) return res.status(401).json({ error: 'Email atau password salah.' });

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Email atau password salah.' });

    const token = signAdminToken(admin);
    return res.json({
      token,
      admin: { id: admin.id, name: admin.name, role: admin.role }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Terjadi kesalahan saat login admin.' });
  }
});

module.exports = router;
