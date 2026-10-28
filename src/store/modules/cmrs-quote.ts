/**
 * 商机报价草稿（跨页面编辑态）
 *
 * 20261029-chenweihua：原型里「确认报价」与「选择产品」是两个页面
 * （《确认报价》底部有「◀ 重新添加」，跳到《选择产品》选完再回来），
 * 所以「还没提交的那些报价行」必须活得比路由长 —— 放 store，不放组件里。
 *
 * <p>这里只存**草稿**：商机上已保存的报价永远以服务端为准，
 * 草稿在提交成功后清空，避免两处数据各说各话。
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { CrmQuoteLine } from '@/types/api/cmrs';

export const useCrmQuoteStore = defineStore('cmrs-quote', () => {
  /** 草稿所属商机 id */
  const opportunityId = ref<string>('');
  /** 报价行草稿 */
  const lines = ref<CrmQuoteLine[]>([]);
  /** 候选产品（《选择产品》页里挑的那些） */
  const candidates = ref<CrmQuoteLine[]>([]);
  /** 整单折扣（百分数） */
  const orderDiscount = ref<number>(0);

  /** 当前草稿是否属于该商机（跨商机跳转时不能串草稿） */
  function belongsTo(id: string): boolean {
    return Boolean(id) && opportunityId.value === id;
  }

  /** 用服务端数据重置草稿 */
  function start(id: string, initialLines: CrmQuoteLine[], discount: number): void {
    opportunityId.value = id;
    lines.value = initialLines.map(line => ({ ...line }));
    candidates.value = initialLines.map(line => ({ ...line }));
    orderDiscount.value = discount;
  }

  /** 追加产品行（《选择产品》勾选后带回）；同一产品已在报价里就跳过 */
  function append(nextLines: CrmQuoteLine[]): void {
    nextLines.forEach(line => {
      const exists = lines.value.some(
        item => item.productNo === line.productNo && item.productName === line.productName
      );
      if (!exists) lines.value.push({ ...line });
    });
  }

  /** 移除指定下标的行 */
  function removeAt(index: number): void {
    lines.value = lines.value.filter((_item, idx) => idx !== index);
  }

  /** 覆盖候选产品 */
  function setCandidates(nextLines: CrmQuoteLine[]): void {
    candidates.value = nextLines.map(line => ({ ...line }));
  }

  /** 新增候选产品 */
  function addCandidate(line: CrmQuoteLine): void {
    candidates.value = [...candidates.value, { ...line }];
  }

  /** 移除候选产品 */
  function removeCandidate(index: number): void {
    candidates.value = candidates.value.filter((_item, idx) => idx !== index);
  }

  /** 清空草稿（提交成功后调用） */ function reset(): void {
    opportunityId.value = '';
    lines.value = [];
    candidates.value = [];
    orderDiscount.value = 0;
  }

  const count = computed(() => lines.value.length);

  return {
    opportunityId,
    lines,
    candidates,
    orderDiscount,
    count,
    belongsTo,
    start,
    append,
    removeAt,
    setCandidates,
    addCandidate,
    removeCandidate,
    reset
  };
});
