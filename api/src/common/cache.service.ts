import { Injectable } from '@nestjs/common';

type Entry = { value: unknown; expiresAt: number };
@Injectable()
export class CacheService {
  private readonly values = new Map<string, Entry>();
  get<T>(key: string): T | undefined {
    const entry = this.values.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) { this.values.delete(key); return undefined; }
    return entry.value as T;
  }
  set(key: string, value: unknown, ttlMs = 30_000): void {
    this.values.delete(key);
    while (this.values.size >= 100) {
      const first = this.values.keys().next().value;
      if (first === undefined) break;
      this.values.delete(first);
    }
    this.values.set(key, { value, expiresAt: Date.now() + ttlMs });
  }
  clearPrefix(prefix: string): void { for (const key of this.values.keys()) if (key.startsWith(prefix)) this.values.delete(key); }
}
