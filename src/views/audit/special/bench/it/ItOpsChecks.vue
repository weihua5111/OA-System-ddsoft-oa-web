<script setup lang="ts">
// 20261227-chenweihua：IT 审计标杆 —— 变更与运维检查（审批/回退/补丁/备份/灾备/日志/外包）+ 缺陷闭环 + CSV。
import { computed, ref } from 'vue';
import { NButton, NSelect, NTag } from 'naive-ui';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import { toastOk } from '../../../feedback';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';
import {
  ITB_CLOSURE_MAP,
  ITB_OPS_RESULT_MAP,
  type ItbOpsCheck,
  type ItbOpsResult,
  advanceClosure,
  itbStore
} from './it-bench-data';

defineOptions({ name: 'ItbOpsChecks' });

const resultFilter = ref<ItbOpsResult | 'ALL'>('ALL');
const domainFilter = ref<string>('ALL');
const keyword = ref('');

const domainOptions = computed(() => [
  { label: '全部领域', value: 'ALL' },
  ...[...new Set(itbStore.ops.map(o => o.domain))].map(d => ({ label: d, value: d }))
]);
const resultOptions = [
  { label: '全部结果', value: 'ALL' },
  { label: ITB_OPS_RESULT_MAP.EXCEPTION, value: 'EXCEPTION' },
  { label: ITB_OPS_RESULT_MAP.COMPLIANT, value: 'COMPLIANT' },
  { label: ITB_OPS_RESULT_MAP.PENDING, value: 'PENDING' }
];

const filtered = computed<ItbOpsCheck[]>(() => {
  const text = keyword.value.trim().toLowerCase();
  return itbStore.ops.filter(o => {
    if (resultFilter.value !== 'ALL' && o.result !== resultFilter.value) return false;
    if (domainFilter.value !== 'ALL' && o.domain !== domainFilter.value) return false;
    if (
      text &&
      ![o.code, o.item, o.criterion, o.evidence, o.owner, o.defectId].some(v => v.toLowerCase().includes(text))
    ) {
      return false;
    }
    return true;
  });
});

const exceptionCount = computed(() => itbStore.ops.filter(o => o.result === 'EXCEPTION').length);
const openCount = computed(() => itbStore.ops.filter(o => o.result === 'EXCEPTION' && o.closure !== 'CLOSED').length);
const closedCount = computed(() => itbStore.ops.filter(o => o.result === 'EXCEPTION' && o.closure === 'CLOSED').length);

function resultTagType(r: ItbOpsResult): 'error' | 'success' | 'warning' {
  if (r === 'EXCEPTION') return 'error';
  if (r === 'COMPLIANT') return 'success';
  return 'warning';
}

function closureTagType(c: ItbOpsCheck['closure']): 'default' | 'warning' | 'success' | 'error' {
  if (c === 'OPEN') return 'error';
  if (c === 'RECTIFYING') return 'warning';
  return 'success';
}

function advance(o: ItbOpsCheck): void {
  const next = advanceClosure('ops', o.id);
  if (next) toastOk(`${o.code} 闭环状态已推进为「${ITB_CLOSURE_MAP[next]}」（演示内存态）`);
}

function exportCsv(): void {
  exportTableCsv(
    `IT变更运维检查与缺陷闭环_${fileStamp()}.csv`,
    [
      { title: '检查编号', key: 'code' },
      { title: '领域', key: 'domain' },
      { title: '检查项', key: 'item' },
      { title: '判定标准', key: 'criterion' },
      { title: '样本', key: 'sample' },
      { title: '检查结果', render: (r: ItbOpsCheck) => ITB_OPS_RESULT_MAP[r.result] },
      { title: '检查证据', key: 'evidence' },
      { title: '责任人', key: 'owner' },
      { title: '整改到期日', key: 'dueDate' },
      { title: '缺陷编号', key: 'defectId' },
      { title: '闭环状态', render: (r: ItbOpsCheck) => ITB_CLOSURE_MAP[r.closure] }
    ],
    filtered.value
  );
}
</script>

<template>
  <section id="itb-sec-ops" class="itb-panel">
    <div class="itb-panel-head">
      <div class="itb-title-wrap">
        <h3 class="itb-title">变更与运维检查 · 缺陷闭环</h3>
        <span class="itb-sub">
          覆盖生产变更审批与回退、紧急补单、窗口发布、补丁漏洞、暴露面、备份演练、灾备切换
          RTO、日志留存与外包离场；异常项按缺陷编号跟踪整改与闭环（内存态）。
        </span>
      </div>
      <div class="itb-actions">
        <NButton size="small" @click="exportCsv">导出检查结果 CSV</NButton>
      </div>
    </div>

    <div class="itb-chip-row">
      <span class="itb-chip is-active">
        检查异常
        <b>{{ exceptionCount }}</b>
      </span>
      <span class="itb-chip itb-cursor-default">
        未闭环
        <b class="itb-text-error">{{ openCount }}</b>
      </span>
      <span class="itb-chip itb-cursor-default">
        已闭环
        <b class="itb-text-success">{{ closedCount }}</b>
      </span>
    </div>

    <AuditFilterBar class="itb-toolbar">
      <NSelect v-model:value="domainFilter" size="small" :options="domainOptions" class="itb-w-150" />
      <NSelect v-model:value="resultFilter" size="small" :options="resultOptions" class="itb-w-140" />
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        class="itb-mw-260"
        placeholder="编号 / 检查项 / 证据 / 责任人"
      />
      <span class="itb-sub">当前 {{ filtered.length }} / {{ itbStore.ops.length }} 项</span>
    </AuditFilterBar>

    <div class="itb-table-wrap">
      <table class="itb-table itb-minw-1080">
        <thead>
          <tr>
            <th class="itb-w-132">编号</th>
            <th class="itb-w-86">领域</th>
            <th class="itb-w-150">检查项</th>
            <th class="itb-w-200">判定标准</th>
            <th class="itb-w-150">样本</th>
            <th class="itb-w-86">结果</th>
            <th>检查证据</th>
            <th class="itb-w-80">责任人</th>
            <th class="itb-w-96">到期日</th>
            <th class="itb-w-86">闭环</th>
            <th class="itb-w-96">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in filtered" :key="o.id">
            <td class="itb-num">
              {{ o.code }}
              <div class="itb-cell-sub">{{ o.defectId }}</div>
            </td>
            <td>{{ o.domain }}</td>
            <td>
              <div class="itb-cell-main">{{ o.item }}</div>
            </td>
            <td>{{ o.criterion }}</td>
            <td class="itb-cell-sub">{{ o.sample }}</td>
            <td>
              <NTag size="small" :bordered="false" :type="resultTagType(o.result)">
                {{ ITB_OPS_RESULT_MAP[o.result] }}
              </NTag>
            </td>
            <td>{{ o.evidence }}</td>
            <td>{{ o.owner }}</td>
            <td class="itb-num">{{ o.dueDate }}</td>
            <td>
              <NTag size="small" :bordered="false" :type="closureTagType(o.closure)">
                {{ ITB_CLOSURE_MAP[o.closure] }}
              </NTag>
            </td>
            <td>
              <NButton
                v-if="o.result === 'EXCEPTION' && o.closure !== 'CLOSED'"
                size="tiny"
                type="primary"
                ghost
                @click="advance(o)"
              >
                推进闭环
              </NButton>
              <span v-else class="itb-cell-sub">—</span>
            </td>
          </tr>
          <tr v-if="!filtered.length">
            <td colspan="11"><div class="itb-empty">当前筛选条件下没有检查项。</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped src="./it-bench.css"></style>
