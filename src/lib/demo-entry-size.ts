/** User-authorized forward demo stake. Never enlarge a risk-reduced proposal. */
export const DEMO_ENTRY_USD=5;
export function demoEntryNotional(proposed:number){
 return Number.isFinite(proposed)&&proposed>=DEMO_ENTRY_USD?DEMO_ENTRY_USD:0;
}
