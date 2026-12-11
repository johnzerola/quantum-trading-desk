import {execFileSync} from 'node:child_process';
/** A preflight guard, not a hard VRAM quota; four layers only, no full offload. */
export function gpuLayersForFreeMemory(freeMiB:number){return Number.isFinite(freeMiB)&&freeMiB>=2048?4:0}
export function localGpuPolicy(){
 try{const line=execFileSync('nvidia-smi',['--query-gpu=memory.free','--format=csv,noheader,nounits'],{encoding:'utf8',timeout:5000}).trim().split(/\r?\n/)[0];
  const freeMiB=Number(line);return {layers:gpuLayersForFreeMemory(freeMiB),freeMiB,policy:'Four layers when >=2GiB free; otherwise CPU. Not a VRAM quota.'};
 }catch{return {layers:0,freeMiB:null,policy:'GPU unavailable; CPU fallback.'}}
}
