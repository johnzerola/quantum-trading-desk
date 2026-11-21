import { createContext, useContext, type ReactNode } from "react";
import { useAgents } from "@/lib/backend";
import { usePaperBot } from '@/hooks/use-paper-bot';

type Ctx = ReturnType<typeof useAgents> & { bot: ReturnType<typeof usePaperBot> };
const AgentsCtx = createContext<Ctx | null>(null);

export function AgentsProvider({ children }: { children: ReactNode }) {
  const value = useAgents();
  const bot = usePaperBot(value);
  return <AgentsCtx.Provider value={{ ...value, bot }}>{children}</AgentsCtx.Provider>;
}

export function useAgentsCtx() {
  const c = useContext(AgentsCtx);
  if (!c) throw new Error("useAgentsCtx fora do provider");
  return c;
}
