// 图纸 → 3D 扩展物件共享层：图纸页把「手动新增」的图元映射为扩展物件写入本 store，
// 3D 页读取并生成三维实体；点击扩展物件可回图纸定位。纯前端展示层，不写库、不冒充台账设备。
// 依赖：vue。被依赖：DcimFloorplan（写）、DcimSpace（读）。
import { ref } from 'vue';

/** 扩展物件：由图纸图元映射，坐标归一化到机房米制 */
export interface DcimExtra {
  id: string;
  symbolId: string;
  label: string;
  status: '正常' | '告警' | '离线' | '维护';
  /** 机房坐标（米），由图纸像素坐标归一化 */
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** 来源图纸图元 ID，用于回定位 */
  sourceItemId: string;
}

/** 图纸 → 3D 扩展物件集合（展示层共享，切换页签不丢） */
export const dcimExtras = ref<DcimExtra[]>([]);

/** 用新集合替换扩展物件 */
export function setDcimExtras(items: DcimExtra[]): void {
  dcimExtras.value = [...items];
}

/** 清空扩展物件 */
export function clearDcimExtras(): void {
  dcimExtras.value = [];
}
