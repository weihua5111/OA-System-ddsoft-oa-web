<script setup lang="ts">
// 20261227：经济责任审计标杆专版 —— 专属审计程序模板 / Checklist。
// 可勾选执行、记录执行人与结论；全部为组件内存态，刷新页面复位（页面已显式披露），不写后端。
import { computed, reactive } from 'vue';
import { NButton, NCheckbox, NInput, NPopconfirm, NSelect } from 'naive-ui';
import { exportTableCsv, fileStamp, nowText } from '../../../../demo/ext/depth-C10';
import { toastOk } from '../../../../feedback';
import { ECON_CHECKLIST, type EconCheckItem } from '../econ-data';

interface CheckState {
  checked: boolean;
  executor: string;
  conclusion: string | null;
  at: string;
}

const PHASES = ['审计准备', '现场实施', '报告评价', '整改跟踪'] as const;
const CONCLUSION_OPTIONS = [
  { label: '符合', value: 'PASS' },
  { label: '基本符合（有瑕疵）', value: 'BASIC' },
  { label: '不符合', value: 'FAIL' },
  { label: '待补充证据', value: 'PENDING' }
];
const CONCLUSION_MAP: Record<string, string> = {
  PASS: '符合',
  BASIC: '基本符合',
  FAIL: '不符合',
  PENDING: '待补充证据'
};

const state = reactive<Record<string, CheckState>>({});
ECON_CHECKLIST.forEach(item => {
  state[item.id] = { checked: false, executor: '', conclusion: null, at: '' };
});

const groups = computed(() =>
  PHASES.map(phase => ({
    phase,
    items: ECON_CHECKLIST.filter(i => i.phase === phase)
  })).filter(g => g.items.length)
);

const doneCount = computed(() => ECON_CHECKLIST.filter(i => state[i.id]?.checked).length);
const progressPct = computed(() => Math.round((doneCount.value / ECON_CHECKLIST.length) * 100));

function toggle(id: string, checked: boolean): void {
  const s = state[id];
  if (!s) return;
  s.checked = checked;
  s.at = checked ? nowText() : '';
}

function resetAll(): void {
  ECON_CHECKLIST.forEach(item => {
    const s = state[item.id];
    if (s) {
      s.checked = false;
      s.executor = '';
      s.conclusion = null;
      s.at = '';
    }
  });
  toastOk('Checklist 执行记录已复位（演示内存态）');
}

function exportChecklist(): void {
  exportTableCsv(
    `经济责任审计程序Checklist执行记录-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'id' },
      { title: '阶段', key: 'phase' },
      { title: '对应程序', key: 'programCode' },
      { title: '审计程序', key: 'title' },
      { title: '程序说明', key: 'procedure' },
      { title: '交付物', key: 'output' },
      {
        title: '是否执行',
        render: (r: EconCheckItem) => (state[r.id]?.checked ? '是' : '否')
      },
      {
        title: '执行人',
        render: (r: EconCheckItem) => state[r.id]?.executor || ''
      },
      {
        title: '结论',
        render: (r: EconCheckItem) => (state[r.id]?.conclusion ? CONCLUSION_MAP[state[r.id].conclusion as string] : '')
      },
      {
        title: '记录时间',
        render: (r: EconCheckItem) => state[r.id]?.at || ''
      }
    ],
    ECON_CHECKLIST
  );
  toastOk(`已导出 ${ECON_CHECKLIST.length} 项程序及当前执行记录（CSV）`);
}
</script>

<template>
  <section class="eb-card">
    <div class="eb-card-head">
      <div>
        <h3 class="eb-card-title">经济责任审计专属程序模板（Checklist）</h3>
        <p class="eb-card-sub">
          覆盖准备—现场—报告—整改四阶段，关联方法库 P-01～P-11 程序编号；勾选后记录执行人、结论与时间。
        </p>
      </div>
      <div class="eb-card-extra">
        <div class="eb-progress eb-u-2f01efdd" :title="`已完成 ${doneCount}/${ECON_CHECKLIST.length}`">
          <i :style="{ width: `${progressPct}%` }" />
        </div>
        <span class="eb-chip">
          <b>{{ doneCount }}/{{ ECON_CHECKLIST.length }}</b>
          已执行 · {{ progressPct }}%
        </span>
        <NButton size="small" ghost @click="exportChecklist">导出执行记录 CSV</NButton>
        <NPopconfirm positive-text="复位" negative-text="取消" @positive-click="resetAll">
          <template #trigger>
            <NButton size="small" type="warning" ghost>复位内存记录</NButton>
          </template>
          确定清空本页全部勾选、执行人与结论吗？该操作仅影响当前页面内存态。
        </NPopconfirm>
      </div>
    </div>

    <div class="eb-note eb-u-fa3e1c7d">
      演示内存态披露：勾选与执行记录仅保存在当前页面组件内存中，
      <b>刷新页面后全部复位</b>
      ，不写入后端、不改动既有审计程序与演示 ID；正式作业请以审计底稿系统留痕为准。
    </div>

    <div v-for="g in groups" :key="g.phase" class="eb-check-group">
      <h4 class="eb-check-group-title">
        <span class="eb-tag eb-tag-primary">{{ g.phase }}</span>
        {{ g.items.length }} 项
      </h4>
      <div v-for="item in g.items" :key="item.id" class="eb-check-item">
        <div class="eb-u-a2f0cfe2">
          <NCheckbox :checked="state[item.id]?.checked" @update:checked="(v: boolean) => toggle(item.id, v)" />
        </div>
        <div class="eb-check-main">
          <div class="eb-check-title" :class="{ 'is-done': state[item.id]?.checked }">
            <span class="eb-mono eb-u-487b71ac">{{ item.id }} · {{ item.programCode }}</span>
            {{ item.title }}
          </div>
          <div class="eb-check-proc">{{ item.procedure }}</div>
          <div class="eb-check-output">交付物：{{ item.output }}</div>
        </div>
        <div class="eb-check-meta">
          <NInput
            v-model:value="state[item.id].executor"
            size="tiny"
            placeholder="执行人"
            :disabled="!state[item.id]?.checked"
          />
          <NSelect
            v-model:value="state[item.id].conclusion"
            size="tiny"
            :options="CONCLUSION_OPTIONS"
            placeholder="执行结论"
            :disabled="!state[item.id]?.checked"
          />
          <span class="eb-mono">{{ state[item.id]?.at || '未记录' }}</span>
        </div>
      </div>
    </div>
  </section>
</template>
