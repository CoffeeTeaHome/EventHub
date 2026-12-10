import 'reflect-metadata';
import 'dotenv/config';
import mongoose from 'mongoose';
import { PrismaClient } from '@prisma/client';
import { CategorySchema } from '../src/database/schemas';

const prisma = new PrismaClient();

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Для Prisma-примера требуется MONGODB_URI в api/.env');

  const connection = await mongoose.createConnection(uri).asPromise();
  try {
    const CategoryModel = connection.model('Category', CategorySchema);
    const [mongooseRows, prismaRows] = await Promise.all([
      CategoryModel.find({ active: true }).sort({ name: 1 }).limit(20).lean(),
      prisma.category.findMany({ where: { active: true }, take: 20, orderBy: { name: 'asc' } }),
    ]);

    const fromMongoose = mongooseRows.map((row) => ({
      id: row._id.toString(),
      name: row.name,
      parentId: row.parent_id?.toString() ?? null,
    }));
    const fromPrisma = prismaRows.map(
      (row: {
        id: string;
        name: string;
        parentId: string | null;
      }) => ({
        id: row.id,
        name: row.name,
        parentId: row.parentId,
      }),
    );

    console.log('\nMongoose:');
    console.table(fromMongoose);
    console.log('\nPrisma:');
    console.table(fromPrisma);

    const signature = (rows: typeof fromMongoose) => JSON.stringify(rows);
    if (signature(fromMongoose) !== signature(fromPrisma)) {
      throw new Error('Результаты чтения через Mongoose и Prisma различаются');
    }
    console.log('\nСравнение завершено: результаты совпадают. Скрипт выполняет только чтение.');
  } finally {
    await connection.close();
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
