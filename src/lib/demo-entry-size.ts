/** User-authorized forward demo stake. Never enlarge a risk-reduced proposal. */
export const DEMO_ENTRY_USD=5;
export function demoEntryNotional(proposed:number){
 return Number.isFinite(proposed)&&proposed>0?Math.min(DEMO_ENTRY_USD,proposed):0;
}
