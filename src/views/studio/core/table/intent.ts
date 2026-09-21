/**
 * 右栏点「编辑表格」时让面板把焦点落到第一格。
 * 20260919-chenweihua
 */

import { ref } from 'vue';

export const tableEditTick = ref(0);

export function requestTableEdit(): void {
  tableEditTick.value += 1;
}
