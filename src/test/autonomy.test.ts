import { describe, it, expect } from 'vitest';
import { decide, initialMind } from '@/lib/autonomy';
import { detectQuality } from '@/lib/performance';
import type { Agent } from '@/lib/agents';
const a: Agent = { id: 'x', name: 'X', role: '', emoji: '', status: 'researching', task: '', hits: 0, misses: 0, pos: { x: 20, y: 20 } };
describe('autonomy', () => {
  it('operating agents keep working at the computer', () => expect(decide(a, { ...initialMind(), energy: 0 }, 0, true, () => 0).activity).toBe('work'));
  it('tired agents go rest or get coffee', () => expect(['rest', 'coffee']).toContain(decide(a, { energy: 0.2, social: 0, activity: 'work', until: 0 }, 1, false, () => 0.1).activity));
  it('keeps the current activity until its time ends', () => expect(decide(a, { energy: 0, social: 0, activity: 'chat', until: 100 }, 50, false, () => 0).activity).toBe('chat'));
});
describe('economy mode', () => {
  it('weak devices start economical', () => expect(detectQuality({ cores: 4 })).toBe('eco'));
  it('low battery starts economical', () => expect(detectQuality({ cores: 16, batteryLow: true })).toBe('eco'));
  it('strong devices start balanced', () => expect(detectQuality({ cores: 12, memory: 16 })).toBe('balanced'));
});
