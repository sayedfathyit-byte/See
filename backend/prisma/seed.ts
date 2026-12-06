import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const zones = [
    { id: 'zone-general', nameAr: 'غرف عامة', nameEn: 'General', icon: '🌐', flagCode: 'un', displayOrder: 1 },
    { id: 'zone-sa', nameAr: 'السعودية', nameEn: 'Saudi Arabia', flagCode: 'sa', displayOrder: 2 },
    { id: 'zone-eg', nameAr: 'مصر', nameEn: 'Egypt', flagCode: 'eg', displayOrder: 3 },
    { id: 'zone-ae', nameAr: 'الإمارات', nameEn: 'UAE', flagCode: 'ae', displayOrder: 4 },
    { id: 'zone-kw', nameAr: 'الكويت', nameEn: 'Kuwait', flagCode: 'kw', displayOrder: 5 },
    { id: 'zone-iq', nameAr: 'العراق', nameEn: 'Iraq', flagCode: 'iq', displayOrder: 6 },
    { id: 'zone-jo', nameAr: 'الأردن', nameEn: 'Jordan', flagCode: 'jo', displayOrder: 7 },
    { id: 'zone-ma', nameAr: 'المغرب', nameEn: 'Morocco', flagCode: 'ma', displayOrder: 8 },
  ];

  for (const z of zones) {
    await prisma.zone.upsert({ where: { id: z.id }, update: z, create: z });
  }

  const plans = [
    { id: 'SILVER', nameAr: 'فضية', nameEn: 'Silver', capacity: 40 },
    { id: 'GOLD', nameAr: 'ذهبية', nameEn: 'Gold', capacity: 70 },
    { id: 'FEATURED', nameAr: 'مميزة', nameEn: 'Featured', capacity: 500 },
  ];

  for (const p of plans) {
    await prisma.roomPlan.upsert({ where: { id: p.id }, update: p, create: p });
  }

  const initialPassword = process.env.SEED_ADMIN_PASSWORD;
  if (initialPassword && initialPassword.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters');
  }
  let admin = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (admin) {
    const isLegacyDefault = await bcrypt.compare('Admin@2024', admin.passwordHash);
    if (isLegacyDefault && !initialPassword) {
      throw new Error('The existing admin still uses the old default password; set SEED_ADMIN_PASSWORD and run the seed again');
    }
    admin = await prisma.user.update({
      where: { id: admin.id },
      data: {
        globalRole: 'SUPER_ADMIN',
        nameBadge: 'ROYAL',
        ...(isLegacyDefault ? { passwordHash: await bcrypt.hash(initialPassword!, 12) } : {}),
      },
    });
  } else {
    if (!initialPassword || initialPassword.length < 12) {
      throw new Error('Set SEED_ADMIN_PASSWORD to a unique value of at least 12 characters before seeding a fresh database');
    }
    admin = await prisma.user.create({
      data: {
        username: 'admin',
        displayName: 'إدارة الشات',
        passwordHash: await bcrypt.hash(initialPassword, 12),
        globalRole: 'SUPER_ADMIN',
        nameBadge: 'ROYAL',
        countryCode: 'SA',
      },
    });
  }

  const existingRoom = await prisma.room.findFirst();
  if (!existingRoom) {
    await prisma.room.create({
      data: {
        title: 'الغرفة الرئيسية - SEEChat',
        topic: 'أهلاً بكم في منصة SEEChat',
        zoneId: 'zone-general',
        planId: 'FEATURED',
        ownerUserId: admin.id,
        capacity: 500,
        isFeatured: true,
        welcomeMessage: 'أهلاً وسهلاً بالجميع! نتمنى لكم وقتاً ممتعاً.',
      },
    });
  }

  // Seed gifts
  const gifts = [
    { nameAr: 'وردة', category: 'classic', price: 10, iconUrl: '🌹', durationMs: 1500 },
    { nameAr: 'قهوة', category: 'classic', price: 20, iconUrl: '☕', durationMs: 1500 },
    { nameAr: 'قلب', category: 'classic', price: 30, iconUrl: '❤️', durationMs: 1500 },
    { nameAr: 'تاج', category: 'premium', price: 100, iconUrl: '👑', durationMs: 2500 },
    { nameAr: 'خاتم', category: 'premium', price: 200, iconUrl: '💍', durationMs: 2500 },
    { nameAr: 'باقة ورد', category: 'premium', price: 300, iconUrl: '💐', durationMs: 2500 },
    { nameAr: 'قصر', category: 'vip', price: 1000, iconUrl: '🏰', durationMs: 4000 },
    { nameAr: 'سيارة فاخرة', category: 'vip', price: 2000, iconUrl: '🏎️', durationMs: 4000 },
    { nameAr: 'صاروخ', category: 'vip', price: 5000, iconUrl: '🚀', durationMs: 4000 },
    { nameAr: 'تنين', category: 'vip', price: 10000, iconUrl: '🐉', durationMs: 5000 },
  ];
  for (const g of gifts) {
    const exists = await prisma.gift.findFirst({ where: { nameAr: g.nameAr } });
    if (!exists) await prisma.gift.create({ data: g });
  }

  console.log('Seed completed successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
