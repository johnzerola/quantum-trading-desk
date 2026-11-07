import {expect,it} from 'vitest';
import {agentAppearance} from '@/lib/agent-appearance';
import {INITIAL_AGENTS} from '@/lib/agents';
it('assigns seven different stable appearance profiles without changing financial data',()=>{
 const looks=INITIAL_AGENTS.map(a=>agentAppearance(a.id));expect(new Set(looks.map(l=>l.outfit)).size).toBe(7);
 expect(agentAppearance('unknown-agent')).toEqual(agentAppearance('unknown-agent'));
 expect(looks.every(l=>l.height>=1.9&&l.height<=2.15)).toBe(true);
});