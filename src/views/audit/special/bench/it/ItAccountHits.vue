<script setup lang="ts">
// 20261227-chenweihua：IT 审计标杆 —— 账号权限快照比对模型（六类专属风险命中明细，可筛选/展开/推进闭环/CSV/下钻）。
import { computed, ref } from 'vue';
import { NButton, NCheckbox, NSelect, NTag } from 'naive-ui';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import { toastOk } from '../../../feedback';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';
import {
  ITB_CLOSURE_MAP,
  ITB_HIT_CATEGORY_MAP,
  ITB_HIT_CATEGORY_ORDER,
  ITB_RISK_MAP,
  type ItbAccountHit,
  type ItbHitCategory,
  type ItbRisk,
  advanceClosure,
  itbStore,
  systemName
} from './it-bench-data';

defineOptions({ name: 'ItbAccountHits' });

const categoryFilter = ref<ItbHitCategory | 'ALL'>('ALL');
const systemFilter = ref<string>('ALL');
const riskFilter = ref<ItbRisk | 'ALL'>('ALL');
const keyword = ref('');
const onlyOpen = ref(false);
const expandedId = ref('');

const categoryChips = computed(() => [
  { key: 'ALL' as const, label: '全部模型', count: itbStore.hits.length },
  ...ITB_HIT_CATEGORY_ORDER.map(c => ({
    key: c,
    label: ITB_HIT_CATEGORY_MAP[c],
    count: itbStore.hits.filter(h => h.category === c).length
  }))
]);

const systemOptions = computed(() => [
  { label: '全部系统', value: 'ALL' },
  ...itbStore.systems.map(s => ({ label: s.name, value: s.id }))
]);
const riskOptions = [
  { label: '全部风险等级', value: 'ALL' },
  { label: ITB_RISK_MAP.HIGH, value: 'HIGH' },
  { label: ITB_RISK_MAP.MID, value: 'MID' },
  { label: ITB_RISK_MAP.LOW, value: 'LOW' }
];

const filtered = computed<ItbAccountHit[]>(() => {
  const text = keyword.value.trim().toLowerCase();
  return itbStore.hits.filter(h => {
    if (categoryFilter.value !== 'ALL' && h.category !== categoryFilter.value) return false;
    if (systemFilter.value !== 'ALL' && h.systemId !== systemFilter.value) return false;
    if (riskFilter.value !== 'ALL' && h.risk !== riskFilter.value) return false;
    if (onlyOpen.value && h.closure === 'CLOSED') return false;
    if (
      text &&
      ![h.account, h.holder, h.org, h.evidence, h.suggestion, h.id].some(v => v.toLowerCase().includes(text))
    ) {
      return false;
    }
    return true;
  });
});

function riskTagType(risk: ItbRisk): 'error' | 'warning' | 'success' {
  if (risk === 'HIGH') return 'error';
  if (risk === 'MID') return 'warning';
  return 'success';
}

function closureTagType(c: ItbAccountHit['closure']): 'default' | 'warning' | 'success' | 'error' {
  if (c === 'OPEN') return 'error';
  if (c === 'RECTIFYING') return 'warning';
  return 'success';
}

function toggle(id: string): void {
  expandedId.value = expandedId.value === id ? '' : id;
}

function advance(h: ItbAccountHit): void {
  const next = advanceClosure('hit', h.id);
  if (next) toastOk(`${h.id} 闭环状态已推进为「${ITB_CLOSURE_MAP[next]}」（演示内存态）`);
}

function drillToCategory(category: ItbHitCategory): void {
  categoryFilter.value = category;
  expandedId.value = '';
}

defineExpose({ drillToCategory });

function exportCsv(): void {
  exportTableCsv(
    `账号权限快照比对命中明细_${fileStamp()}.csv`,
    [
      { title: '命中编号', key: 'id' },
      { title: '命中模型', render: (r: ItbAccountHit) => ITB_HIT_CATEGORY_MAP[r.category] },
      { title: '系统', render: (r: ItbAccountHit) => systemName(r.systemId) },
      { title: '账号', key: 'account' },
      { title: '持有人', key: 'holder' },
      { title: '所属组织', key: 'org' },
      { title: '证据', key: 'evidence' },
      { title: '风险等级', render: (r: ItbAccountHit) => ITB_RISK_MAP[r.risk] },
      { title: '建议审计程序', key: 'suggestion' },
      { title: '发现日期', key: 'foundAt' },
      { title: '缺陷编号', key: 'defectId' },
      { title: '闭环状态', render: (r: ItbAccountHit) => ITB_CLOSURE_MAP[r.closure] }
    ],
    filtered.value
  );
}
</script>

<template>
  <section id="itb-sec-hit" class="itb-panel">
    <div class="itb-panel-head">
      <div class="itb-title-wrap">
        <h3 class="itb-title">账号权限快照比对模型（专属风险识别）</h3>
        <span class="itb-sub">
          以 HR
          名单、IAM/业务系统账号、角色权限与登录日志快照比对，识别离职调岗未停权、越权访问、特权共用、不相容互斥、僵尸账号与共享账号六类问题；每条命中含系统、账号、证据与建议程序，可下钻与推进闭环。
        </span>
      </div>
      <div class="itb-actions">
        <NButton size="small" @click="exportCsv">导出命中明细 CSV</NButton>
      </div>
    </div>

    <div class="itb-chip-row">
      <button
        v-for="c in categoryChips"
        :key="c.key"
        type="button"
        class="itb-chip"
        :class="{ 'is-active': categoryFilter === c.key }"
        @click="categoryFilter = c.key"
      >
        {{ c.label }}
        <b>{{ c.count }}</b>
      </button>
    </div>

    <AuditFilterBar class="itb-toolbar">
      <NSelect v-model:value="systemFilter" size="small" :options="systemOptions" class="itb-w-210" />
      <NSelect v-model:value="riskFilter" size="small" :options="riskOptions" class="itb-w-140" />
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        class="itb-mw-240"
        placeholder="账号 / 持有人 / 证据 / 建议"
      />
      <NCheckbox v-model:checked="onlyOpen" size="small">仅看未闭环</NCheckbox>
      <span class="itb-sub">当前 {{ filtered.length }} / {{ itbStore.hits.length }} 条</span>
    </AuditFilterBar>

    <div class="itb-table-wrap">
      <table class="itb-table">
        <thead>
          <tr>
            <th class="itb-w-86">编号</th>
            <th class="itb-w-150">命中模型</th>
            <th class="itb-w-150">系统 / 账号</th>
            <th class="itb-w-130">持有人 / 组织</th>
            <th>证据摘要</th>
            <th class="itb-w-64">风险</th>
            <th class="itb-w-92">闭环</th>
            <th class="itb-w-118">操作</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="h in filtered" :key="h.id">
            <tr class="itb-row-clickable" @click="toggle(h.id)">
              <td class="itb-num">{{ h.id }}</td>
              <td>
                <div class="itb-cell-main">{{ ITB_HIT_CATEGORY_MAP[h.category] }}</div>
                <div class="itb-cell-sub">{{ h.defectId }}</div>
              </td>
              <td>
                <div class="itb-cell-main">{{ systemName(h.systemId) }}</div>
                <div class="itb-cell-sub">{{ h.account }}</div>
              </td>
              <td>
                <div class="itb-cell-main">{{ h.holder }}</div>
                <div class="itb-cell-sub">{{ h.org }}</div>
              </td>
              <td>
                <div class="itb-control-proc">{{ h.evidence }}</div>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="riskTagType(h.risk)">{{ ITB_RISK_MAP[h.risk] }}</NTag>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="closureTagType(h.closure)">
                  {{ ITB_CLOSURE_MAP[h.closure] }}
                </NTag>
              </td>
              <td>
                <div class="itb-cell-actions">
                  <NButton size="tiny" quaternary type="primary" @click.stop="toggle(h.id)">
                    {{ expandedId === h.id ? '收起' : '明细' }}
                  </NButton>
                  <NButton v-if="h.closure !== 'CLOSED'" size="tiny" type="primary" ghost @click.stop="advance(h)">
                    推进闭环
                  </NButton>
                </div>
              </td>
            </tr>
            <tr v-if="expandedId === h.id" class="itb-detail-row">
              <td colspan="8">
                <div class="itb-detail-grid">
                  <div class="itb-detail-item">
                    <label>命中证据（{{ h.foundAt }}）</label>
                    <div>{{ h.evidence }}</div>
                  </div>
                  <div class="itb-detail-item">
                    <label>建议审计程序</label>
                    <div>{{ h.suggestion }}</div>
                  </div>
                  <div class="itb-detail-item">
                    <label>归属与跟踪</label>
                    <div>
                      缺陷编号：{{ h.defectId }}
                      <br />
                      所属组织：{{ h.org }}
                      <br />
                      当前状态：{{ ITB_CLOSURE_MAP[h.closure] }}（演示内存态，刷新复位）
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          </template>
          <tr v-if="!filtered.length">
            <td colspan="8"><div class="itb-empty">当前筛选条件下没有命中记录。</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped src="./it-bench.css"></style>
