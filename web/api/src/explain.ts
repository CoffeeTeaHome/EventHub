import 'reflect-metadata';
import 'dotenv/config';
import mongoose, { Types } from 'mongoose';

/**
 * Воспроизводимый учебный эксперимент для explain():
 * 1) создаёт отдельную временную коллекцию из 1000 документов;
 * 2) измеряет запрос до индекса;
 * 3) создаёт составной индекс по тем же полям каталога;
 * 4) измеряет запрос после индекса;
 * 5) удаляет только временную коллекцию.
 * Рабочие коллекции EventHub не изменяются.
 */
async function main() {
  const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/eventhub_ready?replicaSet=eventhub-rs';
  await mongoose.connect(uri);

  const collectionName = 'eventhub_explain_demo';
  const collection = mongoose.connection.collection(collectionName);
  const categoryId = new Types.ObjectId();
  const now = new Date();

  try {
    await collection.drop().catch(() => undefined);
    const documents = Array.from({ length: 1000 }, (_, index) => ({
      status: index % 5 === 0 ? 'DRAFT' : 'PUBLISHED',
      categoryId: index % 4 === 0 ? categoryId : new Types.ObjectId(),
      startsAt: new Date(now.getTime() + index * 60_000),
      title: `Explain demo event ${index + 1}`,
      capacity: 20 + (index % 80),
    }));
    await collection.insertMany(documents);

    const filter = { status: 'PUBLISHED', categoryId, startsAt: { $gte: now } };
    const before = await collection.find(filter).sort({ startsAt: 1 }).explain('executionStats');
    await collection.createIndex({ status: 1, categoryId: 1, startsAt: 1 }, { name: 'ix_explain_catalog' });
    const after = await collection.find(filter).sort({ startsAt: 1 }).explain('executionStats');

    const stats = (explain: any) => ({
      nReturned: explain.executionStats?.nReturned ?? 0,
      totalKeysExamined: explain.executionStats?.totalKeysExamined ?? 0,
      totalDocsExamined: explain.executionStats?.totalDocsExamined ?? 0,
      winningPlan: explain.queryPlanner?.winningPlan?.queryPlan?.stage
        ?? explain.queryPlanner?.winningPlan?.stage
        ?? 'see full winningPlan in explain output',
    });

    console.log('\nEXPLAIN BEFORE INDEX');
    console.table(stats(before));
    console.log('\nEXPLAIN AFTER INDEX');
    console.table(stats(after));
    console.log('\nThe figures above are measured on the local MongoDB instance; no speedup is assumed.');
  } finally {
    await collection.drop().catch(() => undefined);
    await mongoose.disconnect();
  }
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect().catch(() => undefined);
  process.exitCode = 1;
});
