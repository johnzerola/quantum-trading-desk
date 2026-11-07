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
export const OFFICE_PLAQUES = [
 ['Trading & Operações',-7,-8.85], ['Desenvolvimento & Automação',.5,-8.85], ['Sala de Decisão',7.5,-8.85],
 ['Pesquisa & Notícias',-7,-2.9], ['Laboratório de Risco',4.9,-2.9], ['Quant & Modelagem',8.7,-2.9],
 ['Controle de Qualidade',-4.5,3.2], ['Lounge & Café',6,3.2], ['Trace Office 2.0',-9.2,5],
] as const;