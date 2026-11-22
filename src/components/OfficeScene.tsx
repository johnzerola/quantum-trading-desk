import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STATUS_LABEL, type Agent, type Operation, type AgentEvent } from '@/lib/agents';

import { agentTradeSummary, officeResult, officeAccumulated, officePosition, reserveSeat, type OfficeSeat } from '@/lib/office-state';
import { netPnlOf } from '@/lib/trading';
import { officeRoute, nearestWalkable, clearSegment, approachingDoor, yieldRoute, shouldYield, type Point } from '@/lib/office-navigation';
import { initialAnimation, stepAnimation, turnToward, movementSpeed, smoothSpeed, canAdvance, type AnimationMind } from '@/lib/office-animation';
import { ACTIVITY_LABEL, activityRoom, decide, initialMind, pointIn, type Mind } from '@/lib/autonomy';
import { QUALITY, type Quality } from '@/lib/performance';
import { buildOfficeEnvironment } from '@/lib/office-environment';
import { loadOfficeCharacter } from '@/lib/office-character';

type Props = { agents: Agent[]; operations: Operation[]; events: AgentEvent[]; connected: boolean; prices: Record<string,number>; selected?: string | undefined; onSelect: (id: string) => void; onMove: (pos: {x:number;y:number}) => void; moving: boolean; zoom: number; paused: boolean; quality: Quality; autonomous: boolean; hideValues: boolean };
const world = (p: {x:number;y:number}) => new THREE.Vector3((p.x - 50) / 5, 0, (p.y - 50) / 6);
export default function OfficeScene(props: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const latest = useRef(props); latest.current = props;
  useEffect(() => {
    const element = mount.current; if (!element) return; const host: HTMLDivElement = element;
    const q = QUALITY[latest.current.quality]; const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const color = (token: string) => { const el = document.createElement('span'); el.style.color = `var(${token})`; host.append(el); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const ctx = canvas.getContext('2d'); if (!ctx) { el.remove(); return new THREE.Color(); } ctx.fillStyle = getComputedStyle(el).color; ctx.fillRect(0,0,1,1); el.remove(); const [r,g,b] = ctx.getImageData(0,0,1,1).data; return new THREE.Color(r/255,g/255,b/255).convertSRGBToLinear(); };
    const colors = Object.fromEntries(['background','card','foreground','muted','primary','bull','bear','info','secondary','scene-floor','scene-wall','scene-wood','scene-skin','scene-leaf','scene-lamp','scene-glass','scene-hair','scene-tile','scene-grain','scene-frame','scene-chair','scene-sofa','scene-coral','scene-rug','agent-leader','agent-reporter','agent-researcher','agent-developer','agent-quant','agent-risk','agent-executor'].map(t=>[t,color(`--${t}`)]));
    const scene = new THREE.Scene(); scene.background = colors['background'];
    const camera = new THREE.PerspectiveCamera(38,1,0.1,160); camera.position.set(12,23,28);
    const renderer = new THREE.WebGLRenderer({ antialias:q.antialias, alpha:false, powerPreference:'low-power' }); renderer.setPixelRatio(Math.min(devicePixelRatio,q.dpr)); renderer.shadowMap.enabled = false; renderer.shadowMap.type = THREE.PCFShadowMap; host.append(renderer.domElement); renderer.domElement.setAttribute('aria-label','Escritório 3D interativo');
    const controls = new OrbitControls(camera,renderer.domElement); controls.target.set(0,0,1); controls.enableDamping=true; controls.minDistance=20; controls.maxDistance=60; controls.maxPolarAngle=Math.PI/2.5; controls.minPolarAngle=0.2; controls.enablePan=true; controls.mouseButtons.LEFT = THREE.MOUSE.PAN; controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE; controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    scene.add(new THREE.HemisphereLight(colors['foreground'],colors['scene-grain'],2)); const light = new THREE.DirectionalLight(colors['scene-lamp'],2); light.position.set(8,22,10); light.castShadow=false; light.shadow.mapSize.set(1024,1024); Object.assign(light.shadow.camera,{left:-18,right:18,top:18,bottom:-18}); scene.add(light);
    const materials: THREE.Material[]=[]; const geometries: THREE.BufferGeometry[]=[];
    const materialCache = new Map<string, THREE.MeshLambertMaterial>();
    const geometryCache = new Map<string, THREE.BufferGeometry>();
    const material = (c:string) => { let m=materialCache.get(c); if(!m){m=new THREE.MeshLambertMaterial({color:colors[c]});materialCache.set(c,m);materials.push(m);}return m; };
    const geometry = (key:string, create:()=>THREE.BufferGeometry) => {let g=geometryCache.get(key);if(!g){g=create();geometryCache.set(key,g);geometries.push(g);}return g;};
    const box = (w:number,h:number,d:number,x:number,y:number,z:number,c:string,parent:THREE.Object3D=scene):THREE.Mesh => { const g=geometry(`box:${w},${h},${d}`,()=>new THREE.BoxGeometry(w,h,d)); const m=material(c); const o=new THREE.Mesh(g,m); o.position.set(x,y,z); o.castShadow=true; o.receiveShadow=true; parent.add(o); return o; };
    const sphere = (r:number,x:number,y:number,z:number,c:string,parent:THREE.Object3D) => { const g=geometry(`sphere:${r}`,()=>new THREE.SphereGeometry(r,8,6)); const m=material(c); const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o; };
    const floor = box(22,0.3,20,0,-0.22,1,'scene-floor'); floor.userData['floor']=true;
    const environment=buildOfficeEnvironment({scene,colors,box,sphere,materials,geometries,decorations:q.decorations});
    const {doors,screens,coffeeLight}=environment;const sceneTextures=environment.textures;
    const staticGroups=new Map<THREE.Material,THREE.Mesh[]>();
    for(const object of scene.children){if(object instanceof THREE.Mesh&&object!==floor&&object!==coffeeLight&&!Array.isArray(object.material)){const list=staticGroups.get(object.material)??[];list.push(object);staticGroups.set(object.material,list);}}
    for(const [mat,meshes]of staticGroups){if(meshes.length<2)continue;const copies=meshes.map(mesh=>{mesh.updateMatrix();return mesh.geometry.clone().applyMatrix4(mesh.matrix);});const merged=mergeGeometries(copies);copies.forEach(g=>g.dispose());if(merged){geometries.push(merged);scene.add(new THREE.Mesh(merged,mat));meshes.forEach(m=>scene.remove(m));}}
    type Figure = {group:THREE.Group; head:THREE.Mesh; cup:THREE.Mesh; legs:THREE.Mesh[]; arms:THREE.Mesh[]; body:THREE.Group; label:HTMLDivElement; bubble:HTMLDivElement; notices:{text:string;kind:string}[]; noticeUntil:number; seen:Set<string>; animation:AnimationMind; route:THREE.Vector3[]; target:string; accent:THREE.Mesh; summary:ReturnType<typeof agentTradeSummary>; destination:Agent['pos']; walking:boolean; speed:number; blockedFor:number; yieldingTo:string|null; mind:Mind; wander:Agent['pos']|null; seat:OfficeSeat|null; taskKey:string; coffeeDone:boolean; avatar?:ReturnType<Awaited<ReturnType<typeof loadOfficeCharacter>>['create']>};
    const occupiedSeats=new Map<string,string>();
    const testRoutes=new Map<string,{from:Point;to:Point}>();
    const figures = new Map<string,Figure>(); let previous=performance.now(),frame=0,oldZoom=latest.current.zoom,lastLabels=0,lastThink=0;
    let previousAgents:Agent[]|undefined, previousOperations:Operation[]|undefined, previousPrices:Record<string,number>|undefined;
    let inView=true; const visibility=new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting??false;});visibility.observe(host);
    const projected=new THREE.Vector3(), movement=new THREE.Vector3();
    let disposed=false;let character:Awaited<ReturnType<typeof loadOfficeCharacter>>|undefined;
    void loadOfficeCharacter().then(loaded=>{if(disposed){loaded.dispose();return;}character=loaded;for(const [id,f] of figures)f.avatar=loaded.create(f.body,id,colors);}).catch(()=>{host.dataset['characterError']='1';});
    function addAgent(a:Agent) {
      const group=new THREE.Group();group.position.copy(world(nearestWalkable(a.pos)));group.userData['agentId']=a.id;scene.add(group);
      const body=new THREE.Group();group.add(body);const head=new THREE.Mesh();const arms:THREE.Mesh[]=[],legs:THREE.Mesh[]=[];
      const cup=new THREE.Mesh();cup.visible=false;const accent=box(.85,.025,.65,0,.01,0,'primary',group);
      const label=document.createElement('div');label.className='office-agent-label';label.dataset['agentId']=a.id;for(const name of ['name','activity','position','market','result']){const line=document.createElement('span');line.className=`office-label-${name}`;label.append(line);}host.append(label);const bubble=document.createElement('div');bubble.className='office-notice';host.append(bubble);
      const f:Figure={group,head,cup,body,arms,legs,label,bubble,notices:[],noticeUntil:0,seen:new Set(),animation:initialAnimation(),route:[],target:'',accent,summary:agentTradeSummary(a,[],{}),destination:a.pos,walking:false,speed:0,blockedFor:0,yieldingTo:null,mind:initialMind(),wander:null,seat:null,taskKey:'',coffeeDone:false};
      if(latest.current.autonomous){const home=activityRoom(a,'work');if(home!=='corridor'&&home!=='reception'){const seat=reserveSeat(a.id,home,occupiedSeats);if(seat){group.position.copy(world(seat.approachPoint));group.rotation.y=seat.facing;f.seat=seat;}}}
      if(character)f.avatar=character.create(body,a.id,colors);figures.set(a.id,f);
    }
    const ray = new THREE.Raycaster();const pointer=new THREE.Vector2();let down={x:0,y:0};const onDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY}};
    const onClick=(e:PointerEvent)=>{if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(scene.children,true);for(const hit of hits){let o:THREE.Object3D|null=hit.object;while(o&&!o.userData['agentId'])o=o.parent;if(o?.userData['agentId']){latest.current.onSelect(o.userData['agentId']);return;}if(hit.object===floor&&latest.current.moving){latest.current.onMove({x:THREE.MathUtils.clamp(hit.point.x*5+50,4,96),y:THREE.MathUtils.clamp(hit.point.z*6+50,4,96)});return;}}};
    renderer.domElement.addEventListener('pointerdown',onDown);renderer.domElement.addEventListener('pointerup',onClick);
    let narrow = false;
    const resize=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;const nextNarrow=w<500;if(nextNarrow!==narrow){camera.position.sub(controls.target).multiplyScalar(nextNarrow?1.35:1/1.35).add(controls.target);narrow=nextNarrow;}renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()});resize.observe(host);
    function animate(now:number) {
      frame=requestAnimationFrame(animate);
      if(document.hidden||!inView||now-previous<1000/q.fps)return;
      const dt=Math.min((now-previous)/1000,.05);previous=now;const p=latest.current;
      if(p.zoom!==oldZoom){camera.position.sub(controls.target).multiplyScalar(p.zoom>oldZoom?.86:1.16).add(controls.target);oldZoom=p.zoom;}
      if(p.agents!==previousAgents||p.operations!==previousOperations||p.prices!==previousPrices){
        for(const a of p.agents){if(!figures.has(a.id))addAgent(a);const f=figures.get(a.id);if(!f)continue;
          f.summary=agentTradeSummary(a,p.operations,p.prices);
          const signature=`${a.status}:${a.task}`;if(f.taskKey!==signature){f.taskKey=signature;f.mind={...initialMind(),until:now+12000};f.wander=null;f.coffeeDone=false;}
        }
        previousAgents=p.agents;previousOperations=p.operations;previousPrices=p.prices;
      }
      const think=now-lastThink>1000; if(think) lastThink=now;
      for(const a of p.agents){const f=figures.get(a.id);if(!f)continue;const summary=f.summary;
        if(think&&p.autonomous&&!p.paused&&!testRoutes.has(a.id)){const next=decide(a,f.mind,now,summary.operating,Math.random);if(next.activity!==f.mind.activity||!f.wander){f.wander=nearestWalkable(pointIn(activityRoom(a,next.activity),Math.random));f.coffeeDone=false;}f.mind=next;}
        const fixture=testRoutes.get(a.id);const activity=fixture?'chat':p.autonomous?f.mind.activity:'chat';
        const previousSeat=f.group.userData['seatedAt'] as OfficeSeat|undefined;
        const leavingSeat=f.animation.seated>0?previousSeat?.id:undefined;
        const room=fixture?null:summary.operating?'trading':!p.autonomous?null:activity==='work'?activityRoom(a,'work'):activity==='meeting'?'meeting':activity==='rest'||activity==='coffee'&&f.coffeeDone?'lounge':null;
        f.seat=room&&room!=='corridor'&&room!=='reception'?reserveSeat(a.id,room,occupiedSeats,leavingSeat)??null:null;
        if(!room)for(const [id,owner]of occupiedSeats)if(owner===a.id&&id!==leavingSeat)occupiedSeats.delete(id);
        f.destination=fixture?.to??f.seat?.approachPoint??(activity==='coffee'&&!f.coffeeDone?{x:86,y:79}:p.autonomous&&f.wander?f.wander:nearestWalkable(a.pos));const destination=nearestWalkable(f.destination);
        const key=`${destination.x},${destination.y}`;
        if(f.yieldingTo&&!f.route.length){const blocker=figures.get(f.yieldingTo);if(!blocker||f.group.position.distanceTo(blocker.group.position)>1.6||!blocker.route.length){f.yieldingTo=null;f.target='';}}
        if(key!==f.target&&f.animation.seated===0&&!f.yieldingTo){const from={x:f.group.position.x*5+50,y:f.group.position.z*6+50};f.route=officeRoute(from,destination).map(world);f.target=key;}
        const target=f.route[0];let walking=false;
        const wantsMove=key!==f.target||f.route.length>0;
        const arrived=Math.hypot(f.group.position.x-world(destination).x,f.group.position.z-world(destination).z)<.04;
        if(!p.paused)f.animation=stepAnimation(f.animation,dt,wantsMove,!!f.seat&&!wantsMove&&(arrived||f.animation.seated>0),activity==='meeting'||room==='meeting'?'meeting':activity==='rest'||activity==='coffee'&&f.coffeeDone?'break':activity==='coffee'?'coffee':'work');
        if(!p.paused&&key!==f.target&&previousSeat){f.group.position.copy(world(previousSeat.exitPoint).lerp(world(previousSeat.seatPoint),f.animation.seated));if(f.animation.seated===0){if(f.seat?.id!==previousSeat.id)occupiedSeats.delete(previousSeat.id);delete f.group.userData['seatedAt'];}}
        if(target&&!p.paused&&f.animation.seated===0){movement.copy(target).sub(f.group.position);const distance=movement.length();const direction=Math.atan2(movement.x,movement.z);const angle=Math.atan2(Math.sin(direction-f.group.rotation.y),Math.cos(direction-f.group.rotation.y));f.group.rotation.y=turnToward(f.group.rotation.y,direction,dt);
          const current={x:f.group.position.x*5+50,y:f.group.position.z*6+50};const door=approachingDoor(current);const doorReady=door<0||doors[door]?.group.rotation.y>1.2;
          let remaining=distance;for(let i=1;i<f.route.length&&remaining<.5;i++)remaining+=f.route[i-1].distanceTo(f.route[i]);
          f.speed=smoothSpeed(f.speed,movementSpeed(remaining,angle),dt);
          const next=f.group.position.clone().add(movement.normalize().multiplyScalar(Math.min(dt*f.speed,distance)));
          const nextPoint={x:next.x*5+50,y:next.z*6+50};const others=[...figures.values()].filter(o=>o!==f&&o.animation.seated===0).map(o=>({x:o.group.position.x*5+50,y:o.group.position.z*6+50}));
          if(distance<.03&&clearSegment(current,{x:target.x*5+50,y:target.z*6+50})&&canAdvance(current,{x:target.x*5+50,y:target.z*6+50},others)){f.group.position.copy(target);f.route.shift();f.blockedFor=0;}else if(doorReady&&clearSegment(current,nextPoint)&&canAdvance(current,nextPoint,others)){walking=true;f.group.position.copy(next);f.blockedFor=0;}else if(doorReady){
            f.blockedFor+=dt;
            if(f.blockedFor>.8&&!f.yieldingTo){
              const near=[...figures.entries()].filter(([,o])=>o!==f&&o.animation.seated===0&&Math.hypot(o.group.position.x*5+50-nextPoint.x,(o.group.position.z*6+50-nextPoint.y)*5/6)<4).map(([id])=>id);
              const blocker=figures.get(near.slice().sort()[0]??'');
              const passage=blocker?[blocker.group.position,...blocker.route].map(v=>({x:v.x*5+50,y:v.z*6+50})):[];
              const retreat=shouldYield(a.id,near)?yieldRoute(current,nextPoint,others,passage):[];
              if(retreat.length){f.yieldingTo=near.slice().sort()[0]??null;f.route=retreat.map(world);f.blockedFor=0;}
              else if(f.blockedFor>1.5&&f.blockedFor<1.5+dt){const detour=officeRoute(current,destination,others);if(detour.length)f.route=detour.map(world);}
            }
          }
        }
        f.walking=walking;if(!walking&&f.animation.state==='WALKING')f.animation={...f.animation,state:'IDLE'};const seated=f.animation.seated>.99;
        if(f.seat&&!wantsMove&&(arrived||f.animation.seated>0)&&!p.paused){f.group.userData['seatedAt']=f.seat;const at=world(f.seat.approachPoint).lerp(world(f.seat.seatPoint),f.animation.seated);f.group.position.copy(at);if(!p.paused)f.group.rotation.y=turnToward(f.group.rotation.y,f.seat.facing,dt);}
        if(!p.paused&&activity==='coffee'&&!f.coffeeDone&&!wantsMove&&arrived&&f.animation.elapsed>2){f.coffeeDone=true;f.cup.visible=true;}
        if(!walking&&!p.paused)f.speed=smoothSpeed(f.speed,0,dt);
        f.body.position.y=0;f.avatar?.update(dt,f.animation,walking,p.paused,walking?f.speed:0);
        f.head.rotation.y=reduced||p.paused?0:Math.sin(now*.001)*.08;
        f.legs.forEach((leg,i)=>{leg.rotation.x=-1.3*f.animation.seated+(walking&&!reduced?Math.sin(now*.012+i*Math.PI)*.55:0);leg.position.z=.2*f.animation.seated;});
        f.arms.forEach((arm,i)=>{const typing=f.animation.state==='TYPING',mouse=f.animation.state==='USING_MOUSE';arm.rotation.x=seated?-1.05+(reduced||p.paused?0:typing?Math.sin(now*.009+i*Math.PI)*.1:mouse&&i===1?Math.sin(now*.003)*.06:0):walking&&!reduced?Math.sin(now*.012+i*Math.PI)*.3:f.animation.state==='INTERACTING'?-1:0;});
        if(f.arms[1]&&f.cup.visible&&seated&&!reduced&&!p.paused){f.arms[1].rotation.x=-1.3+Math.sin(now*.0015)*.4;f.cup.position.y=1.25+Math.sin(now*.0015)*.15;}
        const op=p.operations.find(o=>o.agentId===a.id&&o.status==='closed'&&o.closedAt&&Date.now()-o.closedAt<15000);
        const closedNet=op?netPnlOf(op):null;
        if(op&&!f.seen.has(op.id)&&closedNet!==null){f.seen.add(op.id);f.notices.push({text:`${closedNet>=0?'✓ +':'⚠ '}${p.hideValues?'••••':closedNet.toFixed(2)} USDT net · ${op.symbol}\n${op.simulated?'SIMULADO':'BACKEND'} · ${new Date(op.closedAt??0).toLocaleTimeString('pt-BR')}`,kind:closedNet>=0?'profit':'loss'});}
        for(const event of p.events.slice(0,4)){if(event.agentId===a.id&&!f.seen.has(event.id)&&Date.now()-event.ts<5000){f.seen.add(event.id);f.notices.push({text:`${p.connected?'BACKEND':'DEMO'} · ${event.kind==='miss'?'⚠':'✓'} ${event.message.slice(0,60)}`,kind:'info'});}}
        if(f.notices.length>3)f.notices=f.notices.slice(-3);
        if(!p.paused&&now>f.noticeUntil){const notice=f.notices.shift();f.bubble.textContent=notice?.text??'';f.bubble.dataset['kind']=notice?.kind??'info';f.noticeUntil=notice?now+3000:0;}
        f.bubble.style.opacity=String(f.noticeUntil?Math.max(0,Math.min(1,(f.noticeUntil-now)/600,(3000-(f.noticeUntil-now))/200)):0);
        if(f.label.dataset['seated']!==String(seated))f.label.dataset['seated']=String(seated);
        f.label.dataset['state']=f.animation.state;
        f.accent.visible=a.id===p.selected;
      }
      controls.update();
      if(now-lastLabels>=q.labelMs){lastLabels=now;const width=host.clientWidth,height=host.clientHeight;
        const ordered=p.agents.slice().sort((a,b)=>Number(Boolean(figures.get(b.id)?.summary.operating&&figures.get(b.id)?.summary.symbol&&!figures.get(b.id)?.summary.closed))-Number(Boolean(figures.get(a.id)?.summary.operating&&figures.get(a.id)?.summary.symbol&&!figures.get(a.id)?.summary.closed))||Number(b.id===p.selected)-Number(a.id===p.selected));
        const placements:{label:HTMLDivElement;x:number;y:number;selected:boolean}[]=[];
        // Write changed text first, then measure all labels, avoiding interleaved layout flushes.
        for(const a of ordered){const f=figures.get(a.id);if(!f)continue;const summary=f.summary;
          const result=officeResult(summary,p.hideValues);
          const accumulated=officeAccumulated(summary,p.hideValues);
          f.label.dataset['operating']=String(summary.operating&&Boolean(summary.symbol)&&!summary.closed);
          const activity=f.yieldingTo?'⇄ Dando passagem':f.blockedFor>.25?'◷ Aguardando passagem':f.walking?'↗ Caminhando':summary.hasPosition?'▣ Operando':p.autonomous?ACTIVITY_LABEL[f.mind.activity]:STATUS_LABEL[a.status]==='Operando'?'Monitorando mercado':STATUS_LABEL[a.status];
          const lines=[a.name,activity,officePosition(summary),summary.hasPosition?`${summary.symbol?.replace('USDT','')}/USDT · ${summary.simulated?'SIMULADO':'BACKEND'} · Aberto: ${result.text}`:'',accumulated.text];
          Array.from(f.label.children).forEach((line,i)=>{const text=lines[i]??'';if(line.textContent!==text)line.textContent=text;});
          const pnl=accumulated.kind,selected=String(a.id===p.selected);
          if(f.label.dataset['pnl']!==pnl)f.label.dataset['pnl']=pnl;
          if(f.label.dataset['selected']!==selected)f.label.dataset['selected']=selected;
          projected.copy(f.group.position);projected.y+=2.65;projected.project(camera);
          f.bubble.style.transform=`translate(-50%,-100%) translate(${Math.max(110,Math.min(width-110,(projected.x*.5+.5)*width)).toFixed(1)}px,${((-projected.y*.5+.5)*height-45-Math.max(0,3000-(f.noticeUntil-now))*.005).toFixed(1)}px)`;
          placements.push({label:f.label,x:(projected.x*.5+.5)*width,y:(-projected.y*.5+.5)*height,selected:a.id===p.selected});
        }
        const occupied:{x:number;y:number;w:number;h:number}[]=[];
        const updates=placements.map(({label,x,y,selected})=>{const w=label.offsetWidth,h=label.offsetHeight;
          x=Math.max(w/2+4,Math.min(width-w/2-4,x));y=Math.max(h+4,Math.min(height-4,y));
          const operating=label.dataset['operating']==='true';
          const overlapsAt=(yy:number)=>occupied.some(r=>x-w/2<r.x+r.w+4&&x+w/2+4>r.x&&yy-h<r.y+r.h+4&&yy+4>r.y);
          if(operating||selected){const anchorX=x,anchorY=y;let found=false;for(const yy of [anchorY,...occupied.flatMap(r=>[r.y-6,r.y+r.h+h+6]),h+4,height-4]){for(const xx of [anchorX,w/2+4,width-w/2-4]){x=Math.max(w/2+4,Math.min(width-w/2-4,xx));const candidate=Math.max(h+4,Math.min(height-4,yy));if(!overlapsAt(candidate)){y=candidate;found=true;break;}}if(found)break;}}
          const overlaps=overlapsAt(y);
          if(!overlaps||selected||operating)occupied.push({x:x-w/2,y:y-h,w,h});
          return {label,transform:`translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`,visibility:overlaps&&!selected&&!operating?'hidden':'visible'};});
        for(const u of updates){if(u.label.style.transform!==u.transform)u.label.style.transform=u.transform;if(u.label.style.visibility!==u.visibility)u.label.style.visibility=u.visibility;}
      }
      for(const d of doors){const near=[...figures.values()].some(f=>Math.abs(f.group.position.x-d.x)<1.5&&Math.abs(f.group.position.z-d.z)<2.4&&f.route.length>0);d.group.rotation.y=THREE.MathUtils.lerp(d.group.rotation.y,near?Math.PI/2:0,dt*9);}
      if(think){coffeeLight.visible=[...figures.values()].some(f=>f.animation.state==='INTERACTING');for(const [key,screen]of screens){const [x,z]=key.split(',').map(Number);const occupant=[...figures.entries()].find(([,f])=>f.seat&&Math.abs((f.seat.seatPoint.x-50)/5-x)<.1&&Math.abs((f.seat.seatPoint.y-50)/6-(z+1.1))<.1);const a=p.agents.find(a=>a.id===occupant?.[0]);const signature=`${a?.id}:${a?.task}:${p.connected}`;if(signature===screen.owner)continue;screen.owner=signature;const ctx=screen.ctx;ctx.fillStyle=colors['background'].getStyle();ctx.fillRect(0,0,256,160);ctx.fillStyle=colors['foreground'].getStyle();ctx.font='18px monospace';ctx.fillText(a?.name??'Estação livre',10,24);ctx.font='12px monospace';ctx.fillStyle=colors['info'].getStyle();ctx.fillText(p.connected?'BACKEND':'DEMONSTRAÇÃO',10,44);if(a){ctx.fillStyle=colors['foreground'].getStyle();const task=a.task;for(let i=0;i<3;i++)ctx.fillText(task.slice(i*27,(i+1)*27),10,72+i*22);ctx.fillStyle=colors['primary'].getStyle();ctx.fillText(a.status==='trading'?'Monitorando mercado':/cod|program|desenvolv/i.test(task)?'</> Desenvolvimento':a.status==='researching'?'Pesquisa / fontes':'Análise quantitativa',10,148);}screen.texture.needsUpdate=true;}}
      renderer.render(scene,camera);if(character&&host.dataset['sceneReady']!=='1')host.dataset['sceneReady']='1';
    }frame=requestAnimationFrame(animate);
    if(import.meta.env.DEV){const debug={get state(){return [...figures.entries()].map(([id,f])=>({id,state:f.animation.state,seat:f.seat?.id,pos:{x:f.group.position.x*5+50,y:f.group.position.z*6+50},heading:f.group.rotation.y,speed:f.speed,route:f.route.length,destination:f.destination,walkable:clearSegment({x:f.group.position.x*5+50,y:f.group.position.z*6+50},{x:f.group.position.x*5+50,y:f.group.position.z*6+50}),seated:f.animation.seated,yieldingTo:f.yieldingTo,blockedFor:f.blockedFor}));},scenario(routes:{id:string;from:Point;to:Point}[]){testRoutes.clear();for(const route of routes){const f=figures.get(route.id);if(!f||!clearSegment(route.from,route.from)||!clearSegment(route.to,route.to))throw Error('Invalid office fixture');for(const [seat,owner]of occupiedSeats)if(owner===route.id)occupiedSeats.delete(seat);f.group.position.copy(world(route.from));f.animation=initialAnimation();f.route=[];f.seat=null;f.target='';f.yieldingTo=null;f.blockedFor=0;delete f.group.userData['seatedAt'];testRoutes.set(route.id,route);}},clearScenario(){testRoutes.clear();for(const f of figures.values()){f.target='';f.yieldingTo=null;}},get render(){return renderer.info.render;}};(window as unknown as {__office?:typeof debug}).__office=debug;}
    return()=>{disposed=true;figures.forEach(f=>f.avatar?.dispose());character?.dispose();cancelAnimationFrame(frame);resize.disconnect();visibility.disconnect();controls.dispose();sceneTextures.forEach(t=>t.dispose());renderer.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());figures.forEach(f=>{f.label.remove();f.bubble.remove();});renderer.domElement.remove();if(import.meta.env.DEV)delete (window as unknown as {__office?:unknown}).__office;};
  },[]);
  return <div ref={mount} className="office-scene" />;
}
