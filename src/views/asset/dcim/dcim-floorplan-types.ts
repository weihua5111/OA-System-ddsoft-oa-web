/**
 * 依赖：无（纯类型与纯函数）。
 * 被依赖：DcimFloorplan.vue。
 * 约束：图纸文档是前后端唯一交换格式；自动出图只读取机柜台账，不写回 dcimState。
 */

export type FloorplanCategory =
  'building' | 'rack' | 'power' | 'cooling' | 'safety' | 'sensor' | 'cable' | 'annotation';

export interface FloorplanLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
}

export interface FloorplanItem {
  id: string;
  symbolId: string;
  layerId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  label: string;
  status: '正常' | '告警' | '离线' | '维护';
  refId?: string;
  refType?: 'rack' | 'device' | 'point';
}

export interface FloorplanDoc {
  version: number;
  canvas: { width: number; height: number; grid: number };
  layers: FloorplanLayer[];
  items: FloorplanItem[];
}

const LAYERS: FloorplanLayer[] = [
  { id: 'building', name: '建筑结构', visible: true, locked: false },
  { id: 'rack', name: '机柜设备', visible: true, locked: false },
  { id: 'power', name: '供配电', visible: true, locked: false },
  { id: 'cooling', name: '制冷', visible: true, locked: false },
  { id: 'safety', name: '消防安防', visible: true, locked: false },
  { id: 'sensor', name: '环境监测', visible: true, locked: false },
  { id: 'cable', name: '综合布线', visible: true, locked: false },
  { id: 'annotation', name: '标注', visible: true, locked: false }
];

export function createEmptyDoc(): FloorplanDoc {
  return {
    version: 1,
    canvas: { width: 1200, height: 760, grid: 20 },
    layers: LAYERS.map(l => ({ ...l })),
    items: []
  };
}

let seq = 0;
function item(
  partial: Omit<FloorplanItem, 'id' | 'rotation' | 'label' | 'status' | 'w' | 'h'> & Partial<FloorplanItem>
): FloorplanItem {
  seq += 1;
  return {
    id: `fp-${Date.now().toString(36)}-${seq}`,
    w: 64,
    h: 96,
    rotation: 0,
    label: '',
    status: '正常',
    ...partial
  };
}

function rackStatus(value: string | undefined): FloorplanItem['status'] {
  if (value === '告警' || value === 'alarm') return '告警';
  if (value === '离线' || value === 'OFFLINE') return '离线';
  if (value === '维护' || value === 'MAINTAIN') return '维护';
  return '正常';
}

interface RackLike {
  id?: string;
  rackCode?: string;
  rackName?: string;
  rowNo?: string;
  colNo?: number;
  status?: string;
}

/** 按 rowNo/colNo 自动排布机柜；没有坐标的机柜按编码顺序补位，不修改源数据。 */
export function autoLayoutDoc(racks: readonly RackLike[]): FloorplanDoc {
  const doc = createEmptyDoc();
  doc.items.push(
    item({ symbolId: 'room.boundary', layerId: 'building', x: 80, y: 60, w: 1040, h: 640, label: '主机房' })
  );
  doc.items.push(
    item({ symbolId: 'room.aisle', layerId: 'cooling', x: 340, y: 210, w: 520, h: 70, label: '冷通道 A' })
  );
  doc.items.push(
    item({ symbolId: 'room.aisle', layerId: 'cooling', x: 340, y: 470, w: 520, h: 70, label: '冷通道 B' })
  );
  doc.items.push(item({ symbolId: 'power.ups', layerId: 'power', x: 100, y: 100, w: 72, h: 90, label: 'UPS-01' }));
  doc.items.push(item({ symbolId: 'power.board', layerId: 'power', x: 100, y: 230, w: 72, h: 90, label: '低压配电' }));
  doc.items.push(
    item({ symbolId: 'cooling.ac', layerId: 'cooling', x: 1020, y: 110, w: 90, h: 110, label: '精密空调-01' })
  );
  doc.items.push(
    item({ symbolId: 'cooling.ac', layerId: 'cooling', x: 1020, y: 480, w: 90, h: 110, label: '精密空调-02' })
  );

  const groups = new Map<string, RackLike[]>();
  racks.forEach((rack, index) => {
    const row = rack.rowNo || (rack.rackCode || rack.id || `R${index}`).slice(0, 1).toUpperCase();
    const list = groups.get(row) ?? [];
    list.push(rack);
    groups.set(row, list);
  });
  const rows = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  rows.forEach(([row, list], rowIndex) => {
    doc.items.push(
      item({
        symbolId: 'annot.text',
        layerId: 'annotation',
        x: 260,
        y: 118 + rowIndex * 150,
        w: 120,
        h: 24,
        label: `${row} 列`
      })
    );
    list.forEach((rack, colIndex) => {
      const col = rack.colNo || colIndex + 1;
      const status = rackStatus(rack.status);
      doc.items.push(
        item({
          symbolId: 'rack.42u',
          layerId: 'rack',
          x: 280 + (col - 1) * 86,
          y: 140 + rowIndex * 150,
          w: 60,
          h: 96,
          label: rack.rackCode || rack.rackName || rack.id || '',
          status,
          refId: rack.rackCode || rack.id,
          refType: 'rack'
        })
      );
    });
  });
  doc.items.push(item({ symbolId: 'annot.north', layerId: 'annotation', x: 1060, y: 40, w: 48, h: 48 }));
  doc.items.push(
    item({ symbolId: 'annot.title', layerId: 'annotation', x: 80, y: 710, w: 260, h: 32, label: '数据中心机房平面图' })
  );
  return doc;
}

export function parseDoc(raw: string | undefined | null): FloorplanDoc | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as FloorplanDoc;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.items) || !Array.isArray(parsed.layers)) return null;
    return parsed;
  } catch {
    return null;
  }
}
