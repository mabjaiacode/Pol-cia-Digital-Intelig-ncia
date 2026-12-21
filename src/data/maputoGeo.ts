import { MaputoDistrictId } from '../types';

export interface DistrictGeo {
  id: MaputoDistrictId;
  shortName: string;
  description: string;
  polygon: string; // SVG points in 680 x 520 viewBox
  labelX: number;
  labelY: number;
  centerLat: number;
  centerLng: number;
  neighborhoods: string[];
  defaultReferencePoints: string[];
}

export const MAPUTO_VIEWBOX = { width: 680, height: 520 };

// Geographic bounding box covering Maputo continental + KaTembe + KaNyaka
export const MAPUTO_BOUNDS = {
  minLat: -26.13,
  maxLat: -25.82,
  minLng: 32.51,
  maxLng: 32.97,
};

export function latLngToSvg(lat: number, lng: number): { x: number; y: number } {
  // Custom piecewise projection keeping KaMpfumo/urban core generously scaled and KaNyaka clearly visible on the right
  if (lng > 32.78) {
    // KaNyaka island zone mapped to x: 540..630
    const nx = (lng - 32.85) / 0.11;
    const ny = (MAPUTO_BOUNDS.maxLat - lat) / (MAPUTO_BOUNDS.maxLat - MAPUTO_BOUNDS.minLat);
    return {
      x: Math.round(545 + Math.max(-0.2, Math.min(1.1, nx)) * 85),
      y: Math.round(135 + Math.max(0, Math.min(1, ny)) * 220),
    };
  }
  const urbanMinLng = 32.51;
  const urbanMaxLng = 32.68;
  const urbanMinLat = -26.07;
  const urbanMaxLat = -25.83;

  const nx = (lng - urbanMinLng) / (urbanMaxLng - urbanMinLng);
  const ny = (urbanMaxLat - lat) / (urbanMaxLat - urbanMinLat);
  return {
    x: Math.round(45 + Math.max(0, Math.min(1, nx)) * 340),
    y: Math.round(45 + Math.max(0, Math.min(1, ny)) * 425),
  };
}

export function svgToLatLng(x: number, y: number): { lat: number; lng: number } {
  if (x >= 500) {
    const nx = (x - 545) / 85;
    const ny = (y - 135) / 220;
    return {
      lat: Number((MAPUTO_BOUNDS.maxLat - ny * (MAPUTO_BOUNDS.maxLat - MAPUTO_BOUNDS.minLat)).toFixed(5)),
      lng: Number((32.85 + nx * 0.11).toFixed(5)),
    };
  }
  const urbanMinLng = 32.51;
  const urbanMaxLng = 32.68;
  const urbanMinLat = -26.07;
  const urbanMaxLat = -25.83;

  const nx = (x - 45) / 340;
  const ny = (y - 45) / 425;
  return {
    lat: Number((urbanMaxLat - ny * (urbanMaxLat - urbanMinLat)).toFixed(5)),
    lng: Number((urbanMinLng + nx * (urbanMaxLng - urbanMinLng)).toFixed(5)),
  };
}

export const MAPUTO_DISTRICTS: DistrictGeo[] = [
  {
    id: MaputoDistrictId.KAMUBUKWANA,
    shortName: 'KaMubukwana',
    description: 'Corredor noroeste e acessos pela EN1 / Av. de Moçambique.',
    polygon: '58,72 178,52 212,115 198,195 112,238 48,180',
    labelX: 124,
    labelY: 145,
    centerLat: -25.892,
    centerLng: 32.548,
    neighborhoods: ['Zimpeto', 'Magoanine A', 'Magoanine B', 'Bagamoyo', 'Inhagoia', 'Luis Cabral', 'Jardim', 'George Dimitrov'],
    defaultReferencePoints: ['Mercado do Zimpeto', 'Terminal Interprovincial', 'Rotunda do Jardim', 'Av. de Moçambique Km 9'],
  },
  {
    id: MaputoDistrictId.KAMAVOTA,
    shortName: 'KaMavota',
    description: 'Faixa nordeste entre o Aeroporto, Costa do Sol e Hulene.',
    polygon: '178,52 336,44 374,108 358,194 276,202 212,115',
    labelX: 282,
    labelY: 118,
    centerLat: -25.886,
    centerLng: 32.615,
    neighborhoods: ['Costa do Sol', 'Hulene A', 'Hulene B', 'Mahotas', 'Mavalane A', 'Laulane', 'Albasine', '3 de Fevereiro'],
    defaultReferencePoints: ['Marginal da Costa do Sol', 'Rotunda de Mavalane', 'Mercado de Hulene', 'Praça dos Combatentes'],
  },
  {
    id: MaputoDistrictId.KAMAXAKENI,
    shortName: 'KaMaxakeni',
    description: 'Área urbana densa de transição entre o centro e a periferia norte.',
    polygon: '198,195 276,202 358,194 344,258 262,272 204,254',
    labelX: 278,
    labelY: 232,
    centerLat: -25.932,
    centerLng: 32.603,
    neighborhoods: ['Maxaquene A', 'Maxaquene B', 'Polana Caniço A', 'Polana Caniço B', 'Urbanização', 'Mafalala'],
    defaultReferencePoints: ['Av. Milagre Mabote', 'Mercado de Mafalala', 'Av. Acordos de Lusaka', 'Campus UEM (entrada norte)'],
  },
  {
    id: MaputoDistrictId.NLHAMANKULU,
    shortName: 'Nlhamankulu',
    description: 'Distrito histórico de alta densidade a oeste da Baixa.',
    polygon: '112,238 204,254 262,272 232,334 156,328 118,288',
    labelX: 184,
    labelY: 292,
    centerLat: -25.951,
    centerLng: 32.566,
    neighborhoods: ['Chamanculo A', 'Chamanculo B', 'Alto Maé B', 'Xipamanine', 'Minkadjuíne', 'Munhuana', 'Aeroporto A'],
    defaultReferencePoints: ['Mercado de Xipamanine', 'Mercado do Povo', 'Av. do Trabalho', 'Estação de Chamanculo'],
  },
  {
    id: MaputoDistrictId.KAMPFUMO,
    shortName: 'KaMpfumo',
    description: 'Centro administrativo, Baixa, Sommerschield e Polana Cimento.',
    polygon: '232,334 262,272 344,258 372,278 364,332 308,358 250,352',
    labelX: 306,
    labelY: 308,
    centerLat: -25.969,
    centerLng: 32.587,
    neighborhoods: ['Polana Cimento A', 'Polana Cimento B', 'Sommerschield', 'Central A', 'Central B', 'Alto Maé A', 'Malhangalene', 'Coop'],
    defaultReferencePoints: ['Av. Julius Nyerere', 'Praça da Independência', 'Av. 24 de Julho', 'Mercado Central da Baixa', 'Avenida Marginal'],
  },
  {
    id: MaputoDistrictId.KATEMBE,
    shortName: 'KaTembe',
    description: 'Margem sul da Baía de Maputo, ligada pela Ponte Maputo–KaTembe.',
    polygon: '148,402 252,386 352,402 368,452 296,482 178,476 130,442',
    labelX: 248,
    labelY: 438,
    centerLat: -26.018,
    centerLng: 32.565,
    neighborhoods: ['Incassane', 'Chali', 'Guachene', 'Chamissava', 'Inguide'],
    defaultReferencePoints: ['Ponte Maputo–KaTembe (portagem)', 'Terminal de Ferry KaTembe', 'Estrada para Ponta do Ouro'],
  },
  {
    id: MaputoDistrictId.KANYAKA,
    shortName: 'KaNyaka',
    description: 'Ilha da Inhaca na entrada oriental da Baía de Maputo.',
    polygon: '544,186 588,166 616,198 624,264 596,336 558,342 542,278 552,226',
    labelX: 583,
    labelY: 256,
    centerLat: -26.002,
    centerLng: 32.912,
    neighborhoods: ['Inguane', 'Ribjene', 'Nhaquene'],
    defaultReferencePoints: ['Cais da Inhaca', 'Vila da Inhaca', 'Farol da Ponta'],
  },
];

export const DISTRICT_BY_ID: Record<MaputoDistrictId, DistrictGeo> = MAPUTO_DISTRICTS.reduce(
  (acc, d) => {
    acc[d.id] = d;
    return acc;
  },
  {} as Record<MaputoDistrictId, DistrictGeo>
);
