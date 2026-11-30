<script setup lang="ts">
// 20261127-chenweihua：设置——基本信息（乐观锁 version）/阶段关口/自动化规则/危险区
import { inject, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmProjectApi } from '@/service/api/pm';
import { usePmStore } from '@/store';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmProject } from '@/types/api/pm';
import StagePanel from '../components/StagePanel.vue';
import RulePanel from '../components/RulePanel.vue';

const props = defineProps<{ projectId: string }>();
const router = useRouter();
const message = useMessage();
const pmStore = usePmStore();

const injectedReload = inject<(() => Promise<void>) | null>('pmReloadProject', null);

const project = ref<PmProject | null>(null);
const loading = ref(false);
const loadError = ref(false);

interface BasicForm {
  name: string;
  priority: string | null;
  visibility: string | null;
  plannedStart: string | null;
  plannedEnd: string | null;
  forecastEnd: string | null;
  budgetTotal: number | null;
  description: string;
  objectives: string;
  scope: string;
}

function emptyForm(): BasicForm {
  return {
    name: '',
    priority: null,
    visibility: null,
    plannedStart: null,
    plannedEnd: null,
    forecastEnd: null,
    budgetTotal: null,
    description: '',
    objectives: '',
    scope: ''
  };
}

const formRef = ref<FormInst | null>(null);
const form = ref<BasicForm>(emptyForm());
const saving = ref(false);

const rules: FormRules = {
  name: { required: true, message: '请填写项目名称', trigger: ['input', 'blur'] }
};

const PRIORITIES = ['P0', 'P1', 'P2', 'P3'].map(p => ({ label: p, value: p }));
const VISIBILITIES = [
  { label: '公开（全员可见）', value: 'public' },
  { label: '私有（成员可见）', value: 'private' },
  { label: '保密（授权可见）', value: 'secret' }
];

function fillForm(p: PmProject) {
  form.value = {
    name: p.name || '',
    priority: p.priority || null,
    visibility: p.visibility || null,
    plannedStart: p.plannedStart || null,
    plannedEnd: p.plannedEnd || null,
    forecastEnd: p.forecastEnd || null,
    budgetTotal: p.budgetTotal !== null && p.budgetTotal !== undefined ? Number(p.budgetTotal) : null,
    description: p.description || '',
    objectives: p.objectives || '',
    scope: p.scope || ''
  };
}

async function load(force = false) {
  const pid = props.projectId;
  loading.value = true;
  loadError.value = false;
  try {
    const p = await pmStore.loadProject(pid, force);
    if (pid !== props.projectId) return;
    if (p) {
      project.value = p;
      fillForm(p);
    } else {
      loadError.value = true;
    }
  } catch {
    if (pid === props.projectId) loadError.value = true;
  } finally {
    if (pid === props.projectId) loading.value = false;
  }
}

watch(
  () => props.projectId,
  () => load(),
  { immediate: true }
);

async function saveBasic() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.settings'));
    return;
  }
  if (!project.value) return;
  if (form.value.plannedStart && form.value.plannedEnd && form.value.plannedStart > form.value.plannedEnd) {
    message.warning('计划开始不能晚于计划结束');
    return;
  }
  saving.value = true;
  try {
    const res = await pmProjectApi.update({
      id: props.projectId,
      version: project.value.version,
      name: form.value.name.trim(),
      priority: form.value.priority,
      visibility: form.value.visibility,
      plannedStart: form.value.plannedStart,
      plannedEnd: form.value.plannedEnd,
      forecastEnd: form.value.forecastEnd,
      budgetTotal: form.value.budgetTotal,
      description: form.value.description,
      objectives: form.value.objectives,
      scope: form.value.scope
    });
    if (res !== null) {
      message.success('基本信息已保存');
      await refreshAll();
    } else {
      // 20261127-chenweihua：409 版本冲突后拉最新 version，避免用户反复撞锁
      await refreshAll();
    }
  } finally {
    saving.value = false;
  }
}

async function refreshAll() {
  await load(true);
  if (injectedReload) await injectedReload();
}

/* 危险区 */
const busy = ref('');

async function dangerAction(action: 'archive' | 'unarchive' | 'delete') {
  busy.value = action;
  try {
    let ok = false;
    if (action === 'archive') ok = (await pmProjectApi.archive(props.projectId)) !== null;
    else if (action === 'unarchive') ok = (await pmProjectApi.unarchive(props.projectId)) !== null;
    else ok = (await pmProjectApi.remove(props.projectId)) !== null;
    if (ok) {
      message.success('操作成功');
      if (action === 'delete') {
        pmStore.invalidate(props.projectId);
        router.push('/pm/projects');
        return;
      }
      await refreshAll();
    }
  } finally {
    busy.value = '';
  }
}

function onStageChanged() {
  refreshAll();
}
</script>

<template>
  <NSpin v-if="loading" class="tab-spin" />
  <NResult v-else-if="loadError" status="error" title="项目设置加载失败">
    <template #footer>
      <NButton @click="load(true)">重试</NButton>
    </template>
  </NResult>
  <div v-else-if="project" class="settings">
    <div class="pv-panel block">
      <h3 class="block-title">基本信息</h3>
      <NForm ref="formRef" :model="form" :rules="rules" label-placement="top">
        <div class="form-grid">
          <NFormItem label="项目名称" path="name" required>
            <NInput v-model:value="form.name" maxlength="200" placeholder="项目名称" />
          </NFormItem>
          <NFormItem label="优先级" path="priority">
            <NSelect v-model:value="form.priority" :options="PRIORITIES" clearable placeholder="P0 最高" />
          </NFormItem>
          <NFormItem label="可见性" path="visibility">
            <NSelect v-model:value="form.visibility" :options="VISIBILITIES" placeholder="选择可见范围" />
          </NFormItem>
          <NFormItem label="预算总额" path="budgetTotal">
            <NInputNumber v-model:value="form.budgetTotal" :min="0" :precision="2" class="full-w" placeholder="元" />
          </NFormItem>
          <NFormItem label="计划开始" path="plannedStart">
            <NDatePicker
              v-model:formatted-value="form.plannedStart"
              type="date"
              value-format="yyyy-MM-dd"
              clearable
              class="full-w"
            />
          </NFormItem>
          <NFormItem label="计划结束" path="plannedEnd">
            <NDatePicker
              v-model:formatted-value="form.plannedEnd"
              type="date"
              value-format="yyyy-MM-dd"
              clearable
              class="full-w"
            />
          </NFormItem>
          <NFormItem label="预测完成" path="forecastEnd">
            <NDatePicker
              v-model:formatted-value="form.forecastEnd"
              type="date"
              value-format="yyyy-MM-dd"
              clearable
              class="full-w"
            />
          </NFormItem>
        </div>
        <NFormItem label="项目描述" path="description">
          <NInput
            v-model:value="form.description"
            type="textarea"
            :rows="2"
            maxlength="2000"
            placeholder="项目背景与简述"
          />
        </NFormItem>
        <div class="form-grid">
          <NFormItem label="项目目标" path="objectives">
            <NInput
              v-model:value="form.objectives"
              type="textarea"
              :rows="2"
              maxlength="2000"
              placeholder="可衡量的目标"
            />
          </NFormItem>
          <NFormItem label="范围说明" path="scope">
            <NInput v-model:value="form.scope" type="textarea" :rows="2" maxlength="2000" placeholder="范围内/范围外" />
          </NFormItem>
        </div>
      </NForm>
      <div class="block-footer">
        <NButton type="primary" :loading="saving" @click="saveBasic">保存基本信息</NButton>
      </div>
    </div>

    <StagePanel :project-id="projectId" :current-stage-id="project.currentStageId || null" @changed="onStageChanged" />

    <RulePanel :project-id="projectId" />

    <div class="pv-panel danger-zone block">
      <h3 class="block-title danger-title">危险区</h3>
      <NAlert type="warning" :bordered="false" class="danger-alert">
        归档后项目转为只读；删除会级联删除任务/工时等数据并进入回收站，请谨慎操作。
      </NAlert>
      <div class="danger-actions">
        <NPopconfirm v-if="project.status === 'active'" @positive-click="dangerAction('archive')">
          <template #trigger>
            <NButton size="small" :loading="busy === 'archive'">归档项目</NButton>
          </template>
          归档后项目转为只读，确认归档？
        </NPopconfirm>
        <NPopconfirm v-if="project.status === 'archived'" @positive-click="dangerAction('unarchive')">
          <template #trigger>
            <NButton size="small" :loading="busy === 'unarchive'">取消归档</NButton>
          </template>
          取消归档后项目恢复为进行中，确认？
        </NPopconfirm>
        <NPopconfirm @positive-click="dangerAction('delete')">
          <template #trigger>
            <NButton size="small" type="error" :loading="busy === 'delete'">删除项目</NButton>
          </template>
          删除会级联进入回收站，确认删除「{{ project.name }}」？
        </NPopconfirm>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
.settings {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.block {
  padding: 14px 16px;
}
.block-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}
@media (max-width: 720px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
.full-w {
  width: 100%;
}
.block-footer {
  display: flex;
  justify-content: flex-end;
}
.danger-zone {
  border: 1px solid rgb(var(--error-color) / 0.35);
}
.danger-title {
  color: rgb(var(--error-color));
}
.danger-alert {
  margin-bottom: 12px;
}
.danger-actions {
  display: flex;
  gap: 8px;
}
</style>
