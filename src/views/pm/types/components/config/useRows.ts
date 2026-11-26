/**
 * 明细行新增反馈（20261127-chenweihua）
 * 指引硬规则 9：新增行即时 scrollIntoView({behavior:'auto'}) + 高亮一次。
 * 行 DOM id 约定 `${prefix}-${row.rowId}`，flashed 命中时挂 row-flash 类做背景渐隐。
 */
import { nextTick, ref } from 'vue';

export function useRowFlash(prefix: string) {
  const flashed = ref('');

  function flash(id: string): void {
    flashed.value = id;
    nextTick(() => {
      document.getElementById(`${prefix}-${id}`)?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    });
  }

  return { flashed, flash };
}
