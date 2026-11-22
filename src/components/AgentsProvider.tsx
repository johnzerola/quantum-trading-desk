import { createContext, useContext, type Context, type ReactNode } from "react";
import { useAgents } from "@/lib/backend";
import { usePaperBot } from '@/hooks/use-paper-bot';
import { useStrategyLibrary } from '@/hooks/use-strategies';

type Ctx = ReturnType<typeof useAgents> & { bot: ReturnType<typeof usePaperBot>; strategyLibrary: ReturnType<typeof useStrategyLibrary> };
// Singleton so hot reloads of this module (or its hooks) keep the same context identity as the mounted provider.
const ctxHolder = globalThis as typeof globalThis & { __agentsCtx?: Context<Ctx | null> };
const AgentsCtx = ctxHolder.__agentsCtx ??= createContext<Ctx | null>(null);

export function AgentsProvider({ children }: { children: ReactNode }) {
  const value = useAgents();
  const strategyLibrary = useStrategyLibrary();
  const bot = usePaperBot(value, strategyLibrary);
  return <AgentsCtx.Provider value={{ ...value, bot, strategyLibrary }}>{children}</AgentsCtx.Provider>;
}

export function useAgentsCtx() {
  const c = useContext(AgentsCtx);
  if (!c) throw new Error("useAgentsCtx fora do provider");
  return c;
}
