<script setup lang="ts">
// 20261227-chenweihua：IT 审计标杆 —— 专属审计程序模板 checklist（勾选/执行人/结论/证据数，内存态留痕，可复位，CSV 导出）。
import { computed } from 'vue';
import { NButton, NCheckbox, NInput, NInputNumber, NPopconfirm, NSelect, NTag } from 'naive-ui';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import { toastOk } from '../../../feedback';
import {
  ITB_CHECK_STATUS_MAP,
  ITB_CHECK_STATUS_OPTIONS,
  type ItbCheckItem,
  type ItbCheckStatus,
  itbStore,
  resetChecklist,
  updateCheckItem
} from './it-bench-data';

defineOptions({ name: 'ItbChecklist' });

const doneCount = computed(() => itbStore.checklist.filter(c => c.status === 'DONE').length);
const exceptionCount = computed(() => itbStore.checklist.filter(c => c.status === 'EXCEPTION').length);
const progressPct = computed(() =>
  itbStore.checklist.length ? Math.round((doneCount.value / itbStore.checklist.length) * 100) : 0
);

function onToggleDone(item: ItbCheckItem, checked: boolean): void {
  if (checked) {
    updateCheckItem(item.id, {
      status: 'DONE',
      executor: item.executor || '当前审计员（演示）'
    });
    toastOk(`「${item.name}」已勾选完成（演示内存态）`);
  } else {
    updateCheckItem(item.id, { status: 'IN_PROGRESS' });
  }
}

function onStatusChange(item: ItbCheckItem, status: ItbCheckStatus): void {
  updateCheckItem(item.id, {
    status,
    executor: status === 'NOT_STARTED' ? item.executor : item.executor || '当前审计员（演示）'
  });
}

function onReset(): void {
  resetChecklist();
  toastOk('checklist 已复位为初始演示状态（刷新页面同样复位）');
}

function statusTagType(status: ItbCheckStatus): 'default' | 'info' | 'success' | 'error' {
  if (status === 'DONE') return 'success';
  if (status === 'EXCEPTION') return 'error';
  if (status === 'IN_PROGRESS') return 'info';
  return 'default';
}

function exportCsv(): void {
  exportTableCsv(
    `IT审计程序checklist_${fileStamp()}.csv`,
    [
      { title: '程序编号', key: 'programCode' },
      { title: '程序名称', key: 'name' },
      { title: '审计方法', key: 'method' },
      { title: '数据来源', key: 'dataSource' },
      { title: '样本', key: 'sample' },
      { title: '状态', render: (r: ItbCheckItem) => ITB_CHECK_STATUS_MAP[r.status] },
      { title: '执行人', key: 'executor' },
      { title: '证据数量', key: 'evidenceCount' },
      { title: '执行结论', key: 'conclusion' },
      { title: '更新时间', key: 'updatedAt' }
    ],
    itbStore.checklist
  );
}
</script>

<template>
  <section id="itb-sec-cl" class="itb-panel">
    <div class="itb-panel-head">
      <div class="itb-title-wrap">
        <h3 class="itb-title">IT 审计专属程序模板 · 执行 Checklist</h3>
        <span class="itb-sub">
          由专项目录 P-01～P-11 审计程序与 ITGC
          矩阵复核程序组成，可勾选执行、记录执行人、结论与证据数量；所有填写仅保存在前端内存，刷新页面复位，正式底稿须归档审计作业系统。
        </span>
      </div>
      <div class="itb-actions">
        <NButton size="small" @click="exportCsv">导出 Checklist CSV</NButton>
        <NPopconfirm positive-text="确认复位" negative-text="取消" @positive-click="onReset">
          <template #trigger>
            <NButton size="small" type="warning" ghost>复位演示勾选</NButton>
          </template>
          将清空本页 checklist 的勾选、执行人与结论并恢复初始演示数据，是否继续？
        </NPopconfirm>
      </div>
    </div>

    <div class="itb-check-progress">
      <span class="itb-sub">完成进度 {{ doneCount }}/{{ itbStore.checklist.length }}（{{ progressPct }}%）</span>
      <div class="itb-bar-track">
        <div class="itb-bar-fill" :style="{ width: `${progressPct}%` }" />
      </div>
      <NTag size="small" type="error" :bordered="false">例外程序 {{ exceptionCount }}</NTag>
      <span class="itb-sub">内存态留痕 · 刷新复位</span>
    </div>

    <div class="itb-table-wrap">
      <table class="itb-table itb-minw-1180">
        <thead>
          <tr>
            <th class="itb-w-46">完成</th>
            <th class="itb-w-80">程序号</th>
            <th class="itb-w-190">审计程序</th>
            <th>方法 / 数据来源 / 样本</th>
            <th class="itb-w-118">状态</th>
            <th class="itb-w-120">执行人</th>
            <th class="itb-w-92">证据数</th>
            <th class="itb-w-220">执行结论 / 例外说明</th>
            <th class="itb-w-130">更新时间</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in itbStore.checklist" :key="c.id">
            <td>
              <NCheckbox :checked="c.status === 'DONE'" @update:checked="(v: boolean) => onToggleDone(c, v)" />
            </td>
            <td class="itb-num">{{ c.programCode }}</td>
            <td>
              <div class="itb-cell-main">{{ c.name }}</div>
              <div class="itb-cell-sub">{{ c.sample }}</div>
            </td>
            <td>
              <div>{{ c.method }}</div>
              <div class="itb-cell-sub">来源：{{ c.dataSource }}</div>
            </td>
            <td>
              <NSelect
                :value="c.status"
                size="small"
                :options="ITB_CHECK_STATUS_OPTIONS"
                @update:value="(v: ItbCheckStatus) => onStatusChange(c, v)"
              />
              <NTag size="small" :bordered="false" :type="statusTagType(c.status)" class="itb-mt-4">
                {{ ITB_CHECK_STATUS_MAP[c.status] }}
              </NTag>
            </td>
            <td>
              <NInput
                :value="c.executor"
                size="small"
                placeholder="执行人"
                @update:value="(v: string) => updateCheckItem(c.id, { executor: v })"
              />
            </td>
            <td>
              <NInputNumber
                :value="c.evidenceCount"
                size="small"
                :min="0"
                :show-button="false"
                class="itb-w-80"
                @update:value="(v: number | null) => updateCheckItem(c.id, { evidenceCount: v ?? 0 })"
              />
            </td>
            <td>
              <NInput
                :value="c.conclusion"
                size="small"
                type="textarea"
                :rows="2"
                placeholder="记录结论 / 例外 / 证据编号"
                @update:value="(v: string) => updateCheckItem(c.id, { conclusion: v })"
              />
            </td>
            <td class="itb-cell-sub itb-nowrap">{{ c.updatedAt || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped src="./it-bench.css"></style>
