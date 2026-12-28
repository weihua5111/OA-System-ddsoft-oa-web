<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 时段规则页签：周模板列表 + 新增/编辑抽屉 + 删除确认。
 * 从 slot/index.vue 拆出（页面需保持 ≤500 行），接口仍走 slotApi.saveRule / slotApi.removeRule。
 */
import { computed, ref } from 'vue';
import {
  NButton,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect
} from 'naive-ui';
import type { FormInst } from 'naive-ui';
import { slotApi } from '@/service/api/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import { RULE_STATUS_OPTIONS, WEEK_OPTIONS, serviceName, slotStatusLabel, weekText } from './slot-format';
import type { SlotRow, SlotService } from './slot-format';

interface RuleDraft {
  serviceId: string;
  ruleName: string;
  weekdays: string[];
  timeFrom: string;
  timeTo: string;
  slotMinutes: number;
  capacity: number;
  status: string;
}

const props = withDefaults(
  defineProps<{
    rules: SlotRow[];
    services: SlotService[];
    removingId: string;
    loading?: boolean;
  }>(),
  { loading: false }
);
const emit = defineEmits<{
  (e: 'changed'): void;
  (e: 'remove', id: string): void;
}>();

function defaultRule(): RuleDraft {
  return {
    serviceId: '',
    ruleName: '',
    weekdays: [],
    timeFrom: '09:00',
    timeTo: '18:00',
    slotMinutes: 60,
    capacity: 1,
    status: '0'
  };
}

const draft = ref<RuleDraft>(defaultRule());
const showDrawer = ref(false);
const editingId = ref('');
const saving = ref(false);
const formRef = ref<FormInst | null>(null);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const formRules = {
  serviceId: [{ required: true, message: '请选择服务', trigger: ['change', 'blur'] }],
  ruleName: [{ required: true, message: '请填写规则名称', trigger: ['input', 'blur'] }]
};

const serviceOptions = computed(() => props.services.map(s => ({ label: s.name, value: s.id })));
const title = computed(() => (editingId.value ? '编辑周模板' : '新增周模板'));

function statusTone(status: unknown): string {
  return String(status ?? '0') === '1' ? 'is-off' : 'is-on';
}

function openCreate() {
  editingId.value = '';
  draft.value = defaultRule();
  showDrawer.value = true;
}

function openEdit(row: SlotRow) {
  editingId.value = row.id;
  draft.value = {
    serviceId: String(row.serviceId ?? ''),
    ruleName: String(row.ruleName ?? row.name ?? ''),
    weekdays: String(row.weekdays ?? '')
      .split(',')
      .map(x => x.trim())
      .filter(Boolean),
    timeFrom: String(row.timeFrom ?? '09:00'),
    timeTo: String(row.timeTo ?? '18:00'),
    slotMinutes: Number(row.slotMinutes ?? 60),
    capacity: Number(row.capacity ?? 1),
    status: String(row.status ?? '0')
  };
  showDrawer.value = true;
}

function validateRule(d: RuleDraft): string {
  if (!d.serviceId) return '请先选择服务';
  if (!d.ruleName.trim()) return '请填写规则名称';
  if (!TIME_RE.test(d.timeFrom.trim()) || !TIME_RE.test(d.timeTo.trim())) {
    return '时段格式应为 HH:mm（例如 09:00）';
  }
  if (d.timeFrom.trim() >= d.timeTo.trim()) return '结束时间必须晚于开始时间';
  if (!(d.slotMinutes > 0)) return '单档时长必须大于 0 分钟';
  if (!(d.capacity >= 0)) return '每档名额不能小于 0';
  return '';
}

async function saveRule() {
  if (saving.value) return;
  const d = draft.value;
  const invalid = validateRule(d);
  if (invalid) {
    window.$message?.warning(invalid);
    return;
  }
  saving.value = true;
  try {
    await formRef.value?.validate();
    const payload: Record<string, unknown> = {
      serviceId: d.serviceId,
      ruleName: d.ruleName.trim(),
      weekdays: d.weekdays.join(','),
      timeFrom: d.timeFrom.trim(),
      timeTo: d.timeTo.trim(),
      slotMinutes: d.slotMinutes,
      intervalMin: d.slotMinutes,
      capacity: d.capacity,
      status: d.status || '0'
    };
    if (editingId.value) payload.id = editingId.value;
    const res = await slotApi.saveRule(payload);
    if (!res.error) {
      showDrawer.value = false;
      window.$message?.success('周模板已保存');
      emit('changed');
    } else {
      window.$message?.error((res.error as Error).message || '保存失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] saveRule failed:', e);
    window.$message?.error((e as Error)?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

function requestRemove(id: string) {
  emit('remove', id);
}
</script>

<template>
  <section class="rsv-panel srp">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="clock" :size="16" />
        周模板规则
      </span>
      <div class="srp__head-actions">
        <span class="rsv-faint">共 {{ rules.length }} 条</span>
        <NButton type="primary" size="small" @click="openCreate">
          <template #icon>
            <RsvIcon name="plus" :size="14" />
          </template>
          新增规则
        </NButton>
      </div>
    </div>

    <div v-if="rules.length" class="srp__body">
      <table class="srp__table">
        <thead>
          <tr>
            <th>服务</th>
            <th>规则名称</th>
            <th>生效星期</th>
            <th>时段范围</th>
            <th>时长 / 名额</th>
            <th>状态</th>
            <th class="srp__col-ops">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rules" :key="r.id" class="srp__row">
            <td>{{ serviceName(services, r.serviceId) }}</td>
            <td class="srp__name">{{ r.ruleName ?? r.name ?? '--' }}</td>
            <td>{{ weekText(r.weekdays) }}</td>
            <td class="srp__mono">{{ r.timeFrom ?? '--' }}–{{ r.timeTo ?? '--' }}</td>
            <td class="srp__mono">每档 {{ r.slotMinutes ?? 30 }} 分 · {{ r.capacity ?? 1 }} 人</td>
            <td>
              <span class="rsv-chip srp__status" :class="statusTone(r.status)">{{ slotStatusLabel(r.status) }}</span>
            </td>
            <td class="srp__ops">
              <NButton quaternary type="primary" size="tiny" @click="openEdit(r)">编辑</NButton>
              <NPopconfirm @positive-click="requestRemove(r.id)">
                <template #trigger>
                  <NButton quaternary type="error" size="tiny" :loading="removingId === r.id">删除</NButton>
                </template>
                确认删除该周模板？已生成的时段不会自动回收。
              </NPopconfirm>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="srp__empty">
      <RsvEmpty v-if="loading" icon="refresh" title="正在加载周模板…" description="正在读取时段规则列表。" />
      <RsvEmpty
        v-else
        icon="clock"
        title="暂无周模板规则"
        description="点击「新增规则」配置服务的可预约时段与星期范围。"
      >
        <NButton type="primary" size="small" @click="openCreate">新增规则</NButton>
      </RsvEmpty>
    </div>

    <NDrawer :show="showDrawer" :width="460" @update:show="(v: boolean) => (showDrawer = v)">
      <NDrawerContent :title="title" closable>
        <NForm ref="formRef" class="srp__form" :model="draft" :rules="formRules" label-placement="top" size="small">
          <NFormItem label="服务" path="serviceId">
            <NSelect
              class="srp__service"
              :value="draft.serviceId"
              :options="serviceOptions"
              placeholder="选择服务"
              @update:value="(v: string | null) => (draft.serviceId = v ?? '')"
            />
          </NFormItem>
          <NFormItem label="规则名称" path="ruleName">
            <NInput
              class="srp__ruleName"
              :value="draft.ruleName"
              placeholder="如：工作日 9:00-18:00"
              @update:value="(v: string) => (draft.ruleName = v)"
            />
          </NFormItem>
          <NFormItem label="生效星期（不选视为每天）" path="weekdays">
            <NSelect
              class="srp__weekdays"
              multiple
              :value="draft.weekdays"
              :options="WEEK_OPTIONS"
              placeholder="选择生效星期"
              @update:value="(v: string[]) => (draft.weekdays = v)"
            />
          </NFormItem>
          <div class="srp__times">
            <NFormItem label="开始时间" path="timeFrom">
              <NInput
                class="srp__timeFrom"
                :value="draft.timeFrom"
                placeholder="09:00"
                @update:value="(v: string) => (draft.timeFrom = v)"
              />
            </NFormItem>
            <NFormItem label="结束时间" path="timeTo">
              <NInput
                class="srp__timeTo"
                :value="draft.timeTo"
                placeholder="18:00"
                @update:value="(v: string) => (draft.timeTo = v)"
              />
            </NFormItem>
          </div>
          <div class="srp__times">
            <NFormItem label="单档时长（分钟）" path="slotMinutes">
              <NInputNumber
                class="srp__slotMinutes"
                :value="draft.slotMinutes"
                :min="1"
                @update:value="(v: number | null) => (draft.slotMinutes = v ?? 0)"
              />
            </NFormItem>
            <NFormItem label="每档名额" path="capacity">
              <NInputNumber
                class="srp__capacity"
                :value="draft.capacity"
                :min="0"
                @update:value="(v: number | null) => (draft.capacity = v ?? 0)"
              />
            </NFormItem>
          </div>
          <NFormItem label="状态" path="status">
            <NSelect
              class="srp__status-select"
              :value="draft.status"
              :options="RULE_STATUS_OPTIONS"
              @update:value="(v: string) => (draft.status = v)"
            />
          </NFormItem>
        </NForm>
        <template #footer>
          <div class="srp__foot">
            <NButton size="small" @click="showDrawer = false">取消</NButton>
            <NButton type="primary" size="small" :loading="saving" @click="saveRule">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </section>
</template>

<style scoped>
.srp {
  overflow: hidden;
}
.srp__head-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.srp__body {
  padding: 4px 10px 10px;
  overflow-x: auto;
}
.srp__table {
  width: 100%;
  border-collapse: collapse;
}
.srp__table th {
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  padding: 9px 10px;
  border-bottom: 1px solid var(--pv-border-soft);
  white-space: nowrap;
}
.srp__table td {
  padding: 9px 10px;
  font-size: 12.5px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
}
.srp__name {
  color: var(--pv-text);
  font-weight: 600;
}
.srp__mono {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.srp__col-ops {
  width: 130px;
}
.srp__status.is-on {
  color: var(--pv-success);
  background: var(--pv-success-soft);
}
.srp__status.is-off {
  color: var(--pv-muted);
  background: var(--pv-fill);
}
.srp__ops {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-wrap: wrap;
}
.srp__empty {
  padding: 6px 14px 16px;
}
.srp__form {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.srp__times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.srp__foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 640px) {
  .srp__times {
    grid-template-columns: minmax(0, 1fr);
  }
  .srp__head-actions {
    flex-wrap: wrap;
  }
}
</style>
