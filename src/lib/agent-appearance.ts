export type AgentLook={outfit:string;accessory:'glasses'|'headset'|'cap'|'none';height:number;width:number};
const LOOKS:Record<string,AgentLook>={
 ceo:{outfit:'agent-leader',accessory:'glasses',height:2.15,width:1.04},
 news:{outfit:'agent-reporter',accessory:'headset',height:1.9,width:.94},
 web:{outfit:'agent-researcher',accessory:'cap',height:1.95,width:1},
 tech:{outfit:'agent-developer',accessory:'headset',height:2.05,width:.93},
 quant:{outfit:'agent-quant',accessory:'glasses',height:2.1,width:.9},
 risk:{outfit:'agent-risk',accessory:'none',height:1.98,width:1.12},
 exec:{outfit:'agent-executor',accessory:'headset',height:2.08,width:1.06},
};
export function agentAppearance(id:string):AgentLook{
 if(LOOKS[id])return LOOKS[id];
 const hash=[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
 return Object.values(LOOKS)[hash%Object.keys(LOOKS).length];
}