<script setup lang="ts">
// 20261127-chenweihua：自动化规则——触发器（创建/字段变更/状态跃迁）+条件+动作 JSON，启停 toggle
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormItemRule, FormRules } from 'naive-ui';
import { pmRuleApi } from '@/service/api/pm';
import type { PmRule } from '@/types/api/pm';

const props = defineProps<{ projectId: string }>();
const message = useMessage();

const loading = ref(false);
const loadError = ref(false);
const rules = ref<PmRule[]>([]);

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const rows = await pmRuleApi.list(props.projectId);
    if (rows) {
      rules.value = rows;
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
  }
}

watch(() => props.projectId, load, { immediate: true });

const TRIGGERS = [
  { label: '创建时', value: 'create' },
  { label: '字段变更', value: 'field_change' },
  { label: '状态跃迁', value: 'status_transition' }
];

function triggerLabel(t?: string): string {
  return TRIGGERS.find(o => o.value === t)?.label || t || '—';
}

/* 启停 */
const toggling = ref('');

async function toggle(row: PmRule) {
  toggling.value = row.id;
  try {
    const res = await pmRuleApi.toggle(row.id);
    if (res !== null) {
      message.success(row.enabled === '1' ? '规则已停用' : '规则已启用');
      load();
    }
  } finally {
    toggling.value = '';
  }
}

async function remove(row: PmRule) {
  const res = await pmRuleApi.remove(row.id);
  if (res !== null) {
    message.success(`规则「${row.name}」已删除`);
    load();
  }
}

/* 新建/编辑 */
interface RuleForm {
  name: string;
  triggerType: string | null;
  triggerConfigJson: string;
  conditionJson: string;
  actionsJson: string;
}

const formRef = ref<FormInst | null>(null);
const modalShow = ref(false);
const saving = ref(false);
const editing = ref<PmRule | null>(null);
const form = ref<RuleForm>(emptyForm());

function emptyForm(): RuleForm {
  return { name: '', triggerType: null, triggerConfigJson: '', conditionJson: '', actionsJson: '' };
}

function jsonValidator(_rule: FormItemRule, value: string): boolean {
  if (!value || !value.trim()) return true;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

const formRules: FormRules = {
  name: { required: true, message: '请填写规则名称', trigger: ['input', 'blur'] },
  triggerType: { required: true, message: '请选择触发器', trigger: ['change', 'blur'] },
  triggerConfigJson: { validator: jsonValidator, message: '必须是合法 JSON', trigger: ['blur'] },
  conditionJson: { validator: jsonValidator, message: '必须是合法 JSON', trigger: ['blur'] },
  actionsJson: [
    { required: true, message: '请填写动作 JSON', trigger: ['input', 'blur'] },
    { validator: jsonValidator, message: '必须是合法 JSON', trigger: ['blur'] }
  ]
};

function openCreate() {
  editing.value = null;
  form.value = emptyForm();
  modalShow.value = true;
}

function openEdit(row: PmRule) {
  editing.value = row;
  form.value = {
    name: row.name || '',
    triggerType: row.triggerType || null,
    triggerConfigJson: row.triggerConfigJson || '',
    conditionJson: row.conditionJson || '',
    actionsJson: row.actionsJson || ''
  };
  modalShow.value = true;
}

async function save() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  saving.value = true;
  try {
    const body = {
      projectId: props.projectId,
      name: form.value.name.trim(),
      triggerType: form.value.triggerType,
      triggerConfigJson: form.value.triggerConfigJson.trim() || undefined,
      conditionJson: form.value.conditionJson.trim() || undefined,
      actionsJson: form.value.actionsJson.trim()
    };
    const res = editing.value
      ? await pmRuleApi.update({ ...body, id: editing.value.id, version: editing.value.version })
      : await pmRuleApi.create(body);
    if (res !== null) {
      message.success(editing.value ? '规则已更新' : '规则已创建');
      modalShow.value = false;
      load();
    }
  } finally {
    saving.value = false;
  }
}
const modalStyle = { width: '680px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <div class="pv-panel block">
    <div class="block-head">
      <h3 class="block-title">自动化规则（{{ rules.length }}）</h3>
      <NButton size="small" type="primary" @click="openCreate">新建规则</NButton>
    </div>
    <NSpin v-if="loading" class="tab-spin" />
    <NResult v-else-if="loadError" status="error" title="规则加载失败">
      <template #footer>
        <NButton @click="load">重试</NButton>
      </template>
    </NResult>
    <template v-else>
      <NEmpty v-if="!rules.length" description="暂无规则，可配置到期提醒/自动指派等自动化" class="block-empty" />
      <table v-else class="pm-table">
        <thead>
          <tr>
            <th>规则名称</th>
            <th>触发器</th>
            <th>启用</th>
            <th class="col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rules" :key="r.id">
            <td>{{ r.name }}</td>
            <td>
              <NTag size="small" :bordered="false">{{ triggerLabel(r.triggerType) }}</NTag>
            </td>
            <td>
              <NSwitch size="small" :value="r.enabled === '1'" :loading="toggling === r.id" @update:value="toggle(r)" />
            </td>
            <td>
              <div class="row-actions">
                <NButton size="tiny" quaternary type="primary" @click="openEdit(r)">编辑</NButton>
                <NPopconfirm @positive-click="remove(r)">
                  <template #trigger>
                    <NButton size="tiny" quaternary type="error">删除</NButton>
                  </template>
                  确认删除规则「{{ r.name }}」？
                </NPopconfirm>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </template>

    <NModal
      v-model:show="modalShow"
      preset="card"
      :style="modalStyle"
      :title="editing ? '编辑规则' : '新建规则'"
      class="rule-modal"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="form" :rules="formRules" label-placement="top">
        <div class="form-grid">
          <NFormItem label="规则名称" path="name" required>
            <NInput v-model:value="form.name" maxlength="100" placeholder="如：P0 缺陷自动指派" />
          </NFormItem>
          <NFormItem label="触发器" path="triggerType" required>
            <NSelect v-model:value="form.triggerType" :options="TRIGGERS" placeholder="选择触发时机" />
          </NFormItem>
        </div>
        <NFormItem label="触发配置 JSON（可选）" path="triggerConfigJson">
          <NInput
            v-model:value="form.triggerConfigJson"
            type="textarea"
            :rows="2"
            placeholder='如 {"itemType":"bug"}'
          />
        </NFormItem>
        <NFormItem label="条件 JSON（可选）" path="conditionJson">
          <NInput
            v-model:value="form.conditionJson"
            type="textarea"
            :rows="2"
            placeholder='如 {"field":"priority","op":"eq","value":"P0"}'
          />
        </NFormItem>
        <NFormItem label="动作 JSON" path="actionsJson" required>
          <NInput
            v-model:value="form.actionsJson"
            type="textarea"
            :rows="3"
            placeholder='如 [{"type":"notify","to":"owner"}]'
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="modal-footer">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="save">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.block {
  padding: 14px 16px;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.block-title {
  margin: 0;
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
.pm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.pm-table th {
  text-align: left;
  padding: 10px 12px;
  background: var(--fill-2);
  color: var(--text-2);
  font-weight: 500;
  border-bottom: 1px solid var(--line-color);
}
.pm-table td {
  height: 46px;
  padding: 6px 12px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.pm-table tbody tr:hover {
  background: var(--hover-bg-color);
}
.col-actions {
  width: 130px;
}
.row-actions {
  display: flex;
  gap: 4px;
}
.rule-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
