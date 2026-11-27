<script setup lang="ts">
// 20261127-chenweihua：阶段管理——关口检查清单勾选 + go/kill/hold/recycle 评审 + 推进（上一关口 Go 门禁）
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { pmStageApi } from '@/service/api/pm';
import type { PmStage } from '@/types/api/pm';

const props = defineProps<{ projectId: string; currentStageId: string | null }>();
const emit = defineEmits<{ (e: 'changed'): void }>();
const message = useMessage();

const loading = ref(false);
const loadError = ref(false);
const stages = ref<PmStage[]>([]);

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const rows = await pmStageApi.list(props.projectId);
    if (rows) {
      stages.value = [...rows].sort((a, b) => Number(a.sortNo || 0) - Number(b.sortNo || 0));
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
  }
}

watch(() => props.projectId, load, { immediate: true });

function isCurrent(s: PmStage): boolean {
  return Boolean(props.currentStageId) && String(s.id) === String(props.currentStageId);
}

const GATE_META: Record<string, { label: string; type: 'success' | 'error' | 'warning' | 'default' }> = {
  go: { label: 'Go 通过', type: 'success' },
  kill: { label: 'Kill 终止', type: 'error' },
  hold: { label: 'Hold 搁置', type: 'warning' },
  recycle: { label: 'Recycle 返工', type: 'default' }
};

function gateMeta(s: PmStage) {
  return GATE_META[s.gateResult || ''] || { label: s.gateResult || '', type: 'default' as const };
}

function fmtRange(start?: string | null, end?: string | null): string {
  if (!start && !end) return '—';
  return `${start || '?'} ~ ${end || '?'}`;
}

function fmtTime(t?: string): string {
  return t ? dayjs(t).format('YYYY-MM-DD HH:mm') : '';
}

/* 关口评审弹窗 */
interface ChecklistItem {
  item: string;
  done: boolean;
}

const gateShow = ref(false);
const gateSaving = ref(false);
const gateStage = ref<PmStage | null>(null);
const checklist = ref<ChecklistItem[]>([]);
const gateResult = ref<'go' | 'kill' | 'hold' | 'recycle'>('go');
const gateNote = ref('');

function parseChecklist(s: PmStage): ChecklistItem[] {
  if (!s.gateChecklistJson) return [];
  try {
    const arr: unknown = JSON.parse(s.gateChecklistJson);
    if (!Array.isArray(arr)) return [];
    return arr.map((it: unknown) => {
      const o = (it || {}) as Record<string, unknown>;
      return { item: String(o.item ?? o.name ?? ''), done: Boolean(o.done) };
    });
  } catch {
    return [];
  }
}

const allChecked = computed(() => checklist.value.every(c => c.done));

function openGate(s: PmStage) {
  gateStage.value = s;
  checklist.value = parseChecklist(s);
  gateResult.value = 'go';
  gateNote.value = '';
  gateShow.value = true;
}

async function saveGate() {
  if (!gateStage.value) return;
  if (gateResult.value === 'go' && !allChecked.value) {
    message.warning('检查项未全部完成，不能给出 Go 结论');
    return;
  }
  gateSaving.value = true;
  try {
    const res = await pmStageApi.gate({
      id: gateStage.value.id,
      checklistJson: JSON.stringify(checklist.value),
      result: gateResult.value,
      note: gateNote.value.trim() || undefined
    });
    if (res !== null) {
      message.success('关口评审已提交');
      gateShow.value = false;
      load();
      emit('changed');
    }
  } finally {
    gateSaving.value = false;
  }
}

const advancing = ref('');

async function advance(s: PmStage) {
  advancing.value = s.id;
  try {
    const res = await pmStageApi.advance(s.id);
    if (res !== null) {
      message.success(`已推进到「${s.name}」阶段`);
      load();
      emit('changed');
    }
  } finally {
    advancing.value = '';
  }
}
const modalStyle = { width: '640px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <div class="pv-panel block">
    <h3 class="block-title">阶段管理</h3>
    <NSpin v-if="loading" class="tab-spin" />
    <NResult v-else-if="loadError" status="error" title="阶段加载失败">
      <template #footer>
        <NButton @click="load">重试</NButton>
      </template>
    </NResult>
    <template v-else>
      <NEmpty v-if="!stages.length" description="暂无阶段（评审通过后按类型模板实例化）" class="block-empty" />
      <div v-else class="stage-list">
        <div v-for="s in stages" :key="s.id" class="stage-row" :class="{ 'stage-current': isCurrent(s) }">
          <div class="stage-info">
            <div class="stage-head">
              <span class="stage-name">{{ s.name }}</span>
              <NTag v-if="isCurrent(s)" size="small" type="info" :bordered="false">当前阶段</NTag>
              <NTag v-if="s.gateResult" size="small" :type="gateMeta(s).type" :bordered="false">
                {{ gateMeta(s).label }}
              </NTag>
            </div>
            <div class="stage-meta">
              <span>计划 {{ fmtRange(s.plannedStart, s.plannedEnd) }}</span>
              <span>实际 {{ fmtRange(s.actualStart, s.actualEnd) }}</span>
              <span v-if="s.gateAt">关口 {{ fmtTime(s.gateAt) }}</span>
            </div>
          </div>
          <div class="stage-actions">
            <NButton size="tiny" @click="openGate(s)">关口评审</NButton>
            <NPopconfirm v-if="!isCurrent(s)" @positive-click="advance(s)">
              <template #trigger>
                <NButton size="tiny" type="primary" quaternary :loading="advancing === s.id">推进到此</NButton>
              </template>
              推进要求上一阶段关口结论为 Go，确认推进到「{{ s.name }}」？
            </NPopconfirm>
          </div>
        </div>
      </div>
    </template>

    <NModal
      v-model:show="gateShow"
      preset="card"
      :style="modalStyle"
      :title="`关口评审 · ${gateStage?.name || ''}`"
      class="gate-modal"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="检查清单（Go 结论需全部勾选）">
          <NEmpty v-if="!checklist.length" description="该阶段未配置检查项" size="small" />
          <div v-else class="check-list">
            <NCheckbox v-for="(c, i) in checklist" :key="i" v-model:checked="c.done">{{ c.item }}</NCheckbox>
          </div>
        </NFormItem>
        <NFormItem label="关口结论" required>
          <NRadioGroup v-model:value="gateResult">
            <NRadio value="go">Go 通过</NRadio>
            <NRadio value="kill">Kill 终止</NRadio>
            <NRadio value="hold">Hold 搁置</NRadio>
            <NRadio value="recycle">Recycle 返工</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="评审备注" path="note">
          <NInput
            v-model:value="gateNote"
            type="textarea"
            :rows="2"
            maxlength="500"
            placeholder="留痕到活动流（可选）"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="modal-footer">
          <NButton @click="gateShow = false">取消</NButton>
          <NButton
            type="primary"
            :loading="gateSaving"
            :disabled="gateResult === 'go' && !allChecked"
            @click="saveGate"
          >
            提交评审
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.block {
  padding: 14px 16px;
}
.block-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 40px 0;
}
.block-empty {
  padding: 24px 0;
}
.stage-list {
  display: flex;
  flex-direction: column;
}
.stage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-color);
  border-radius: var(--app-radius);
  transition: background 0.15s;
}
.stage-row:last-child {
  border-bottom: none;
}
.stage-row:hover {
  background: var(--hover-bg-color);
}
.stage-current {
  background: var(--active-bg-color);
}
.stage-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.stage-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}
.stage-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}
.stage-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 6px;
}
.gate-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.check-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
