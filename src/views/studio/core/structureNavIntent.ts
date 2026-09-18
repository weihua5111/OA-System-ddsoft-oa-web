/**
 * 20260918-chenweihua
 * rail「图层」点进结构导航器时，打开图层 Tab（文档 17 Q2）。
 */

import { ref } from 'vue';

export type StructureSubTab = 'pages' | 'layers';

/** 非空时 StructureNavigator 消费并清空 */
export const structureSubTabIntent = ref<StructureSubTab | null>(null);

export function requestStructureSubTab(tab: StructureSubTab) {
  structureSubTabIntent.value = tab;
}
