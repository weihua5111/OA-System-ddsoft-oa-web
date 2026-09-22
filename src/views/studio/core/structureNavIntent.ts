/**
 * 20260918-chenweihua
 * rail「图层」点进结构导航器时，打开图层 Tab（文档 17 Q2）。
 * 20260922-chenweihua：F2 重命名意图（切图层 Tab + 内联编辑）。
 */

import { ref } from 'vue';

export type StructureSubTab = 'pages' | 'layers';

/** 非空时 StructureNavigator 消费并清空 */
export const structureSubTabIntent = ref<StructureSubTab | null>(null);

export function requestStructureSubTab(tab: StructureSubTab) {
  structureSubTabIntent.value = tab;
}

/**
 * true 时 StructureNavigator 切到图层 Tab 并触发内联重命名，消费后清 false。
 * 与 structureSubTabIntent 并列：F2 可能在结构导航器尚未挂载时发出。
 */
export const layerRenameIntent = ref(false);

/** F2 / 命令：确保落到图层 Tab 并请求重命名选中项 */
export function requestLayerRename() {
  structureSubTabIntent.value = 'layers';
  layerRenameIntent.value = true;
}
