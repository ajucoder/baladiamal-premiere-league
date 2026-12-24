/**
 * Baladiamal Premiere League (BPL) - Prisma Seed Script (PostgreSQL / Supabase)
 * Run when using PostgreSQL mode: npx tsx database/prisma/seed.ts
 */
import bcrypt from 'bcryptjs';

async function main() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  console.log('Seeding BPL PostgreSQL database via Prisma...');

  const roles = [
    { name: 'SUPER_ADMIN', description: 'Full platform control' },
    { name: 'ADMIN', description: 'League operations management' },
    { name: 'SCORER', description: 'Update assigned match scores' },
    { name: 'EDITOR', description: 'Manage news and media gallery' },
    { name: 'VIEWER', description: 'Public spectator account' },
  ] as const;

  for (const r of roles) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });
  const hash = await bcrypt.hash('Admin@BPL2027', 10);

  await prisma.user.upsert({
    where: { email: 'admin@bplcricket.com' },
    update: {},
    create: {
      email: 'admin@bplcricket.com',
      passwordHash: hash,
      fullName: 'BPL Commissioner',
      roleId: adminRole.id,
    },
  });

  console.log('Prisma seed completed successfully.');
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
