import {join} from 'node:path';
const FEED_DIR=process.env.PUBLIC_FEED_DIR??'/public-feed';
import { scoreSentiment } from '../src/lib/sentiment';

export function newsSnapshot(raw: unknown, now = Date.now()) {
  const unavailable = { available:false, stale:true, items:[], sources:[], method:'keyword_rules', ordersAllowed:false };
  const data=raw as any;
  if(!data || data.source!=='public_rss_https_windows_trust' || !Number.isFinite(data.observedAt)
    || now-data.observedAt>600_000 || now<data.observedAt || !Array.isArray(data.items)
    || !Array.isArray(data.sources)) return unavailable;
  const seen=new Set<string>();
  const items=data.items.slice(0,100).filter((x:any)=>{
    if(typeof x?.title!=='string'||typeof x.link!=='string'||typeof x.source!=='string')return false;
    try{if(new URL(x.link).protocol!=='https:')return false}catch{return false}
    if(!Number.isFinite(x.firstSeenAt)||x.firstSeenAt>now+300_000)return false;
    if(x.publishedAt!==null&&(!Number.isFinite(x.publishedAt)||x.publishedAt>now+300_000||now-x.publishedAt>7*86400_000))return false;
    const key=x.title.toLowerCase();if(seen.has(key))return false;seen.add(key);return true;
  }).map((x:any)=>({title:x.title.slice(0,400),link:x.link,source:x.source,publishedAt:x.publishedAt,
    firstSeenAt:x.firstSeenAt,...scoreSentiment(x.title),
    alerts:[[/hack|exploit|breach|golpe|fraud/i,'segurança'],[/inflation|inflacao|inflação|interest rate|juros|monetary/i,'macroeconomia'],[/sec\b|regulat|lawsuit|sanction|sanç/i,'regulação']].filter(([r])=>(r as RegExp).test(x.title)).map(([,label])=>label),
    interpretation:'Tom da manchete por palavras; impacto e direção do preço não confirmados.'}));
  const sources=data.sources.map((s:any)=>({source:String(s.source).slice(0,80),ok:s.ok===true,count:Number(s.count)||0,error:typeof s.error==='string'?s.error.slice(0,80):undefined}));
  return {available:sources.some((s:any)=>s.ok)&&items.length>0,stale:false,observedAt:data.observedAt,
    items,sources,method:'keyword_rules',ordersAllowed:false};
}

export async function readNews() {
  try {return newsSnapshot(JSON.parse(await Bun.file(join(FEED_DIR,'news.json')).text()))}
  catch{return newsSnapshot(null)}
}

export function validateNewsAI(raw:unknown,now=Date.now()){
 const r=raw as any;const unavailable={available:false,ordersAllowed:false,mode:'ADVISORY_ONLY'};
 if(r?.mode!=='ADVISORY_ONLY'||r.ordersAllowed!==false||!Number.isFinite(r.at)||now<r.at||now-r.at>3600_000
  ||!Number.isFinite(r.inputObservedAt)||r.inputObservedAt>r.at||r.at-r.inputObservedAt>600_000
  ||!Array.isArray(r.sources)||!r.sources.length||r.sources.length>6)return unavailable;
 const ids=new Set<string>();
 for(const s of r.sources){try{if(typeof s.id!=='string'||typeof s.title!=='string'||s.title.length>400||new URL(s.link).protocol!=='https:')return unavailable;ids.add(s.id)}catch{return unavailable}}
 for(const name of ['bullish','bearish','risk']){
  const v=r.answer?.[name];if(!v||typeof v.explanation!=='string'||v.explanation.length<20||v.explanation.length>600
   ||/m[aá]ximo\s*\d+\s*caracter|maximum\s*\d+|placeholder|lorem ipsum|^o que a manchete diz/i.test(v.explanation)||typeof v.abstain!=='boolean'
   ||!Array.isArray(v.evidenceIds)||v.evidenceIds.length>3||v.evidenceIds.some((id:unknown)=>!ids.has(id as string))
   ||new Set(v.evidenceIds).size!==v.evidenceIds.length||(!v.abstain&&!v.evidenceIds.length))return unavailable;
 }
 if(new Set(['bullish','bearish','risk'].map(k=>r.answer[k].explanation.trim().toLowerCase())).size===1
   &&!['bullish','bearish','risk'].every(k=>r.answer[k].abstain))return unavailable;
 return {...r,available:true,ordersAllowed:false};
}
export async function readNewsAI(){
 let status:unknown={state:'unavailable'};
 try{status=await Bun.file(join(FEED_DIR,'news-ai-status.json')).json()}catch{}
 try{return {...validateNewsAI(await Bun.file(join(FEED_DIR,'news-ai.json')).json()),status}}
 catch{return {...validateNewsAI(null),status}}
}
