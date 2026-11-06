import { createContext, useContext, type ReactNode } from "react";
import { useAgents } from "@/lib/backend";

type Ctx = ReturnType<typeof useAgents>;
const AgentsCtx = createContext<Ctx | null>(null);

export function AgentsProvider({ children }: { children: ReactNode }) {
  const value = useAgents();
  return <AgentsCtx.Provider value={value}>{children}</AgentsCtx.Provider>;
}

export function useAgentsCtx() {
  const c = useContext(AgentsCtx);
  if (!c) throw new Error("useAgentsCtx fora do provider");
  return c;
}
