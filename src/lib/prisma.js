const { PrismaClient } = require('@prisma/client');

// Singleton pattern agar tidak membuat banyak koneksi saat hot-reload (dev)
const globalForPrisma = globalThis;

const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = prisma;
