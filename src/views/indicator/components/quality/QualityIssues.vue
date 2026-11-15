<script setup lang="ts">
/**
 * 指标在线动态监测 — 质量异常明细（FR-DQ-07~10）
 * 依赖：../../data/service、ImLamp
 * 被依赖：../../quality.vue
 * 说明：nature/unitId 由总览矩阵穿透传入，用户仍可在本页自行改筛选。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { LampKey, QualityIssue, QualityLamp } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { QUALITY_NATURES } from '../../constants';
import ImLamp from '../ImLamp.vue';
import { errText } from '../../utils';

const props = defineProps<{ seedNature: string; seedUnitId: string }>();

const router = useRouter();
const store = useIndicatorStore();
const message = useMessage();
const dialog = useDialog();

const LAMP_OF: Record<QualityLamp, LampKey> = { red: 'warn', yellow: 'watch', green: 'normal', gray: 'none' };

const loading = ref(false);
const list = ref<QualityIssue[]>([]);
const total = ref(0);
const nature = ref('');
const status = ref('');
const unit = ref('');
const page = ref(1);
const pageSize = ref(15);

/* 穿透入参只在挂载与入参变化时回灌本地筛选，之后由用户自行调整 */
watch(
  () => [props.seedNature, props.seedUnitId],
  ([n, u]) => {
    nature.value = n;
    unit.value = u;
  },
  { immediate: true }
);

const secondary = computed(() => store.orgs[0]?.children ?? []);

const natureOptions = computed(() => [
  { label: '性质：全部', value: '' },
  ...QUALITY_NATURES.map(n => ({ label: n, value: n }))
]);

const statusOptions = ['待处理', '处理中', '已闭环'].map(s => ({ label: s, value: s }));

const unitOptions = computed(() => [
  { label: '单位：全部（当前视角）', value: '' },
  ...secondary.value.map(u => ({ label: u.name, value: u.id }))
]);

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [15, 30, 50],
  onUpdatePage: (p: number) => {
    page.value = p;
    load();
  },
  onUpdatePageSize: (s: number) => {
    pageSize.value = s;
    page.value = 1;
    load();
  }
}));

function statusTag(value: string) {
  if (value === '已闭环') return h(NTag, { size: 'small', type: 'success', bordered: false }, { default: () => value });
  if (value === '处理中') return h(NTag, { size: 'small', type: 'warning', bordered: false }, { default: () => value });
  return h(NTag, { size: 'small', type: 'error', bordered: false }, { default: () => value });
}

const columns: DataTableColumns<QualityIssue> = [
  { title: '编号', key: 'id', width: 110 },
  { title: '指标', key: 'indicatorName', minWidth: 160, render: r => h('b', null, r.indicatorName) },
  { title: '单位', key: 'unitName', width: 130 },
  {
    title: '性质',
    key: 'nature',
    width: 100,
    align: 'center',
    render: r => h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => r.nature })
  },
  { title: '级别', key: 'level', width: 100, align: 'center', render: r => h(ImLamp, { level: LAMP_OF[r.level] }) },
  { title: '异常描述', key: 'desc', minWidth: 240 },
  { title: '发现日期', key: 'foundAt', width: 110 },
  { title: '持续天数', key: 'days', width: 100, align: 'right', render: r => `${r.days} 天` },
  { title: '状态', key: 'status', width: 100, align: 'center', render: r => statusTag(r.status) },
  {
    title: '操作',
    key: 'actions',
    width: 170,
    fixed: 'right',
    render: r =>
      h('div', { style: { display: 'flex', gap: '12px' } }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'small',
            onClick: () => router.push(`/indicator/detail/${r.indicatorId}`)
          },
          { default: () => '查看指标' }
        ),
        ...(r.status !== '已闭环'
          ? [
              h(
                NButton,
                { text: true, type: 'primary', size: 'small', onClick: () => confirmTicket(r) },
                { default: () => '发起质量工单' }
              )
            ]
          : [])
      ])
  }
];

function confirmTicket(row: QualityIssue) {
  dialog.warning({
    title: '发起数据质量工单',
    content: () =>
      h('p', { style: { margin: '0' } }, [
        '就「',
        h('b', null, `${row.indicatorName} · ${row.unitName}`),
        `」的${row.nature}异常发起质量工单？`
      ]),
    positiveText: '发起',
    negativeText: '取消',
    onPositiveClick: () => createTicket(row)
  });
}

async function createTicket(row: QualityIssue) {
  try {
    const r = await DS.mutate('ticketCreate', {
      data: {
        type: '数据质量工单',
        indicatorId: row.indicatorId,
        indicatorName: row.indicatorName,
        unitId: row.unitId,
        unitName: row.unitName,
        title: `${row.indicatorName}数据质量处置`,
        initiator: '张明',
        level: row.level === 'red' ? 'warn' : 'watch'
      }
    });
    message.success(() =>
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, [
        h('span', null, `质量工单 ${r.id} 已发起`),
        h(
          NButton,
          { text: true, type: 'primary', size: 'small', onClick: () => router.push('/indicator/ticket') },
          { default: () => '查看工单' }
        )
      ])
    );
    store.bump();
  } catch (err) {
    message.error(err instanceof Error ? err.message : '工单发起失败');
  }
}

async function load() {
  loading.value = true;
  try {
    if (!store.orgs.length) await store.loadOrgs();
    const res = await DS.get('qualityIssues', {
      nature: nature.value,
      status: status.value,
      unitId: unit.value || store.unitId,
      page: page.value,
      pageSize: pageSize.value
    });
    list.value = res.list;
    total.value = res.total;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
/* 20261115：服务端分页 —— 筛选变化重置页码后再取数，避免先用旧页码取一次再改页 */
watch([nature, status, unit, () => store.unitId], () => {
  page.value = 1;
  load();
});
watch(() => store.version, load);
</script>

<template>
  <div class="im-qis">
    <NCard size="small" :bordered="false">
      <div class="im-qis__toolbar">
        <NSelect
          :value="nature"
          :options="natureOptions"
          class="im-qis__filter--nature"
          @update:value="v => (nature = v)"
        />
        <NSelect
          :value="status"
          :options="[{ label: '状态：全部', value: '' }, ...statusOptions]"
          class="im-qis__filter--status"
          @update:value="v => (status = v)"
        />
        <NSelect :value="unit" :options="unitOptions" class="im-qis__filter--unit" @update:value="v => (unit = v)" />
        <span class="im-qis__spacer" />
        <span class="im-qis__hint">共 {{ total }} 条异常</span>
      </div>
    </NCard>

    <NCard size="small" :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :pagination="pagination"
          :scroll-x="1420"
          size="small"
          remote
          :row-key="(r: QualityIssue) => r.id"
        >
          <template #empty>
            <NEmpty description="当前筛选条件下暂无异常" />
          </template>
        </NDataTable>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.im-qis {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-qis__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.im-qis__spacer {
  flex: 1 1 auto;
}

.im-qis__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-qis__filter--nature {
  width: 160px;
}

.im-qis__filter--status {
  width: 150px;
}

.im-qis__filter--unit {
  width: 220px;
}
</style>
