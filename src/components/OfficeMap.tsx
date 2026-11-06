import officeMap from "@/assets/office-map.jpg";
import { ROOMS, STATUS_LABEL, type Agent } from "@/lib/agents";

export function OfficeMap({ agents, selected, onSelect }: { agents: Agent[]; selected?: string; onSelect: (id: string) => void }) {
  return (
    <div className="relative aspect-[3/2] w-full overflow-hidden rounded-lg border">
      <img src={officeMap} alt="Escritório virtual dos agentes" width={1536} height={1024} className="pixelated absolute inset-0 h-full w-full object-cover" />
      {(["research", "trading", "risk", "meeting"] as const).map((r) => (
        <span
          key={r}
          className="absolute rounded bg-background/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-primary"
          style={{ left: `${ROOMS[r].x[0] - 4}%`, top: `${ROOMS[r].y[0] - 9}%` }}
        >
          {ROOMS[r].label}
        </span>
      ))}
      {agents.map((a) => {
        const sel = a.id === selected;
        return (
          <button
            key={a.id}
            onClick={() => onSelect(a.id)}
            className="group absolute flex flex-col items-center transition-all duration-[1800ms] ease-in-out"
            style={{ left: `${a.pos.x}%`, top: `${a.pos.y}%`, transform: "translate(-50%, -50%)" }}
          >
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full border-2 bg-card text-lg ${
                sel ? "border-primary glow-primary" : a.parentId ? "border-info" : "border-foreground/40"
              } ${a.status !== "idle" ? "animate-bob" : ""}`}
              style={{ position: "relative", left: "50%", top: "50%" }}
            >
              {a.emoji}
            </span>
            <span className="mt-1 whitespace-nowrap rounded bg-background/90 px-1.5 py-0.5 font-mono text-[10px]">
              {a.name} · <span className="text-primary">{STATUS_LABEL[a.status]}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
