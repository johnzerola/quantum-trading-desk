/** World coordinates shared by the room renderer and navigation grid. */
export const OFFICE_STATIONS = [
  { id:'trade-1', x:-8, z:-6.5, room:'trading' as const },
  { id:'trade-2', x:-5, z:-6.5, room:'trading' as const },
  { id:'dev-1', x:-.5, z:-6.5, room:'development' as const },
  { id:'dev-2', x:2.5, z:-6.5, room:'development' as const },
  { id:'research-1', x:-8, z:-.4, room:'research' as const },
  { id:'research-2', x:-5, z:-.4, room:'research' as const },
  { id:'risk-1', x:5.1, z:-.4, room:'risk' as const },
  { id:'quant-1', x:8.5, z:-.4, room:'quant' as const },
  { id:'quality-1', x:-5.5, z:5.5, room:'quality' as const },
  { id:'quality-2', x:-2.5, z:5.5, room:'quality' as const },
];
export const OFFICE_PARTITIONS = [
  {x:-3,z:-6.4,w:.12,d:4.7}, {x:4,z:-6.4,w:.12,d:4.7},
  {x:-7.8,z:-3.5,w:6.4,d:.12}, {x:.4,z:-3.5,w:4.8,d:.12}, {x:8.2,z:-3.5,w:5.6,d:.12},
  {x:-3,z:-.4,w:.12,d:3.3}, {x:3.2,z:-.4,w:.12,d:3.3},
  {x:-7.8,z:3,w:6.4,d:.12}, {x:7.8,z:3,w:6.4,d:.12},
  {x:-7.5,z:7.2,w:.12,d:5}, {x:.7,z:7,w:.12,d:4.6},
];
export const OFFICE_PORTALS = [{x:-3,z:-3.2},{x:4,z:-3.2},{x:-3,z:2.2},{x:3.2,z:2.2},{x:.7,z:4}];
export const OFFICE_MEETING_CHAIRS = [[5.6,-6],[9,-6],[7.3,-4.1]] as const;
export const OFFICE_PLANTS = [[-10,-8],[3,-8],[-10,1],[2.9,3],[10,-8],[-10,10],[1,10],[10,3],[-2.1,-2.8]] as const;
export const OFFICE_SHELVES = [[-3.7,-8.5],[-4,1.8],[4.1,-2.8],[-6,3.6]] as const;
/** All ground-level footprints, including optional decorations, stay blocked in every quality mode. */
export const OFFICE_FURNITURE = [
 {x:7.3,z:-6,w:2.3,d:2}, {x:0,z:.3,w:2.2,d:2.2},
 ...[[-1.65,.3],[1.65,.3],[0,1.9]].map(([x,z])=>({x,z,w:.9,d:.8})),
 {x:4,z:7,w:3.6,d:1.2}, {x:4,z:9,w:1.8,d:1.8}, {x:7,z:9.25,w:1.2,d:1.5},
 {x:9.5,z:6.5,w:1.5,d:4.1}, {x:9.8,z:9.5,w:.9,d:.85}, {x:-9.1,z:7.4,w:2.45,d:1.1},
 ...[5.6,7.2,8.5].map(z=>({x:8.2,z,w:.56,d:.56})),
 ...OFFICE_PLANTS.map(([x,z])=>({x,z,w:.6,d:.6})),
 ...OFFICE_SHELVES.map(([x,z])=>({x,z:z+.1,w:1.4,d:.6})),
 ...OFFICE_STATIONS.map(s=>({x:s.x,z:s.z+1.1,w:.85,d:.8})),
 ...OFFICE_MEETING_CHAIRS.map(([x,z])=>({x,z,w:.85,d:.8})),
];
export const OFFICE_PLAQUES = [
 ['Trading & Operações',-7,-8.85], ['Desenvolvimento & Automação',.5,-8.85], ['Sala de Decisão',7.5,-8.85],
 ['Pesquisa & Notícias',-7,-2.9], ['Laboratório de Risco',4.9,-2.9], ['Quant & Modelagem',8.7,-2.9],
 ['Controle de Qualidade',-4.5,3.2], ['Lounge & Café',6,3.2], ['Trace Office 2.0',-9.2,5],
] as const;