import { createContext, useContext, type ReactNode } from "react";
import { useAgents } from "@/lib/backend";
import { usePaperBot } from '@/hooks/use-paper-bot';
import { useStrategyLibrary } from '@/hooks/use-strategies';

type Ctx = ReturnType<typeof useAgents> & { bot: ReturnType<typeof usePaperBot>; strategyLibrary: ReturnType<typeof useStrategyLibrary> };
const AgentsCtx = createContext<Ctx | null>(null);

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
