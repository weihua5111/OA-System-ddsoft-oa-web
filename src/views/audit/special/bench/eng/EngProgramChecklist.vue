<script setup lang="ts">
// 20261227：L1 工程审计标杆 —— 专属审计程序模板 / Checklist。
// 14 项程序与专项目录 P-01…P-11 对齐，可勾选执行并记录执行人、结论与时间；
// 全部状态仅前端内存态，刷新复位，不写后端、不改动既有 SpecialMethodPanel。
import { computed, reactive } from 'vue';
import { NButton, NCheckbox, NInput, NPopconfirm } from 'naive-ui';
import { toastError, toastOk } from '../../../feedback';
import { exportTableCsv, fileStamp, nowText, requireFields } from '../../../demo/ext/depth-C10';
import { ENG_CHECKLIST, type EngCheckItem, type EngCheckState, createInitialCheckState } from './eng-data';

defineOptions({ name: 'EngProgramChecklist' });

const PHASES = ['计划准备', '现场实施', '结算审核', '报告整改'] as const;

const stateMap = reactive<Record<string, EngCheckState>>(createInitialCheckState());

const phaseGroups = computed(() =>
  PHASES.map(phase => ({ phase, items: ENG_CHECKLIST.filter(i => i.phase === phase) })).filter(g => g.items.length)
);

const doneCount = computed(() => ENG_CHECKLIST.filter(i => stateMap[i.id]?.checked).length);
const progressPct = computed(() => Math.round((doneCount.value / ENG_CHECKLIST.length) * 100));

function onToggle(item: EngCheckItem, checked: boolean): void {
  const s = stateMap[item.id];
  if (!s) return;
  if (checked) {
    const msg = requireFields([
      { label: '执行人', value: s.executor },
      { label: '审计结论', value: s.conclusion }
    ]);
    if (msg) {
      toastError(`${msg}后再勾选完成「${item.name}」`);
      return;
    }
    s.checked = true;
    s.executedAt = nowText();
    toastOk(`程序 ${item.id} 已记录执行结论（演示内存态，刷新复位）`);
  } else {
    s.checked = false;
    s.executedAt = '';
  }
}

function resetAll(): void {
  const fresh = createInitialCheckState();
  for (const id of Object.keys(stateMap)) {
    stateMap[id] = fresh[id];
  }
  toastOk('审计程序执行记录已复位（演示内存态）');
}

function exportChecklistCsv(): void {
  exportTableCsv(
    `工程审计程序执行清单-${fileStamp()}.csv`,
    [
      { title: '清单编号', key: 'id' },
      { title: '阶段', key: 'phase' },
      { title: '目录程序编码', key: 'catalogCode' },
      { title: '程序名称', key: 'name' },
      { title: '执行要点', key: 'procedure' },
      { title: '应取证据', key: 'evidence' },
      { title: '主要风险', key: 'risk' },
      { title: '执行状态', render: (r: EngCheckItem) => (stateMap[r.id]?.checked ? '已完成' : '未完成') },
      { title: '执行人', render: (r: EngCheckItem) => stateMap[r.id]?.executor ?? '' },
      { title: '审计结论', render: (r: EngCheckItem) => stateMap[r.id]?.conclusion ?? '' },
      { title: '执行时间', render: (r: EngCheckItem) => stateMap[r.id]?.executedAt ?? '' }
    ],
    ENG_CHECKLIST
  );
  toastOk(`已导出全部 ${ENG_CHECKLIST.length} 项审计程序及执行记录（CSV）`);
}
</script>

<template>
  <section id="engb-checklist" class="engb-card">
    <header class="engb-sec-head">
      <div>
        <h2 class="engb-sec-title">工程审计专属程序模板 · 执行 Checklist</h2>
        <p class="engb-sec-sub">
          14 项现场程序与专项目录 P-01…P-11 方法链对齐；勾选完成前须填写执行人与审计结论，记录仅保存在当前页面内存。
        </p>
      </div>
      <div class="engb-sec-extra">
        <NButton size="small" @click="exportChecklistCsv">导出清单 CSV</NButton>
        <NPopconfirm @positive-click="resetAll">
          <template #trigger>
            <NButton size="small" type="warning" ghost>复位执行记录</NButton>
          </template>
          确认清空本页全部勾选、执行人与结论（演示内存态，刷新也会复位）？
        </NPopconfirm>
      </div>
    </header>

    <div class="engb-toolbar">
      <span class="engb-filter-label">执行进度</span>
      <div class="engb-bar engb-inl-11">
        <i class="engb-bar-success" :style="{ width: `${progressPct}%` }" />
      </div>
      <span class="engb-chip">
        <b>{{ doneCount }}</b>
        / {{ ENG_CHECKLIST.length }} 项已完成（{{ progressPct }}%）
      </span>
      <span class="engb-toolbar-spacer" />
      <span class="engb-chip">内存态留痕 · 刷新复位 · 不写后端</span>
    </div>

    <div class="engb-check-group">
      <div v-for="g in phaseGroups" :key="g.phase">
        <div class="engb-check-phase">{{ g.phase }}（{{ g.items.length }} 项）</div>
        <div class="engb-inl-12">
          <div
            v-for="item in g.items"
            :key="item.id"
            class="engb-check-item"
            :class="{ done: stateMap[item.id]?.checked }"
          >
            <div class="engb-inl-13">
              <NCheckbox :checked="stateMap[item.id]?.checked" @update:checked="(v: boolean) => onToggle(item, v)" />
            </div>
            <div class="engb-check-main">
              <div class="engb-check-title">
                <span class="engb-mono">{{ item.id }}</span>
                <span class="engb-tag engb-tag-primary">{{ item.catalogCode }}</span>
                <span>{{ item.name }}</span>
                <span v-if="stateMap[item.id]?.checked" class="engb-tag engb-tag-ok">已完成</span>
              </div>
              <div class="engb-check-proc">{{ item.procedure }}</div>
              <div class="engb-check-evidence">应取证据：{{ item.evidence }}｜主要风险：{{ item.risk }}</div>
              <div v-if="stateMap[item.id]?.executedAt" class="engb-check-time">
                执行时间：{{ stateMap[item.id].executedAt }}
              </div>
            </div>
            <div class="engb-check-form">
              <div>
                <label>执行人</label>
                <NInput
                  v-model:value="stateMap[item.id].executor"
                  class="engb-inl-14"
                  size="small"
                  placeholder="如：审计组-周若彤"
                />
              </div>
              <div>
                <label>审计结论</label>
                <NInput
                  v-model:value="stateMap[item.id].conclusion"
                  class="engb-inl-14"
                  size="small"
                  type="textarea"
                  :rows="2"
                  placeholder="记录核查结论、样本与底稿编号"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
