const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  // Admin/staf TCEC awal
  const adminPassword = await bcrypt.hash('admin12345', 10);
  await prisma.adminUser.upsert({
    where: { email: 'admin@tcec.flipoint.org' },
    update: {},
    create: {
      name: 'Admin TCEC Serangan',
      email: 'admin@tcec.flipoint.org',
      passwordHash: adminPassword,
      role: 'SUPERADMIN',
      specialty: 'Koordinator Konservasi'
    }
  });

  // Achievement dasar
  const achievements = [
    { code: 'FIRST_SCAN', title: 'First Scan', description: 'Melakukan scan QR pertama kali.' },
    { code: 'FIRST_REPORT', title: 'First Report', description: 'Mengirim laporan pertama.' },
    { code: 'QUIZ_MASTER', title: 'Quiz Master', description: 'Menyelesaikan 10 kuis dengan benar.' },
    { code: 'MARINE_GUARDIAN', title: 'Marine Guardian', description: 'Mencapai level Platinum.' },
    { code: 'TOP_VOLUNTEER', title: 'Top Volunteer', description: 'Masuk 10 besar leaderboard bulanan.' }
  ];
  for (const a of achievements) {
    await prisma.achievement.upsert({ where: { code: a.code }, update: {}, create: a });
  }

  // Contoh titik QR
  await prisma.qRLocation.upsert({
    where: { code: 'SERANGAN-01' },
    update: {},
    create: {
      beachName: 'Pantai Serangan',
      latitude: -8.7231,
      longitude: 115.2346,
      code: 'SERANGAN-01'
    }
  });

  console.log('Seed selesai.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
