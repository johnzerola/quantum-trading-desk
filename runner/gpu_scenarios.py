"""Bounded GPU/CPU bootstrap comparison. Read-only research, never an order signal."""
import sys,json,time,subprocess,math,os,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT/'work/gpu-libs'),str(ROOT/'work/engine-libs')]
import numpy as np

def validate(paths,horizon):
    if not isinstance(paths,int) or not 1000<=paths<=100000 or not isinstance(horizon,int) or not 1<=horizon<=256:raise ValueError('Bounded scenario budget required')

def cpu_paths(samples):
    wealth=np.ones(len(samples));peak=wealth.copy();dd=np.zeros(len(samples))
    for j in range(samples.shape[1]):
        wealth*=1+samples[:,j];peak=np.maximum(peak,wealth);dd=np.maximum(dd,1-wealth/peak)
    return wealth-1,dd

def compare(returns,paths=10000,horizon=64):
    validate(paths,horizon);r=np.asarray(returns,dtype=np.float64)
    if len(r)<100 or not np.isfinite(r).all() or (r<=-1).any():raise ValueError('Insufficient valid closed return observations')
    rng=np.random.default_rng(20261211);cpu=[];gpu=[];draw=[];cpu_time=gpu_time=0.;error=None;free=None;kernel=None
    try:
        free=int(subprocess.check_output(['nvidia-smi','--query-gpu=memory.free','--format=csv,noheader,nounits'],text=True,timeout=5).splitlines()[0])
        if free<2048:raise RuntimeError('Less than 2GiB free: CPU fallback')
        # Scoped PyPI CUDA wheels are not a system CUDA installation. Resolve their
        # Windows DLL directories for this worker only; never change global PATH.
        dll_handles=[]
        wheel=ROOT/'work/gpu-libs/nvidia'
        if os.name=='nt' and (wheel/'cuda_nvcc/nvvm/bin').is_dir():
            os.environ['CUDA_HOME']=str(wheel/'cuda_nvcc')
            for part in ['cuda_nvcc/nvvm/bin','cuda_runtime/bin','cuda_nvrtc/bin']:
                dll_handles.append(os.add_dll_directory(str(wheel/part)))
        from numba import cuda
        if os.name=='nt' and (wheel/'cuda_runtime/bin').is_dir():
            from numba.cuda.cuda_paths import get_cuda_paths
            discovered=get_cuda_paths()
            discovered['cudalib_dir']=discovered['cudalib_dir']._replace(by='Scoped CUDA wheel',info=str(wheel/'cuda_runtime/bin'))
        if not cuda.is_available():raise RuntimeError('CUDA compiler/runtime unavailable')
        @cuda.jit
        def kernel(samples,out,depth):
            i=cuda.grid(1)
            if i<out.size:
                wealth=1.;peak=1.;worst=0.
                for j in range(samples.shape[1]):
                    wealth*=1+samples[i,j]
                    if wealth>peak:peak=wealth
                    d=1-wealth/peak
                    if d>worst:worst=d
                out[i]=wealth-1;depth[i]=worst
    except Exception as e:error=type(e).__name__+': '+str(e)[:240];kernel=None
    max_delta=0.
    for offset in range(0,paths,4096):
        samples=r[rng.integers(0,len(r),size=(min(4096,paths-offset),horizon))]
        begin=time.perf_counter();a,d=cpu_paths(samples);cpu_time+=time.perf_counter()-begin;cpu.extend(a);draw.extend(d)
        if kernel is not None:
            try:
                begin=time.perf_counter();device=cuda.to_device(samples);out=cuda.device_array(len(samples),dtype=np.float64);depth=cuda.device_array(len(samples),dtype=np.float64)
                kernel[(len(samples)+127)//128,128](device,out,depth);b=out.copy_to_host();g=depth.copy_to_host();cuda.synchronize();gpu_time+=time.perf_counter()-begin
                max_delta=max(max_delta,float(np.max(abs(a-b))),float(np.max(abs(d-g))));gpu.extend(b)
                del device,out,depth
            except Exception as e:error=type(e).__name__+': '+str(e)[:240];kernel=None
    matched=kernel is not None and len(gpu)==paths and max_delta<=1e-10
    return {'mode':'READ_ONLY_BOOTSTRAP_GPU_RESEARCH','at':int(time.time()*1000),'paths':paths,'horizonBars':horizon,'observations':len(r),
            'backend':'CUDA_VERIFIED' if matched else 'CPU_FALLBACK','gpuFreeMiBBefore':free,'gpuMatchedCpu':matched,'maxAbsoluteDifference':max_delta if gpu else None,
            'cpuCalculationSeconds':cpu_time,'gpuSecondsIncludingJitTransfers':gpu_time,'gpuError':error,
            'conditionalPositivePathFraction':float(np.mean(np.asarray(cpu)>0)), 'pathDrawdown95Pct':float(np.quantile(draw,.95)*100),
            'maxExplicitDeviceBufferMiB':(4096*horizon+8192)*8/1048576,'liveOrders':False,'promotionAllowed':False,
            'limitations':['IID historical bootstrap, not a forecast or strategy win probability.','No spread/fees/funding/order policy modeled: not an entry validator.','GPU time includes compilation/transfers; CPU time excludes sampling. No speed advantage asserted.','Device buffer limit excludes CUDA context/runtime; free VRAM may change.']}

def main():
    source=json.loads((ROOT/'work/public-feed/candles-BTCUSDT.json').read_text(encoding='utf-8'));now=int(time.time()*1000)
    if not 0<=now-source['observedAt']<=120000:raise ValueError('Stale public candles')
    rawbytes=source['payload'].encode();digest=hashlib.sha256(rawbytes).hexdigest()
    if digest!=source['sha256']:raise ValueError('Public input checksum mismatch')
    raw=json.loads(source['payload']);closed=[x for x in raw if int(x[6])<=now];closes=np.asarray([float(x[4]) for x in closed])
    if not np.isfinite(closes).all() or (closes<=0).any() or any(int(closed[i][0])<=int(closed[i-1][0]) for i in range(1,len(closed))):raise ValueError('Invalid closed candle order or prices')
    r=closes[1:]/closes[:-1]-1
    report=compare(r,100000,64);report['inputSha256']=digest
    archive=ROOT.parent/'data/gpu-research'/str(report['at']);archive.mkdir(parents=True,exist_ok=False)
    (archive/'candles.json').write_bytes(rawbytes);(archive/'report.json').write_text(json.dumps(report),encoding='utf-8')
    target=ROOT/'work/public-feed/gpu-scenarios.json';temp=target.with_suffix('.tmp');temp.write_text(json.dumps(report),encoding='utf-8');os.replace(temp,target)
    print(json.dumps(report))
if __name__=='__main__':main()
