<script setup lang="ts">
/**
 * 指标在线动态监测 — 数据溯源页签（FR-TRACE）
 * 依赖：../../data/service、../ImLamp.vue
 * 被依赖：../../ops.vue
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import type { VNodeChild } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag, NTooltip, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { LampKey, OpsTraceRow, QualityLamp } from '@/types/api/indicator';
import ImLamp from '../ImLamp.vue';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { LAMP_META } from '../../constants';
import { errText } from '../../utils';

const store = useIndicatorStore();
const router = useRouter();

const loading = ref(false);
const list = ref<OpsTraceRow[]>([]);

const message = useMessage();

const pending = computed(() => list.value.filter(t => t.status === '待补溯').length);

const numStyle = { fontVariantNumeric: 'tabular-nums' };

function chainLamp(lv: QualityLamp): LampKey {
  if (lv === 'green') return 'normal';
  return lv === 'yellow' ? 'watch' : 'warn';
}

function chainCell(t: OpsTraceRow) {
  const nodes = [t.chain.src, t.chain.dc, t.chain.platform];
  const children: VNodeChild[] = [];
  nodes.forEach((lv, i) => {
    if (i > 0) children.push(h('span', { style: { color: 'rgb(var(--base-text-color) / 0.45)' } }, '→'));
    children.push(h(ImLamp, { level: chainLamp(lv), showLabel: false, size: 9 }));
  });
  return h(
    NTooltip,
    { trigger: 'hover' },
    {
      trigger: () => h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px' } }, children),
      default: () => '源系统 → 数据中心 → 运管平台'
    }
  );
}

const columns: DataTableColumns<OpsTraceRow> = [
  {
    title: '指标',
    key: 'indicatorName',
    minWidth: 170,
    render: r =>
      h(
        NButton,
        { text: true, type: 'primary', onClick: () => router.push(`/indicator/detail/${r.indicatorId}`) },
        () => h('b', null, r.indicatorName)
      )
  },
  { title: '源系统', key: 'srcSystem', width: 130 },
  { title: '实际来源', key: 'realSrc', width: 130 },
  { title: '物理表', key: 'table', width: 150, render: r => h('span', { style: numStyle }, r.table) },
  { title: '字段', key: 'field', width: 140, render: r => h('span', { style: numStyle }, r.field) },
  { title: '采集方式', key: 'way', width: 110 },
  { title: '频率', key: 'freq', width: 90 },
  { title: '三端链路', key: 'chain', width: 130, align: 'center', render: chainCell },
  {
    title: '溯源状态',
    key: 'status',
    width: 100,
    align: 'center',
    render: r =>
      h(NTag, { size: 'small', bordered: false, type: r.status === '已完成' ? 'success' : 'warning' }, () => r.status)
  }
];

async function load() {
  loading.value = true;
  try {
    list.value = await DS.get('opsTrace');
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-trace__toolbar">
      <span>
        三端链路：源系统 → 数据中心 → 运管平台；待补溯
        <b class="im-trace__pending" :style="{ color: LAMP_META.watch.color }">{{ pending }}</b>
        项
      </span>
      <span class="im-trace__hint">点击指标名称进入单指标页</span>
    </div>
    <NDataTable
      :columns="columns"
      :data="list"
      size="small"
      :bordered="false"
      :scroll-x="1280"
      :row-key="(r: OpsTraceRow) => r.indicatorId"
    />
    <NAlert type="info" :bordered="false" class="im-trace__note">
      溯源口径（FR-TRACE）：每个监测指标须登记「源系统 / 实际来源 / 物理表 / 字段 / 采集方式 / 频率」六要素；
      经数据中心过渡加工的指标须注明加工环节；三端任一链路不一致即触发质量「一致性」异常。
    </NAlert>
  </NSpin>
</template>

<style scoped>
.im-trace__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-trace__pending {
  font-variant-numeric: tabular-nums;
}

.im-trace__hint {
  color: rgb(var(--base-text-color) / 0.45);
}

.im-trace__note {
  margin-top: 12px;
  line-height: 1.9;
}
</style>
