import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STATUS_LABEL, walkingRoute, type Agent, type Operation } from '@/lib/agents';

import { agentTradeSummary, tradingSeat } from '@/lib/office-state';
import { ACTIVITY_LABEL, activityRoom, decide, initialMind, pointIn, type Mind } from '@/lib/autonomy';
import { QUALITY, type Quality } from '@/lib/performance';

type Props = { agents: Agent[]; operations: Operation[]; prices: Record<string,number>; selected?: string | undefined; onSelect: (id: string) => void; onMove: (pos: {x:number;y:number}) => void; moving: boolean; zoom: number; paused: boolean; quality: Quality; autonomous: boolean; hideValues: boolean };
const world = (p: {x:number;y:number}) => new THREE.Vector3((p.x - 50) / 5, 0, (p.y - 50) / 6);
export default function OfficeScene(props: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const latest = useRef(props); latest.current = props;
  useEffect(() => {
    const element = mount.current; if (!element) return; const host: HTMLDivElement = element;
    const q = QUALITY[latest.current.quality]; const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const color = (token: string) => { const el = document.createElement('span'); el.style.color = `var(${token})`; host.append(el); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const ctx = canvas.getContext('2d'); if (!ctx) { el.remove(); return new THREE.Color(); } ctx.fillStyle = getComputedStyle(el).color; ctx.fillRect(0,0,1,1); el.remove(); const [r,g,b] = ctx.getImageData(0,0,1,1).data; return new THREE.Color(r/255,g/255,b/255).convertSRGBToLinear(); };
    const colors = Object.fromEntries(['background','card','foreground','muted','primary','bull','bear','info','secondary','scene-floor','scene-wall','scene-wood','scene-skin'].map(t=>[t,color(`--${t}`)]));
    const scene = new THREE.Scene(); scene.background = colors['background'];
    const camera = new THREE.PerspectiveCamera(38,1,0.1,160); camera.position.set(17,22,23);
    const renderer = new THREE.WebGLRenderer({ antialias:q.antialias, alpha:false, powerPreference:'low-power' }); renderer.setPixelRatio(Math.min(devicePixelRatio,q.dpr)); renderer.shadowMap.enabled = false; renderer.shadowMap.type = THREE.PCFShadowMap; host.append(renderer.domElement); renderer.domElement.setAttribute('aria-label','Escritório 3D interativo');
    const controls = new OrbitControls(camera,renderer.domElement); controls.target.set(0,0,1); controls.enableDamping=true; controls.minDistance=20; controls.maxDistance=60; controls.maxPolarAngle=Math.PI/2.5; controls.minPolarAngle=0.2; controls.enablePan=true; controls.mouseButtons.LEFT = THREE.MOUSE.PAN; controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE; controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    scene.add(new THREE.AmbientLight(colors['foreground'],2)); const light = new THREE.DirectionalLight(colors['foreground'],3); light.position.set(8,22,10); light.castShadow=false; light.shadow.mapSize.set(1024,1024); Object.assign(light.shadow.camera,{left:-18,right:18,top:18,bottom:-18}); scene.add(light);
    const materials: THREE.Material[]=[]; const geometries: THREE.BufferGeometry[]=[];
    const materialCache = new Map<string, THREE.MeshLambertMaterial>();
    const geometryCache = new Map<string, THREE.BufferGeometry>();
    const material = (c:string) => { let m=materialCache.get(c); if(!m){m=new THREE.MeshLambertMaterial({color:colors[c]});materialCache.set(c,m);materials.push(m);}return m; };
    const geometry = (key:string, create:()=>THREE.BufferGeometry) => {let g=geometryCache.get(key);if(!g){g=create();geometryCache.set(key,g);geometries.push(g);}return g;};
    const box = (w:number,h:number,d:number,x:number,y:number,z:number,c:string,parent:THREE.Object3D=scene) => { const g=geometry(`box:${w},${h},${d}`,()=>new THREE.BoxGeometry(w,h,d)); const m=material(c); const o=new THREE.Mesh(g,m); o.position.set(x,y,z); o.castShadow=true; o.receiveShadow=true; parent.add(o); return o; };
    const sphere = (r:number,x:number,y:number,z:number,c:string,parent:THREE.Object3D) => { const g=geometry(`sphere:${r}`,()=>new THREE.SphereGeometry(r,8,6)); const m=material(c); const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o; };
    const floor = box(22,0.3,20,0,-0.22,1,'scene-floor'); floor.userData['floor']=true;
    if(q.decorations) for (let x=-10;x<=10;x+=2) box(.025,.015,20,x,-.06,1,'muted');
    if(q.decorations) for (let z=-8;z<=10;z+=2) box(22,.015,.025,0,-.06,z,'muted');
    box(22,1.6,.2,0,.7,-9,'scene-wall'); box(.2,1.6,20,-11,.7,1,'scene-wall'); box(.2,.3,20,11,.1,1,'scene-wall');
    const doors: {group:THREE.Group; x:number; z:number}[]=[];
    for (const x of [-1.9,1.9]) { for (const z of [-4,4]) { box(.15,1.35,3.2,x,.65,z-2.5,'scene-wall'); box(.15,1.35,3.2,x,.65,z+2.5,'scene-wall'); const group=new THREE.Group();group.position.set(x,0,z-.8);scene.add(group);box(.13,1.25,1.6,0,.63,.8,'primary',group);box(.22,.15,.15,.13,.7,1.4,'foreground',group);doors.push({group,x,z}); } }
    for(const x of [-6.5,6.5]) box(8.5,.9,.15,x,.4,0,'scene-wall');
    function desk(x:number,z:number,c:string) { box(2.3,.16,1.2,x,1.1,z,'scene-wood');box(.15,1,.15,x-1,.5,z,'muted');box(.15,1,.15,x+1,.5,z,'muted');box(1,.7,.09,x,1.7,z-.3,'background');box(.88,.55,.025,x,1.7,z-.24,c);box(.15,.3,.15,x,1.26,z-.3,'muted');box(.75,.04,.3,x,1.21,z+.28,'muted');box(.65,.15,.65,x,.55,z+1.1,'secondary');box(.65,.65,.15,x,.92,z+1.4,'secondary'); }
    desk(-8,-6,'info');desk(-4,-6,'info'); desk(4,-6,'bull');desk(8,-6,'bear');desk(-8,3,'primary');desk(-4,3,'info');
    box(3.4,.2,2.2,6,1,4,'scene-wood');for(const [x,z] of [[4,4],[8,4],[6,6],[6,2]]) {box(.7,.18,.7,x,.55,z,'secondary');box(.7,.65,.15,x,.9,z+.3,'secondary');}
    box(5,.12,3,0,.02,8,'secondary'); box(3,.5,1.1,0,.45,9,'info');box(3,.65,.25,0,.85,9.5,'info');box(.3,.75,1.1,-1.5,.65,9,'info');box(.3,.75,1.1,1.5,.65,9,'info');box(1.6,.15,.8,0,.4,7.5,'scene-wood');
    if(q.decorations) for(const [x,z] of [[-10,-8],[10,-8],[-10,9],[10,9]]) {box(.6,.6,.6,x,.3,z,'scene-wood');sphere(.55,x,1.1,z,'bull',scene);sphere(.35,x+.2,1.5,z,'bull',scene);}
    box(3.3,1.6,.1,6,1.5,-8.85,'background'); for(let i=0;i<9;i++) box(.18,.3+((i*7)%5)*.15,.03,4.9+i*.28,1.4,-8.77,i%3===0?'bear':'bull');
    box(4.7,.025,3.5,-6,.01,4,'secondary');
    box(2.2,1.8,.45,-9.6,.9,-8.5,'scene-wood');
    if(q.decorations) for(let shelf=0;shelf<3;shelf++) {box(2.2,.08,.6,-9.6,.25+shelf*.6,-8.5,'muted');for(let book=0;book<6;book++)box(.17,.4,.32,-10.4+book*.3,.48+shelf*.6,-8.4,book%2?'info':'primary');}
    box(1.3,1.1,.7,3,.55,9,'scene-wood');box(.6,.75,.5,3,1.5,9,'muted');box(.32,.4,.03,3,1.6,9.27,'background');box(.2,.16,.2,2.6,1.2,9.1,'foreground');
    for(const x of [4,8])for(let i=0;i<6;i++)box(.09,.07+(i%3)*.1,.018,x-.35+i*.13,1.6,-6.17,i%2?'bull':'bear');
    type Figure = {group:THREE.Group; legs:THREE.Mesh[]; arms:THREE.Mesh[]; body:THREE.Group; label:HTMLDivElement; route:THREE.Vector3[]; target:string; accent:THREE.Mesh; summary:ReturnType<typeof agentTradeSummary>; destination:Agent['pos']; walking:boolean; mind:Mind; wander:Agent['pos']|null; seat:Agent['pos']|null};
    const figures = new Map<string,Figure>(); let previous=performance.now(),frame=0,oldZoom=latest.current.zoom,lastLabels=0,lastThink=0;
    let previousAgents:Agent[]|undefined, previousOperations:Operation[]|undefined, previousPrices:Record<string,number>|undefined;
    let inView=true; const visibility=new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting??false;});visibility.observe(host);
    const projected=new THREE.Vector3(), movement=new THREE.Vector3();
    function addAgent(a:Agent) {const group=new THREE.Group();group.position.copy(world(a.pos));group.userData['agentId']=a.id;scene.add(group); const body=new THREE.Group();group.add(body); const c=a.id==='exec'?'bull':a.id==='quant'?'primary':a.parentId?'info':'secondary';box(.65,.85,.4,0,1.05,0,c,body);sphere(.31,0,1.85,0,'scene-skin',body);sphere(.32,0,2.01,-.06,'muted',body);box(.1,.06,.04,-.11,1.86,.28,'background',body);box(.1,.06,.04,.11,1.86,.28,'background',body);const arms=[box(.18,.65,.22,-.44,1.05,0,'scene-skin',body),box(.18,.65,.22,.44,1.05,0,'scene-skin',body)];const legs=[box(.22,.65,.25,-.18,.35,0,'muted',body),box(.22,.65,.25,.18,.35,0,'muted',body)]; const accent=box(.85,.025,.65,0,.01,0,'primary',group);const label=document.createElement('div');label.className='office-agent-label';host.append(label);figures.set(a.id,{group,body,arms,legs,label,route:[],target:'',accent,summary:agentTradeSummary(a,[],{}),destination:a.pos,walking:false,mind:initialMind(),wander:null,seat:null}); }
    const ray = new THREE.Raycaster();const pointer=new THREE.Vector2();let down={x:0,y:0};const onDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY}};
    const onClick=(e:PointerEvent)=>{if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(scene.children,true);for(const hit of hits){let o:THREE.Object3D|null=hit.object;while(o&&!o.userData['agentId'])o=o.parent;if(o?.userData['agentId']){latest.current.onSelect(o.userData['agentId']);return;}if(hit.object===floor&&latest.current.moving){latest.current.onMove({x:THREE.MathUtils.clamp(hit.point.x*5+50,4,96),y:THREE.MathUtils.clamp(hit.point.z*6+50,4,96)});return;}}};
    renderer.domElement.addEventListener('pointerdown',onDown);renderer.domElement.addEventListener('pointerup',onClick);
    let narrow = false;
    const resize=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;const nextNarrow=w<500;if(nextNarrow!==narrow){camera.position.sub(controls.target).multiplyScalar(nextNarrow?1.5:1/1.5).add(controls.target);narrow=nextNarrow;}renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()});resize.observe(host);
    function animate(now:number) {
      frame=requestAnimationFrame(animate);
      if(document.hidden||!inView||now-previous<1000/q.fps)return;
      const dt=Math.min((now-previous)/1000,.05);previous=now;const p=latest.current;
      if(p.zoom!==oldZoom){camera.position.sub(controls.target).multiplyScalar(p.zoom>oldZoom?.86:1.16).add(controls.target);oldZoom=p.zoom;}
      if(p.agents!==previousAgents||p.operations!==previousOperations||p.prices!==previousPrices){
        let seatIndex=0;
        for(const a of p.agents){if(!figures.has(a.id))addAgent(a);const f=figures.get(a.id);if(!f)continue;
          f.summary=agentTradeSummary(a,p.operations,p.prices);
          f.seat=f.summary.operating?(tradingSeat(seatIndex++)??a.pos):null;
        }
        previousAgents=p.agents;previousOperations=p.operations;previousPrices=p.prices;
      }
      const think=now-lastThink>1000; if(think) lastThink=now;
      for(const a of p.agents){const f=figures.get(a.id);if(!f)continue;const summary=f.summary;
        if(think&&p.autonomous&&!p.paused){const next=decide(a,f.mind,now,summary.operating,Math.random);if(next.activity!==f.mind.activity||!f.wander)f.wander=pointIn(activityRoom(a,next.activity),Math.random);f.mind=next;}
        f.destination=f.seat??(p.autonomous&&f.wander?f.wander:a.pos);const destination=f.destination;
        const key=`${destination.x},${destination.y}`;
        if(key!==f.target){const from={x:f.group.position.x*5+50,y:f.group.position.z*6+50};f.route=walkingRoute(from,destination).map(world);f.target=key;}
        const target=f.route[0];let walking=false;
        if(target&&!p.paused){movement.copy(target).sub(f.group.position);const distance=movement.length();
          if(reduced||distance<.08){f.group.position.copy(target);f.route.shift();}
          else{walking=true;f.group.position.add(movement.normalize().multiplyScalar(Math.min(dt*2.8,distance)));f.group.rotation.y=Math.atan2(movement.x,movement.z);}}
        f.walking=walking;const seated=summary.operating&&!f.route.length;
        f.body.position.y=seated?-.32:0;if(seated)f.group.rotation.y=Math.PI;
        f.legs.forEach((leg,i)=>{leg.rotation.x=seated?-1.3:walking?Math.sin(now*.012+i*Math.PI)*.55:0;leg.position.z=seated?.2:0;});
        f.arms.forEach((arm,i)=>arm.rotation.x=seated?-1.05+(reduced||p.paused?0:Math.sin(now*.007+i)*.08):walking?Math.sin(now*.012+i*Math.PI)*.3:0);
        if(f.label.dataset['seated']!==String(seated))f.label.dataset['seated']=String(seated);
        f.accent.visible=a.id===p.selected;
      }
      controls.update();
      if(now-lastLabels>=q.labelMs){lastLabels=now;const width=host.clientWidth,height=host.clientHeight;
        const ordered=p.agents.slice().sort((a,b)=>Number(b.id===p.selected)-Number(a.id===p.selected));
        const placements:{label:HTMLDivElement;x:number;y:number;selected:boolean}[]=[];
        // Write changed text first, then measure all labels, avoiding interleaved layout flushes.
        for(const a of ordered){const f=figures.get(a.id);if(!f)continue;const summary=f.summary;
          const result=summary.pnl===null?'P&L —':`${summary.pnl>=0?'▲ Lucro +':'▼ Prejuízo '}${p.hideValues?'••••':summary.pnl.toFixed(2)+' USDT'}`;
          const text=`${a.name} · ${f.walking?'Caminhando':summary.operating?'💻 Operando':p.autonomous?ACTIVITY_LABEL[f.mind.activity]:STATUS_LABEL[a.status]}${summary.symbol?'\n'+summary.symbol+' · '+result+(summary.simulated?' · DEMO':''):a.id===p.selected?'\nSem operação recebida':''}`;
          if(f.label.textContent!==text)f.label.textContent=text;
          const pnl=summary.pnl===null?'none':summary.pnl>=0?'profit':'loss',selected=String(a.id===p.selected);
          if(f.label.dataset['pnl']!==pnl)f.label.dataset['pnl']=pnl;
          if(f.label.dataset['selected']!==selected)f.label.dataset['selected']=selected;
          projected.copy(f.group.position);projected.y+=2.65;projected.project(camera);
          placements.push({label:f.label,x:(projected.x*.5+.5)*width,y:(-projected.y*.5+.5)*height,selected:a.id===p.selected});
        }
        const occupied:{x:number;y:number;w:number;h:number}[]=[];
        const updates=placements.map(({label,x,y,selected})=>{const w=label.offsetWidth,h=label.offsetHeight;const rect={x:x-w/2,y:y-h,w,h};
          const overlaps=occupied.some(r=>rect.x<r.x+r.w+4&&rect.x+rect.w+4>r.x&&rect.y<r.y+r.h+4&&rect.y+rect.h+4>r.y);
          if(!overlaps||selected)occupied.push(rect);
          return {label,transform:`translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`,visibility:overlaps&&!selected?'hidden':'visible'};});
        for(const u of updates){if(u.label.style.transform!==u.transform)u.label.style.transform=u.transform;if(u.label.style.visibility!==u.visibility)u.label.style.visibility=u.visibility;}
      }
      for(const d of doors){const near=[...figures.values()].some(f=>Math.abs(f.group.position.x-d.x)<1.5&&Math.abs(f.group.position.z-d.z)<2.4&&f.route.length>0);d.group.rotation.y=THREE.MathUtils.lerp(d.group.rotation.y,near?Math.PI/2:0,dt*9);}
      renderer.render(scene,camera);if(host.dataset['sceneReady']!=='1')host.dataset['sceneReady']='1';
    }frame=requestAnimationFrame(animate);
    return()=>{cancelAnimationFrame(frame);resize.disconnect();visibility.disconnect();controls.dispose();renderer.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());figures.forEach(f=>f.label.remove());renderer.domElement.remove();};
  },[]);
  return <div ref={mount} className="office-scene" />;
}
