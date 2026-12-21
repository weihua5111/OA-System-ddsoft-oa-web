<script setup lang="ts">
// 20261220-chenweihua：备件详情抽屉（档案信息 + 单备件出入库与批次追溯）。
// 依赖：naive-ui、@/service/api/asset、demo/index、demo/m2-map。被依赖：spare.vue。
// 约束：演示态读 db.spareTxns；后台态按备件 id 调 getSpareTxns 真接口，失败只置空态。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns } from 'naive-ui';
import { getSpareTxns } from '@/service/api/asset';
import { db, fmtMoney } from '../demo';
import { type SpareTxnRow, mapSpareTxnVO } from '../demo/m2-map';
import { isBackendMode } from '../demo/source';
import type { SparePart } from '../demo/types';

const props = defineProps<{
  show: boolean;
  part: SparePart | null;
  columns: DataTableColumns<any>;
}>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();
defineOptions({ name: 'SpareDetailDrawer' });

const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const txns = ref<SpareTxnRow[]>([]);
let seq = 0;

/** 打开或切换备件时加载流水：演示态直接过滤 db，后台态按备件 id 拉真接口 */
watch(
  () => props.part,
  async part => {
    seq += 1;
    const cur = seq;
    if (!part) {
      txns.value = [];
      return;
    }
    if (!isBackendMode()) {
      txns.value = db.spareTxns.filter(t => t.partCode === part.code);
      return;
    }
    try {
      const list = await getSpareTxns(part.id);
      if (cur === seq) txns.value = list.map(mapSpareTxnVO);
    } catch {
      // 请求层已原样弹出后端错误，流水区显示空态
      if (cur === seq) txns.value = [];
    }
  },
  { immediate: true }
);
</script>

<template>
  <NDrawer v-model:show="showProxy" :width="760" placement="right">
    <NDrawerContent v-if="part" :title="`${part.name} · ${part.code}`" closable>
      <NDescriptions :column="2" size="small" label-placement="left" bordered>
        <NDescriptionsItem label="规格">{{ part.spec }}</NDescriptionsItem>
        <NDescriptionsItem label="单位">{{ part.unit }}</NDescriptionsItem>
        <NDescriptionsItem label="ABC / 关键">
          {{ part.abc }} 类 / {{ part.critical ? '关键备件' : '一般' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="单价">{{ fmtMoney(part.price) }}</NDescriptionsItem>
        <NDescriptionsItem label="现有 / 预留 / 可用">
          {{ part.onHand }} / {{ part.reserved }} / {{ part.onHand - part.reserved }}
        </NDescriptionsItem>
        <NDescriptionsItem label="安全库存 / 再订货点">
          {{ part.safetyStock }} / {{ part.reorderPoint }}
        </NDescriptionsItem>
        <NDescriptionsItem label="采购提前期">{{ part.leadTimeDays }} 天</NDescriptionsItem>
        <NDescriptionsItem label="库位">{{ part.location }}</NDescriptionsItem>
        <NDescriptionsItem label="最近出入库">{{ part.lastTxnDate }}</NDescriptionsItem>
        <NDescriptionsItem label="无消耗天数">{{ part.noTxnDays }} 天</NDescriptionsItem>
      </NDescriptions>

      <div class="block-title">出入库与批次追溯（{{ txns.length }}）</div>
      <NDataTable size="small" :bordered="false" :columns="columns" :data="txns" :row-key="(r: any) => r.id" />
      <NEmpty v-if="!txns.length" description="暂无出入库记录" size="small" />

      <div class="rule-note">
        规则：出库使用条件更新保证不为负；工单创建可预留备件，取消时释放预留；呆滞备件生成处置建议（调拨/退货/报废）。
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>
