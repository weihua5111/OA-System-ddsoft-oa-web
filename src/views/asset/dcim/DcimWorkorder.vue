<script setup lang="ts">
// 运维工单看板：以变更单为工单主数据，提供四阶段看板、详情时间线、状态推进与真实写回。
// 依赖：dcimChange* API、dcimState、DcimFormModal。
// 约束：状态节点由后端变更单状态推导，不伪造现场执行结果；演示态写操作拦截。
import { computed, reactive, ref } from 'vue';
import { NButton, NInput, NTag, useMessage } from 'naive-ui';
import { dcimChangeCreate, dcimChangeSubmit, dcimChangeUpdate } from '@/service/api/asset';
import type { DcimChangeOrderVO } from '@/types/api/asset';
import DcimFormModal from './DcimFormModal.vue';
import { CHANGE_STATUS_TONE, CHANGE_TYPE_OPTIONS, type FormField, RISK_OPTIONS, nowDateTime } from './dcim-model';
import { blockDcimDemoWrite, dcimState, deviceName, reloadScope } from './use-dcim-data';

defineOptions({ name: 'DcimWorkorder' });
const message = useMessage();

const keyword = ref('');
const activeId = ref('');
const saving = ref(false);
const editor = reactive<{ show: boolean; saving: boolean }>({ show: false, saving: false });
const formModel = ref<Record<string, any>>({});

const COLUMNS: { key: string; title: string; statuses: string[] }[] = [
  { key: 'pending', title: '待处理', statuses: ['草稿', '未登记'] },
  { key: 'doing', title: '处理中', statuses: ['审批中', '已批准'] },
  { key: 'verify', title: '待核验', statuses: ['已执行'] },
  { key: 'done', title: '已完成', statuses: ['已完成', '已驳回'] }
];

const rows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return dcimState.changes.filter(c => {
    if (!kw) return true;
    return [c.changeNo, c.type, c.deviceId, c.approver, c.riskLevel, deviceName(c.deviceId)]
      .filter(Boolean)
      .some(v => String(v).toLowerCase().includes(kw));
  });
});

function columnOf(row: DcimChangeOrderVO): string {
  return COLUMNS.find(c => c.statuses.includes(row.status || ''))?.key ?? 'pending';
}

function cardsOf(key: string): DcimChangeOrderVO[] {
  return rows.value.filter(r => columnOf(r) === key);
}

const selected = computed<DcimChangeOrderVO | null>(() => rows.value.find(r => r.id === activeId.value) ?? null);

const timeline = computed(() => {
  const row = selected.value;
  if (!row) return [];
  const status = row.status || '草稿';
  const nodes: { label: string; detail: string; reached: boolean }[] = [
    { label: '工单创建', detail: `计划时间 ${row.planTime || '未登记'}`, reached: true },
    {
      label: '提交审批',
      detail: `审批人 ${row.approver || '未指定'}`,
      reached: status !== '草稿' && status !== '未登记'
    },
    {
      label: '现场执行',
      detail: '执行情况需现场确认，不由助手自动判定',
      reached: status === '已执行' || status === '已完成'
    },
    { label: '核验归档', detail: '核验通过后关闭工单', reached: status === '已完成' }
  ];
  return nodes;
});

const fields = computed<FormField[]>(() => [
  { key: 'changeNo', label: '工单编号', required: true, placeholder: '如：WO-20261220-001' },
  { key: 'type', label: '工单类型', type: 'select', required: true, options: CHANGE_TYPE_OPTIONS },
  {
    key: 'deviceId',
    label: '关联设备',
    type: 'select',
    options: dcimState.devices.map(d => ({ label: `${d.name || '设备'}（${d.code || d.id}）`, value: d.id || '' }))
  },
  { key: 'planTime', label: '计划时间', type: 'datetime' },
  { key: 'riskLevel', label: '风险等级', type: 'select', options: RISK_OPTIONS },
  { key: 'approver', label: '责任人' }
]);

function openCreate(): void {
  const now = new Date();
  formModel.value = {
    changeNo: `WO-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getTime()).slice(-4)}`,
    type: '巡检工单',
    deviceId: null,
    planTime: nowDateTime(),
    riskLevel: '中',
    approver: ''
  };
  editor.show = true;
}

async function create(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  editor.saving = true;
  try {
    await dcimChangeCreate({
      changeNo: payload.changeNo,
      type: payload.type,
      deviceId: payload.deviceId || undefined,
      planTime: payload.planTime,
      riskLevel: payload.riskLevel,
      approver: payload.approver || undefined,
      status: '草稿'
    });
    message.success('工单已创建');
    editor.show = false;
    await reloadScope('ops');
  } catch {
    // 请求层已提示
  } finally {
    editor.saving = false;
  }
}

/** 统一状态推进：用完整 DTO 回写，避免把原有字段清空。 */
async function advance(row: DcimChangeOrderVO | null, status: string, action: 'submit' | 'update'): Promise<void> {
  if (!row) return;
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  saving.value = true;
  try {
    if (action === 'submit') await dcimChangeSubmit(row.id || '', { bpmnInstanceId: row.bpmnInstanceId });
    else {
      await dcimChangeUpdate(row.id || '', {
        changeNo: row.changeNo,
        type: row.type,
        deviceId: row.deviceId,
        planTime: row.planTime,
        status,
        bpmnInstanceId: row.bpmnInstanceId,
        approver: row.approver,
        riskLevel: row.riskLevel
      });
    }
    message.success(status === '已完成' ? '工单已关闭' : `工单已推进到「${status}」`);
    await reloadScope('ops');
  } catch {
    // 请求层已提示
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="wo-page">
    <header class="wo-head">
      <div>
        <h2>运维工单看板</h2>
        <p>工单来自变更单台账，状态推进真实写回；现场执行结果需人工确认。</p>
      </div>
      <div class="wo-head-actions">
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="搜索编号 / 设备 / 责任人"
          clearable
          class="wo-search"
        />
        <NButton size="small" type="primary" @click="openCreate">新建工单</NButton>
      </div>
    </header>

    <div class="wo-board">
      <section v-for="col in COLUMNS" :key="col.key" class="wo-column">
        <header class="wo-column-head">
          <b>{{ col.title }}</b>
          <span>{{ cardsOf(col.key).length }}</span>
        </header>
        <div class="wo-cards">
          <button
            v-for="row in cardsOf(col.key)"
            :key="row.id"
            type="button"
            class="wo-card"
            :class="{ active: row.id === activeId }"
            @click="activeId = row.id || ''"
          >
            <div class="wo-card-top">
              <strong>{{ row.changeNo || '未编号' }}</strong>
              <NTag size="tiny" :type="CHANGE_STATUS_TONE[row.status || ''] || 'default'" :bordered="false">
                {{ row.status || '草稿' }}
              </NTag>
            </div>
            <div class="wo-card-title">{{ row.type || '运维任务' }}</div>
            <div class="wo-card-meta">{{ deviceName(row.deviceId) || '未关联设备' }}</div>
            <div class="wo-card-foot">
              <span>{{ row.approver || '待指派' }}</span>
              <span>{{ row.planTime || '未排期' }}</span>
            </div>
          </button>
          <div v-if="!cardsOf(col.key).length" class="wo-empty">暂无工单</div>
        </div>
      </section>
    </div>

    <section class="wo-detail">
      <template v-if="selected">
        <header class="wo-detail-head">
          <div>
            <h3>{{ selected.changeNo }} · {{ selected.type }}</h3>
            <p>
              关联设备：{{ deviceName(selected.deviceId) || '未关联' }} · 责任人：{{ selected.approver || '待指派' }} ·
              风险：{{ selected.riskLevel || '未评估' }}
            </p>
          </div>
          <div class="wo-actions">
            <NButton
              v-if="selected.status === '草稿'"
              size="tiny"
              :loading="saving"
              @click="advance(selected, '审批中', 'submit')"
            >
              提交审批
            </NButton>
            <NButton
              v-if="selected.status === '已批准'"
              size="tiny"
              :loading="saving"
              @click="advance(selected, '已执行', 'update')"
            >
              登记执行
            </NButton>
            <NButton
              v-if="selected.status === '已执行'"
              size="tiny"
              type="primary"
              :loading="saving"
              @click="advance(selected, '已完成', 'update')"
            >
              核验关闭
            </NButton>
          </div>
        </header>
        <ol class="wo-timeline">
          <li v-for="node in timeline" :key="node.label" :class="{ reached: node.reached }">
            <div class="wo-node" />
            <div>
              <b>{{ node.label }}</b>
              <span>{{ node.detail }}</span>
            </div>
          </li>
        </ol>
        <p class="wo-note">时间线由后端工单状态推导；完整操作审计请以系统审计日志为准。</p>
      </template>
      <div v-else class="wo-empty">点击看板中的工单查看详情</div>
    </section>

    <DcimFormModal
      v-model:show="editor.show"
      title="新建运维工单"
      :fields="fields"
      :model="formModel"
      :saving="editor.saving"
      @submit="create"
    />
  </div>
</template>

<style scoped>
.wo-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.wo-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}
.wo-head h2 {
  margin: 0;
  font-size: 16px;
  color: var(--text-1);
}
.wo-head p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-3);
}
.wo-head-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}
.wo-search {
  width: 220px;
}
.wo-board {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.wo-column {
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--surface-bg-color);
}
.wo-column-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--text-1);
}
.wo-column-head span {
  color: var(--text-3);
}
.wo-cards {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 120px;
}
.wo-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 8px;
  text-align: left;
  cursor: pointer;
  border: 1px solid var(--line-color);
  border-radius: 5px;
  background: transparent;
}
.wo-card:hover,
.wo-card.active {
  border-color: rgb(var(--primary-color));
}
.wo-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
}
.wo-card-top strong {
  font-size: 11px;
  color: var(--text-1);
}
.wo-card-title {
  font-size: 12px;
  color: var(--text-2);
}
.wo-card-meta,
.wo-card-foot {
  font-size: 10px;
  color: var(--text-3);
}
.wo-card-foot {
  display: flex;
  justify-content: space-between;
}
.wo-empty {
  padding: 18px;
  font-size: 11px;
  text-align: center;
  color: var(--text-3);
}
.wo-detail {
  padding: 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.wo-detail-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.wo-detail-head h3 {
  margin: 0;
  font-size: 14px;
  color: var(--text-1);
}
.wo-detail-head p {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--text-3);
}
.wo-actions {
  display: flex;
  gap: 6px;
}
.wo-timeline {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}
.wo-timeline li {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  opacity: 0.45;
}
.wo-timeline li.reached {
  opacity: 1;
}
.wo-node {
  width: 8px;
  height: 8px;
  margin-top: 4px;
  border-radius: 50%;
  background: rgb(var(--text-3));
}
.wo-timeline li.reached .wo-node {
  background: rgb(var(--primary-color));
}
.wo-timeline b {
  display: block;
  font-size: 11px;
  color: var(--text-1);
}
.wo-timeline span {
  display: block;
  font-size: 10px;
  line-height: 1.5;
  color: var(--text-3);
}
.wo-note {
  margin: 10px 0 0;
  font-size: 10px;
  color: var(--text-3);
}
@media (max-width: 900px) {
  .wo-board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .wo-timeline {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
