<script setup lang="ts">
/**
 * 指标在线动态监测 — 首页运营监控（部门/单位两视角）
 * 依赖：@/types/api/indicator、../../constants
 * 被依赖：home.vue
 */
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import type { DeptStat, UnitIngest } from '@/types/api/indicator';
import { LAMP_META } from '../../constants';

const props = defineProps<{ deptStats: DeptStat[]; unitIngest: UnitIngest[] }>();

const router = useRouter();
const by = ref<'dept' | 'unit'>('dept');

function setBy(value: string | number) {
  by.value = value === 'unit' ? 'unit' : 'dept';
}

const deptColumns: DataTableColumns<DeptStat> = [
  { title: '部门', key: 'dept', ellipsis: { tooltip: true } },
  {
    title: '预警',
    key: 'warn',
    width: 60,
    align: 'center',
    render: row => h('span', { style: { color: LAMP_META.warn.color, fontWeight: 600 } }, row.warn)
  },
  {
    title: '关注',
    key: 'watch',
    width: 60,
    align: 'center',
    render: row => h('span', { style: { color: LAMP_META.watch.color, fontWeight: 600 } }, row.watch)
  },
  { title: '已接入', key: 'ingested', width: 70, align: 'right' },
  { title: '已监测', key: 'monitored', width: 70, align: 'right' },
  {
    title: '质量红/黄',
    key: 'qRed',
    width: 90,
    align: 'center',
    render: row =>
      h('span', [
        h('span', { style: { color: LAMP_META.warn.color } }, row.qRed),
        ' / ',
        h('span', { style: { color: LAMP_META.watch.color } }, row.qYellow)
      ])
  }
];

const unitColumns: DataTableColumns<UnitIngest> = [
  { title: '单位', key: 'unitName', ellipsis: { tooltip: true } },
  { title: '指标总数', key: 'total', width: 80, align: 'right' },
  { title: '已接入', key: 'ingested', width: 70, align: 'right' },
  {
    title: '接入率',
    key: 'rate',
    width: 80,
    align: 'right',
    render: row =>
      h('span', { style: { color: row.rate >= 60 ? LAMP_META.normal.color : LAMP_META.watch.color } }, `${row.rate}%`)
  },
  { title: '直采', key: 'direct', width: 60, align: 'right' }
];

const columns = computed(() => (by.value === 'dept' ? deptColumns : unitColumns));
const rows = computed(() => (by.value === 'dept' ? props.deptStats : props.unitIngest));

function goAlert() {
  router.push('/indicator/alert');
}

function goQuality() {
  router.push('/indicator/quality');
}
</script>

<template>
  <NCard size="small" :bordered="false">
    <!-- 20261115-chenweihua：视角切换与「当天最新」提示从内容区提到卡片头部，和标题同一行 -->
    <template #header>
      <div class="im-ops__head">
        <span class="im-ops__title">运营监控</span>
        <NRadioGroup :value="by" size="small" @update:value="setBy">
          <NRadioButton value="dept">按部门</NRadioButton>
          <NRadioButton value="unit">按单位</NRadioButton>
        </NRadioGroup>
        <span class="im-ops__note">当天最新</span>
      </div>
    </template>
    <template #header-extra>
      <NSpace :size="8">
        <NButton text size="tiny" type="primary" @click="goAlert">预警明细 →</NButton>
        <NButton text size="tiny" type="primary" @click="goQuality">质量看板 →</NButton>
      </NSpace>
    </template>

    <NDataTable size="small" :columns="columns" :data="rows" :bordered="false" :single-line="false" />
  </NCard>
</template>

<style scoped>
.im-ops__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.im-ops__title {
  flex: none;
}

.im-ops__note {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}
</style>
