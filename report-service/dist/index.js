"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const node_crypto_1 = require("node:crypto");
const app = (0, express_1.default)();
app.use(express_1.default.json({ limit: '1mb' }));
const port = Number(process.env.PORT ?? 3002);
const internalKey = process.env.INTERNAL_KEY ?? '';
function authorized(value) {
    if (!internalKey || !value)
        return false;
    const left = Buffer.from(value);
    const right = Buffer.from(internalKey);
    return left.length === right.length && (0, node_crypto_1.timingSafeEqual)(left, right);
}
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'eventhub-report-service' }));
const requireInternalKey = (req, res, next) => {
    if (!authorized(req.header('x-internal-key'))) {
        res.status(401).json({ error: 'Unauthorized internal request' });
        return;
    }
    next();
};
app.post('/summary', requireInternalKey, (req, res) => {
    const facts = req.body?.facts;
    if (!Array.isArray(facts) || facts.length > 5000)
        return res.status(400).json({ error: 'facts must be an array with at most 5000 items' });
    const groups = new Map();
    for (const fact of facts) {
        if (!fact || typeof fact.group !== 'string' || !fact.group.trim() || fact.group.length > 160 || typeof fact.value !== 'number' || !Number.isFinite(fact.value)) {
            return res.status(400).json({ error: 'Each fact requires a non-empty group (max 160 chars) and finite value:Number' });
        }
        const group = fact.group.trim();
        const current = groups.get(group) ?? { count: 0, total: 0 };
        const nextTotal = current.total + fact.value;
        if (!Number.isFinite(nextTotal))
            return res.status(400).json({ error: 'The total value is outside the supported numeric range' });
        current.count += 1;
        current.total = nextTotal;
        groups.set(group, current);
    }
    return res.json({ items: [...groups.entries()].map(([group, value]) => ({ group, count: value.count, total: value.total, average: value.count ? value.total / value.count : 0 })) });
});
app.listen(port, () => console.log(`Report service listening on http://localhost:${port}`));
