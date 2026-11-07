import { lazy, Suspense, useState, useEffect } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Coffee, Move, Pause, Play, Plus, Minus, Users, Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { randomPosIn, type Agent, type RoomId } from "@/lib/agents";
import { useAgentsCtx } from "./AgentsProvider";
import { usePrefs } from "./PrefsProvider";
import { QUALITY_LABEL, type Quality } from "@/lib/performance";
import { Bot, Gauge } from "lucide-react";
import { fetchTickers } from "@/lib/market";
import { useInViewOnce } from "@/hooks/use-in-view";
// Retry the chunk once if the first download fails, so the office doesn't hang on "Preparando".
const OfficeScene = lazy(() => import("./OfficeScene").catch(() => new Promise<typeof import("./OfficeScene")>((res, rej) => setTimeout(() => import("./OfficeScene").then(res, rej), 800))));

export function OfficeMap({ agents, selected, onSelect }: { agents: Agent[]; selected?: string; onSelect: (id: string) => void }) {
  const { moveAgent, operations } = useAgentsCtx();
  const [sceneRef, sceneReady] = useInViewOnce<HTMLDivElement>();
  const [prices,setPrices] = useState<Record<string,number>>({});
  useEffect(()=>{if(!operations.some(o=>o.status==='open'))return;let dead=false;const load=()=>fetchTickers().then(ts=>{if(!dead)setPrices(Object.fromEntries(ts.map(t=>[t.symbol,+t.lastPrice])))}).catch(()=>{});load();const timer=setInterval(load,15000);return()=>{dead=true;clearInterval(timer)};},[operations.length]);
  const { quality, setQuality, autonomous, setAutonomous, hideValues } = usePrefs();
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [zoom, setZoom] = useState(0);
  const send = (room: RoomId) => { if (selected) setAutonomous(false); if (selected) moveAgent(selected, randomPosIn(room), room); };
  return <section className="office-workspace">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
      <div><h1 className="text-xl font-semibold tracking-tight">Escritório</h1><p className="text-xs text-muted-foreground">{autonomous ? "Agentes circulando por conta própria" : "Você controla os agentes"}</p></div>
      <div className="flex flex-wrap items-center gap-1">
        <div className="segmented" role="radiogroup" aria-label="Qualidade de renderização"><Gauge className="mx-1 size-4 text-muted-foreground" />{(["eco","balanced","high"] as Quality[]).map(q=><button key={q} role="radio" aria-checked={quality===q} data-active={quality===q} onClick={()=>setQuality(q)}>{QUALITY_LABEL[q]}</button>)}</div>
        <Button size="sm" variant={autonomous ? "default" : "outline"} onClick={() => setAutonomous(!autonomous)} aria-pressed={autonomous}><Bot />{autonomous ? "Autônomo" : "Manual"}</Button>
        <Button size="icon" variant={paused ? "secondary" : "ghost"} onClick={() => setPaused(!paused)} aria-label={paused ? "Retomar movimento" : "Pausar movimento"} title={paused ? "Retomar movimento" : "Pausar movimento"}>{paused ? <Play /> : <Pause />}</Button>
        <Button size="icon" variant="ghost" onClick={() => setZoom(zoom-1)} aria-label="Afastar câmera" title="Afastar câmera"><Minus /></Button>
        <Button size="icon" variant="ghost" onClick={() => setZoom(zoom+1)} aria-label="Aproximar câmera" title="Aproximar câmera"><Plus /></Button>
        <Button size="sm" variant={moving ? "default" : "outline"} disabled={!selected} onClick={() => setMoving(!moving)}><Move />{moving ? "Escolha o destino" : "Mover agente"}</Button>
      </div>
    </div>
    <div className="relative">
      <div ref={sceneRef}>{!sceneReady ? <div className="office-scene flex items-center justify-center text-muted-foreground">Preparando escritório…</div> : <ClientOnly fallback={<div className="office-scene flex items-center justify-center text-muted-foreground">Preparando escritório…</div>}><Suspense fallback={<div className="office-scene flex items-center justify-center text-muted-foreground">Preparando escritório…</div>}><OfficeScene key={quality} quality={quality} autonomous={autonomous} hideValues={hideValues} agents={agents} operations={operations} prices={prices} selected={selected} onSelect={onSelect} moving={moving} zoom={zoom} paused={paused} onMove={pos => { if(selected) { setAutonomous(false); moveAgent(selected,pos); } setMoving(false); }} /></Suspense></ClientOnly>}</div>
      <div className="pointer-events-none absolute inset-x-4 top-3 flex justify-between font-mono text-[10px] text-info"><span>PESQUISA & NOTÍCIAS</span><span className="text-bull">SALA DE OPERAÇÃO</span></div>
      <div className="pointer-events-none absolute inset-x-4 bottom-14 flex justify-between font-mono text-[10px] text-primary"><span>LABORATÓRIO DE RISCO</span><span>SALA DE DECISÃO</span></div>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center font-mono text-[10px] text-info">CAFÉ / DESCANSO</div>
    </div>
    <div className="flex flex-wrap items-center gap-2 border-t p-3">
      <span className="mr-auto font-mono text-xs text-muted-foreground">{agents.length} agentes · {agents.filter(a=>a.status==='idle').length} em descanso</span>
      <Button variant="outline" size="sm" onClick={()=>send('trading')} disabled={!selected}><Crosshair />Operação</Button>
      <Button variant="outline" size="sm" onClick={()=>send('meeting')} disabled={!selected}><Users />Reunião</Button>
      <Button variant="outline" size="sm" onClick={()=>send('lounge')} disabled={!selected}><Coffee />Descanso</Button>
    </div>
    <div className="flex gap-1 overflow-x-auto px-3 pb-3">{agents.map(a=><Button key={a.id} variant={a.id===selected?'secondary':'ghost'} size="sm" onClick={()=>onSelect(a.id)}><span>{a.emoji}</span>{a.name}</Button>)}</div>
  </section>;
}