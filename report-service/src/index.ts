import 'dotenv/config';
import express, { type RequestHandler } from 'express';
import { timingSafeEqual } from 'node:crypto';
const app = express();
app.use(express.json({ limit: '1mb' }));
const port = Number(process.env.PORT ?? 3002);
const internalKey = process.env.INTERNAL_KEY ?? '';
function authorized(value: string | undefined): boolean {
  if (!internalKey || !value) return false;
  const left = Buffer.from(value); const right = Buffer.from(internalKey);
  return left.length === right.length && timingSafeEqual(left, right);
}
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'eventhub-report-service' }));

const requireInternalKey: RequestHandler = (req, res, next) => {
  if (!authorized(req.header('x-internal-key'))) {
    res.status(401).json({ error: 'Unauthorized internal request' });
    return;
  }
  next();
};

app.post('/summary', requireInternalKey, (req, res) => {
  const facts = req.body?.facts;
  if (!Array.isArray(facts) || facts.length > 5000) return res.status(400).json({ error: 'facts must be an array with at most 5000 items' });
  const groups = new Map<string, { count: number; total: number }>();
  for (const fact of facts) {
    if (!fact || typeof fact.group !== 'string' || !fact.group.trim() || fact.group.length > 160 || typeof fact.value !== 'number' || !Number.isFinite(fact.value)) {
      return res.status(400).json({ error: 'Each fact requires a non-empty group (max 160 chars) and finite value:Number' });
    }
    const group = fact.group.trim();
    const current = groups.get(group) ?? { count: 0, total: 0 };
    const nextTotal = current.total + fact.value;
    if (!Number.isFinite(nextTotal)) return res.status(400).json({ error: 'The total value is outside the supported numeric range' });
    current.count += 1;
    current.total = nextTotal;
    groups.set(group, current);
  }
  return res.json({ items: [...groups.entries()].map(([group, value]) => ({ group, count: value.count, total: value.total, average: value.count ? value.total / value.count : 0 })) });
});
app.listen(port, () => console.log(`Report service listening on http://localhost:${port}`));
