import { ROOMS, type Agent, type RoomId } from "./agents";

export type Activity = "work" | "coffee" | "chat" | "meeting" | "rest";
export interface Mind { energy: number; social: number; activity: Activity; until: number }

export const ACTIVITY_ROOM: Record<Activity, RoomId> = { work: "research", coffee: "lounge", chat: "corridor", meeting: "meeting", rest: "lounge" };
export const ACTIVITY_LABEL: Record<Activity, string> = { work: "Trabalhando", coffee: "No café", chat: "Conversando", meeting: "Em reunião", rest: "Descansando" };

const HOME: Record<Agent["status"], RoomId> = { idle: "lounge", researching: "research", analyzing: "risk", simulating: "risk", trading: "trading", meeting: "meeting" };

export function initialMind(): Mind { return { energy: 1, social: 0.5, activity: "work", until: 0 }; }

/** Pure decision: operating agents stay at their computer; others pick by needs. */
export function decide(agent: Agent, mind: Mind, now: number, operating: boolean, rand: () => number): Mind {
  if (operating) return { ...mind, activity: "work", until: now + 8000 };
  if (now < mind.until) return mind;
  const energy = Math.max(0, Math.min(1, mind.energy + (mind.activity === "rest" || mind.activity === "coffee" ? 0.4 : -0.25)));
  const social = Math.max(0, Math.min(1, mind.social + (mind.activity === "chat" || mind.activity === "meeting" ? -0.4 : 0.2)));
  let activity: Activity;
  if (energy < 0.3) activity = rand() < 0.5 ? "rest" : "coffee";
  else if (social > 0.8) activity = rand() < 0.5 ? "chat" : "meeting";
  else activity = rand() < 0.75 ? "work" : "coffee";
  return { energy, social, activity, until: now + 9000 + rand() * 9000 };
}

export function activityRoom(agent: Agent, activity: Activity): RoomId {
  if(activity==='work'&&agent.id==='tech')return 'development';
  if(activity==='work'&&agent.id==='quant')return 'quant';
  if(activity==='work'&&agent.id==='web')return 'quality';
  return activity === "work" ? HOME[agent.status] === "lounge" ? "research" : HOME[agent.status] : ACTIVITY_ROOM[activity];
}

export function pointIn(room: RoomId, rand: () => number) {
  const r = ROOMS[room];
  return { x: r.x[0] + 2 + rand() * (r.x[1] - r.x[0] - 4), y: r.y[0] + 2 + rand() * Math.max(0, r.y[1] - r.y[0] - 4) };
}
