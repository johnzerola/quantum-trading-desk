/** A failed asset must never reuse its old mark or block exits in healthy assets. */
export async function collectMarks(symbols:string[],getPrice:(s:string)=>Promise<number>){
 const marks:Record<string,number>={},errors:Record<string,string>={};
 const results=await Promise.allSettled(symbols.map(getPrice));
 results.forEach((r,i)=>{if(r.status==='fulfilled'&&Number.isFinite(r.value)&&r.value>0)marks[symbols[i]]=r.value;
 else errors[symbols[i]]=r.status==='rejected'?String(r.reason instanceof Error?r.reason.message:r.reason):'Invalid price';});
 return {marks,errors};
}
