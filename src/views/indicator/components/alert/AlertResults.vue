<script setup lang="ts">
/**
 * 指标在线动态监测 — 预警结果页签（FR-ALERT-06/07）
 * 依赖：../../data/service、../../lamp、ImLamp、ImYoy
 * 被依赖：../../alert.vue
 * 说明：计数取当前视角未过滤的全量，筛选只影响表格，避免「筛掉红灯后红灯数也变 0」。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AlertResult, LampKey } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { LAMP_META } from '../../constants';
import { errText, fmtNum } from '../../utils';
import ImLamp from '../ImLamp.vue';
import ImYoy from '../ImYoy.vue';

const router = useRouter();
const store = useIndicatorStore();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const list = ref<AlertResult[]>([]);
const level = ref<string | null>(null);
const counts = ref<Record<LampKey, number>>({ warn: 0, watch: 0, normal: 0, good: 0, none: 0 });
const page = ref(1);
const pageSize = ref(15);
const total = ref(0);

const levelOptions = [
  { label: '级别：全部', value: '' },
  { label: '预警（红）', value: 'warn' },
  { label: '关注（黄）', value: 'watch' },
  { label: '正常（绿）', value: 'normal' },
  { label: '完成较好（深绿）', value: 'good' }
];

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

const columns: DataTableColumns<AlertResult> = [
  { title: '指标', key: 'indicatorName', minWidth: 170, render: r => h('b', null, r.indicatorName) },
  { title: '单位', key: 'unitName', width: 130 },
  { title: '统计期', key: 'cycle', width: 100 },
  { title: '本期值', key: 'value', width: 120, align: 'right', render: r => fmtNum(r.value, r.precision) },
  { title: '目标值', key: 'target', width: 120, align: 'right', render: r => fmtNum(r.target, r.precision) },
  {
    title: '偏差%',
    key: 'dev',
    width: 110,
    align: 'right',
    render: r => h(ImYoy, { value: r.dev, dir: r.dir, suffix: '%' })
  },
  {
    title: '预警级别',
    key: 'level',
    width: 120,
    align: 'center',
    render: r => h(ImLamp, { level: r.level })
  },
  {
    title: '连续周期',
    key: 'streak',
    width: 100,
    align: 'center',
    render: r => (r.streak > 0 ? h('b', { style: { color: LAMP_META.warn.color } }, `${r.streak} 期`) : '--')
  },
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
        ...(r.level === 'warn' || r.level === 'watch'
          ? [
              h(
                NButton,
                { text: true, type: 'primary', size: 'small', onClick: () => confirmTicket(r) },
                { default: () => '发起工单' }
              )
            ]
          : [])
      ])
  }
];

function confirmTicket(row: AlertResult) {
  dialog.warning({
    title: '发起预警工单',
    content: () =>
      h('p', { style: { margin: '0' } }, [
        '就「',
        h('b', null, `${row.indicatorName} · ${row.unitName}`),
        `」的${LAMP_META[row.level].label}预警发起处置工单？`
      ]),
    positiveText: '发起',
    negativeText: '取消',
    onPositiveClick: () => createTicket(row)
  });
}

async function createTicket(row: AlertResult) {
  try {
    const r = await DS.mutate('ticketCreate', {
      data: {
        type: '指标预警通知单',
        indicatorId: row.indicatorId,
        indicatorName: row.indicatorName,
        unitId: row.unitId,
        unitName: row.unitName,
        title: `${row.indicatorName}预警处置`,
        initiator: '张明',
        level: row.level
      }
    });
    message.success(() =>
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, [
        h('span', null, `工单 ${r.id} 已发起，等待主管审批`),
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
    const [filtered, all] = await Promise.all([
      DS.get('alertResults', {
        level: level.value ?? '',
        unitId: store.unitId,
        page: page.value,
        pageSize: pageSize.value
      }),
      DS.get('alertResults', { unitId: store.unitId, page: 1, pageSize: 500 })
    ]);
    list.value = filtered.list;
    total.value = filtered.total;
    const next: Record<LampKey, number> = { warn: 0, watch: 0, normal: 0, good: 0, none: 0 };
    all.list.forEach(a => {
      next[a.level] += 1;
    });
    counts.value = next;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
/* 20261115：服务端分页 —— 灯色筛选变化重置页码后再取数 */
watch(level, () => {
  page.value = 1;
  load();
});
watch([() => store.unitId, () => store.version], load);
</script>

<template>
  <div class="im-ares">
    <!-- 20261115-chenweihua：筛选与灯色计数传送到页签栏右侧，和「预警结果」页签同一行 -->
    <Teleport to="#im-alert-extra">
      <div class="im-ares__toolbar">
        <NSelect
          :value="level ?? ''"
          :options="levelOptions"
          class="im-ares__filter"
          @update:value="v => (level = v || null)"
        />
        <span class="im-ares__hint">视角：{{ store.unitName }} · 统计期 2026-10 · 按 红→黄→绿 排序</span>
        <span class="im-ares__spacer" />
        <ImLamp level="warn" :show-label="false" />
        <span class="im-ares__count">红 {{ counts.warn }}</span>
        <ImLamp level="watch" :show-label="false" />
        <span class="im-ares__count">黄 {{ counts.watch }}</span>
        <ImLamp level="normal" :show-label="false" />
        <span class="im-ares__count">绿 {{ counts.normal }}</span>
        <ImLamp level="good" :show-label="false" />
        <span class="im-ares__count">深绿 {{ counts.good }}</span>
      </div>
    </Teleport>

    <NCard size="small" :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :pagination="pagination"
          :scroll-x="1240"
          size="small"
          remote
          :row-key="(r: AlertResult) => r.id"
        >
          <template #empty>
            <NEmpty description="当前视角与筛选条件下暂无预警结果" />
          </template>
        </NDataTable>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.im-ares {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-ares__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.im-ares__spacer {
  flex: 1 1 auto;
}

.im-ares__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-ares__count {
  margin-right: 8px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.im-ares__filter {
  width: 190px;
}
</style>
