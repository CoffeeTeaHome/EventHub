import { csvSafeCell, fillPercent, isValidEventInterval, queueSortKey } from './domain';
describe('EventHub domain helpers', () => {
  it('calculates a capacity percentage', () => { expect(fillPercent(1, 4)).toBe(25); });
  it('returns zero for empty capacity', () => { expect(fillPercent(0, 0)).toBe(0); });
  it('accepts only a valid start-before-end interval', () => { expect(isValidEventInterval(new Date('2026-01-01T10:00:00Z'), new Date('2026-01-01T11:00:00Z'))).toBe(true); expect(isValidEventInterval(new Date('2026-01-01T11:00:00Z'), new Date('2026-01-01T10:00:00Z'))).toBe(false); });
  it('neutralizes spreadsheet formulas in CSV cells', () => { expect(csvSafeCell('=1+1')).toBe('"\'=1+1"'); });
  it('neutralizes spreadsheet formulas preceded by whitespace', () => { expect(csvSafeCell('  =1+1')).toBe("\"'  =1+1\""); });
  it('creates a deterministic FIFO sort key', () => { expect(queueSortKey(new Date('2026-01-01T00:00:00Z'), 'a')).toContain('|a'); });
});
