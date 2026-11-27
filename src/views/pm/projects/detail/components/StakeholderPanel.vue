<script setup lang="ts">
// 20261127-chenweihua：干系人登记册——影响力/利益 1-5 + 沟通策略 + 期望，CRUD
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmStakeholderApi } from '@/service/api/pm';
import type { PmStakeholder } from '@/types/api/pm';

const props = defineProps<{ projectId: string }>();
const message = useMessage();

const loading = ref(false);
const loadError = ref(false);
const list = ref<PmStakeholder[]>([]);

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const rows = await pmStakeholderApi.list(props.projectId);
    if (rows) {
      list.value = rows;
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
  }
}

watch(() => props.projectId, load, { immediate: true });

/* 新建/编辑弹窗 */
interface StakeholderForm {
  name: string;
  dept: string;
  role: string;
  influence: number;
  interest: number;
  strategy: string | null;
  expectation: string;
}

const STRATEGIES = ['重点管理', '令其满意', '随时告知', '监督观察'].map(s => ({ label: s, value: s }));

const formRef = ref<FormInst | null>(null);
const modalShow = ref(false);
const saving = ref(false);
const editingId = ref<string | null>(null);
const form = ref<StakeholderForm>(emptyForm());

function emptyForm(): StakeholderForm {
  return { name: '', dept: '', role: '', influence: 3, interest: 3, strategy: null, expectation: '' };
}

const rules: FormRules = {
  name: { required: true, message: '请填写姓名', trigger: ['input', 'blur'] },
  influence: { required: true, type: 'number', message: '请评估影响力 1-5', trigger: ['change', 'blur'] },
  interest: { required: true, type: 'number', message: '请评估利益 1-5', trigger: ['change', 'blur'] }
};

function openCreate() {
  editingId.value = null;
  form.value = emptyForm();
  modalShow.value = true;
}

function openEdit(row: PmStakeholder) {
  editingId.value = row.id;
  form.value = {
    name: row.name || '',
    dept: row.dept || '',
    role: row.role || '',
    influence: Number(row.influence ?? 3),
    interest: Number(row.interest ?? 3),
    strategy: row.strategy || null,
    expectation: row.expectation || ''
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
      dept: form.value.dept.trim() || undefined,
      role: form.value.role.trim() || undefined,
      influence: form.value.influence,
      interest: form.value.interest,
      strategy: form.value.strategy || undefined,
      expectation: form.value.expectation.trim() || undefined
    };
    const res = editingId.value
      ? await pmStakeholderApi.update({ ...body, id: editingId.value })
      : await pmStakeholderApi.create(body);
    if (res !== null) {
      message.success(editingId.value ? '干系人已更新' : '干系人已登记');
      modalShow.value = false;
      load();
    }
  } finally {
    saving.value = false;
  }
}

async function remove(row: PmStakeholder) {
  const res = await pmStakeholderApi.remove(row.id);
  if (res !== null) {
    message.success(`已删除干系人 ${row.name}`);
    load();
  }
}
const modalStyle = { width: '720px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <div class="pv-panel block">
    <div class="block-head">
      <h3 class="block-title">干系人登记册（{{ list.length }}）</h3>
      <NButton size="small" type="primary" @click="openCreate">登记干系人</NButton>
    </div>
    <NSpin v-if="loading" class="tab-spin" />
    <NResult v-else-if="loadError" status="error" title="干系人加载失败">
      <template #footer>
        <NButton @click="load">重试</NButton>
      </template>
    </NResult>
    <template v-else>
      <NEmpty v-if="!list.length" description="暂无干系人，识别关键干系人有助于沟通管理" class="block-empty" />
      <table v-else class="pm-table">
        <thead>
          <tr>
            <th>姓名</th>
            <th>部门</th>
            <th>角色</th>
            <th>影响力</th>
            <th>利益</th>
            <th>沟通策略</th>
            <th>期望</th>
            <th class="col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in list" :key="s.id">
            <td>{{ s.name }}</td>
            <td>{{ s.dept || '—' }}</td>
            <td>{{ s.role || '—' }}</td>
            <td>{{ s.influence ?? '—' }}</td>
            <td>{{ s.interest ?? '—' }}</td>
            <td>
              <NTag v-if="s.strategy" size="small" :bordered="false">{{ s.strategy }}</NTag>
              <span v-else>—</span>
            </td>
            <td class="cell-ellipsis" :title="s.expectation">{{ s.expectation || '—' }}</td>
            <td>
              <div class="row-actions">
                <NButton size="tiny" quaternary type="primary" @click="openEdit(s)">编辑</NButton>
                <NPopconfirm @positive-click="remove(s)">
                  <template #trigger>
                    <NButton size="tiny" quaternary type="error">删除</NButton>
                  </template>
                  确认删除干系人 {{ s.name }}？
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
      :title="editingId ? '编辑干系人' : '登记干系人'"
      class="stk-modal"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="form" :rules="rules" label-placement="top">
        <div class="form-grid">
          <NFormItem label="姓名" path="name" required>
            <NInput v-model:value="form.name" maxlength="64" placeholder="干系人姓名" />
          </NFormItem>
          <NFormItem label="部门" path="dept">
            <NInput v-model:value="form.dept" maxlength="64" placeholder="所在部门" />
          </NFormItem>
          <NFormItem label="角色" path="role">
            <NInput v-model:value="form.role" maxlength="64" placeholder="如：客户代表 / 监理" />
          </NFormItem>
          <NFormItem label="沟通策略" path="strategy">
            <NSelect
              v-model:value="form.strategy"
              :options="STRATEGIES"
              clearable
              filterable
              tag
              placeholder="按影响力/利益象限选择"
            />
          </NFormItem>
          <NFormItem label="影响力（1-5）" path="influence" required>
            <NInputNumber v-model:value="form.influence" :min="1" :max="5" class="full-w" />
          </NFormItem>
          <NFormItem label="利益（1-5）" path="interest" required>
            <NInputNumber v-model:value="form.interest" :min="1" :max="5" class="full-w" />
          </NFormItem>
        </div>
        <NFormItem label="期望" path="expectation">
          <NInput
            v-model:value="form.expectation"
            type="textarea"
            :rows="2"
            maxlength="500"
            placeholder="对项目的期望与诉求"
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
.cell-ellipsis {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.col-actions {
  width: 130px;
}
.row-actions {
  display: flex;
  gap: 4px;
}
.stk-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}
.full-w {
  width: 100%;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
