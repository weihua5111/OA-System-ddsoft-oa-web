<script setup lang="ts">
/**
 * 指标在线动态监测 — 目标值管理页签（FR-TARGET-01）
 * 依赖：../../data/service、alert/TargetFormModal.vue
 * 被依赖：../../alert.vue
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { TargetRow } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { LAMP_META } from '../../constants';
import { errText, fmtNum } from '../../utils';
import TargetFormModal from './TargetFormModal.vue';

const store = useIndicatorStore();

const loading = ref(false);
const list = ref<TargetRow[]>([]);
const showForm = ref(false);
const formRow = ref<TargetRow | null>(null);

const message = useMessage();

function rateColor(rate: number) {
  if (rate >= 90) return 'rgb(var(--base-text-color))';
  return rate >= 75 ? LAMP_META.watch.color : LAMP_META.warn.color;
}

const columns: DataTableColumns<TargetRow> = [
  { title: '指标', key: 'name', minWidth: 170, render: r => h('b', null, r.name) },
  { title: '单位', key: 'unit', width: 90 },
  { title: '年度目标', key: 'target', width: 120, align: 'right', render: r => fmtNum(r.target, r.precision) },
  { title: '1月计划', key: 'plan1', width: 110, align: 'right', render: r => fmtNum(r.plan[0], r.precision) },
  { title: '6月计划', key: 'plan6', width: 110, align: 'right', render: r => fmtNum(r.plan[5], r.precision) },
  { title: '12月计划', key: 'plan12', width: 110, align: 'right', render: r => fmtNum(r.plan[11], r.precision) },
  { title: '本年累计', key: 'cum', width: 120, align: 'right', render: r => fmtNum(r.derive?.cum, r.precision) },
  {
    title: '年度完成率',
    key: 'yearRate',
    width: 120,
    align: 'right',
    render: r => {
      const rate = r.derive?.yearRate ?? 0;
      return h('b', { style: { color: rateColor(rate) } }, `${fmtNum(rate, 1)}%`);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: r =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          size: 'small',
          onClick: () => {
            formRow.value = r;
            showForm.value = true;
          }
        },
        { default: () => '编辑目标' }
      )
  }
];

const pagination = computed(() => ({ pageSize: 15, showSizePicker: true, pageSizes: [15, 30, 50] }));

async function load() {
  loading.value = true;
  try {
    list.value = await DS.get('targets');
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <div class="im-targets">
    <!-- 20261115-chenweihua：说明文字传送到页签栏右侧，和「目标值管理」页签同一行 -->
    <Teleport to="#im-alert-extra">
      <span class="im-targets__hint">年度目标＋月度计划分解；保存后监测灯与仪表盘即时重算</span>
    </Teleport>

    <NCard size="small" :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :pagination="pagination"
          :scroll-x="1060"
          size="small"
          :row-key="(r: TargetRow) => r.indicatorId"
        >
          <template #empty>
            <NEmpty description="暂无目标值配置" />
          </template>
        </NDataTable>
      </NSpin>
    </NCard>

    <TargetFormModal :show="showForm" :row="formRow" @update:show="v => (showForm = v)" @saved="store.bump()" />
  </div>
</template>

<style scoped>
.im-targets {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-targets__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
