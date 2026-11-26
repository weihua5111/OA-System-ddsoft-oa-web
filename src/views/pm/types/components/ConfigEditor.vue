<script setup lang="ts">
// 20261127-chenweihua：类型配置编辑器抽屉——六份配置结构化表单，保存序列化为 configJson 整块提交
import { provide, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
import { pmTypeApi } from '@/service/api/pm';
import type { PmProjectType } from '@/types/api/pm';
import type { EditModel } from './config/model';
import { CATEGORY_OPTIONS, configModelKey, defaultModel, parseModel, serializeModel } from './config/model';
import ItemTypesTab from './config/ItemTypesTab.vue';
import WorkflowTab from './config/WorkflowTab.vue';
import StagesTab from './config/StagesTab.vue';
import ViewsTab from './config/ViewsTab.vue';
import RolesTab from './config/RolesTab.vue';
import FieldsTab from './config/FieldsTab.vue';

const props = defineProps<{ show: boolean; typeId: string | null }>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [] }>();

const message = useMessage();

const loading = ref(false);
const loadError = ref('');
const saving = ref(false);
const activeTab = ref('itemTypes');
const type = ref<PmProjectType | null>(null);

const model = reactive<EditModel>(defaultModel(''));
provide(configModelKey, model);

async function load(): Promise<void> {
  if (!props.typeId) return;
  loading.value = true;
  loadError.value = '';
  try {
    const data = await pmTypeApi.detail(props.typeId);
    if (!data) {
      loadError.value = '加载类型详情失败，请重试';
      return;
    }
    type.value = data;
    try {
      Object.assign(model, parseModel(data.configJson || '{}'));
    } catch {
      loadError.value = '该类型的 configJson 不是合法 JSON，无法结构化编辑';
    }
  } catch {
    // 业务错误全局已提示，这里只落错误态
    loadError.value = '加载类型详情失败，请重试';
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.show, props.typeId] as const,
  ([show]) => {
    if (show && props.typeId) {
      activeTab.value = 'itemTypes';
      load();
    }
  },
  { immediate: true }
);

/** 保存前校验：key 唯一、状态四类别、跃迁引用完整；返回首个问题所在页签 */
type ValidateIssue = { tab: string; msg: string };

function validateItemTypes(): ValidateIssue | null {
  if (!model.itemTypes.length) return { tab: 'itemTypes', msg: '至少声明一个工作项类型' };
  const itKeys = new Set<string>();
  for (const t of model.itemTypes) {
    if (!t.key.trim() || !t.name.trim()) return { tab: 'itemTypes', msg: '工作项类型的 key 与名称必填' };
    if (itKeys.has(t.key)) return { tab: 'itemTypes', msg: `工作项类型 key 重复：${t.key}` };
    itKeys.add(t.key);
  }
  return null;
}

function validateWorkflow(): ValidateIssue | null {
  // 走到这里说明 itemTypes 校验已通过（key 非空且不重复），Set 内容与校验时一致
  for (const key of new Set(model.itemTypes.map(t => t.key))) {
    const wf = model.workflow[key];
    if (!wf || !wf.statuses.length) return { tab: 'workflow', msg: `类型「${key}」缺少状态集` };
    const sKeys = new Set<string>();
    for (const s of wf.statuses) {
      if (!s.key.trim() || !s.name.trim()) return { tab: 'workflow', msg: `类型「${key}」状态的 key 与名称必填` };
      if (!CATEGORY_OPTIONS.some(c => c.value === s.category)) {
        return { tab: 'workflow', msg: `状态「${s.key}」类别必须是四类别之一` };
      }
      if (sKeys.has(s.key)) return { tab: 'workflow', msg: `类型「${key}」状态 key 重复：${s.key}` };
      sKeys.add(s.key);
    }
    for (const t of wf.transitions) {
      if (!sKeys.has(t.from) || !sKeys.has(t.to)) {
        return { tab: 'workflow', msg: `跃迁 ${t.from || '?'} → ${t.to || '?'} 引用了不存在的状态` };
      }
    }
  }
  return null;
}

function validateRoles(): ValidateIssue | null {
  const roleCodes = new Set<string>();
  for (const r of model.roles) {
    if (!r.code.trim() || !r.name.trim()) return { tab: 'roles', msg: '角色 code 与名称必填' };
    if (roleCodes.has(r.code)) return { tab: 'roles', msg: `角色 code 重复：${r.code}` };
    roleCodes.add(r.code);
  }
  return null;
}

function validateFields(): ValidateIssue | null {
  const fieldKeys = new Set<string>();
  for (const f of model.fields) {
    if (!f.key.trim() || !f.name.trim()) return { tab: 'fields', msg: '自定义字段的 key 与名称必填' };
    if (fieldKeys.has(f.key)) return { tab: 'fields', msg: `字段 key 重复：${f.key}` };
    fieldKeys.add(f.key);
    if ((f.type === 'select' || f.type === 'multi-select') && !f.options.length) {
      return { tab: 'fields', msg: `字段「${f.name}」为选择类型，至少配置一个选项` };
    }
  }
  return null;
}

function validate(): ValidateIssue | null {
  const bad = validateItemTypes() ?? validateWorkflow();
  if (bad) return bad;
  for (const s of model.stages) {
    if (!s.name.trim()) return { tab: 'stages', msg: '阶段名称必填' };
  }
  if (!model.views.available.length) return { tab: 'views', msg: '至少勾选一个可用视图' };
  return validateRoles() ?? validateFields();
}

async function save(): Promise<void> {
  const bad = validate();
  if (bad) {
    activeTab.value = bad.tab;
    message.warning(bad.msg);
    return;
  }
  if (!type.value) return;
  saving.value = true;
  try {
    const configJson = JSON.stringify(serializeModel(model));
    const data = await pmTypeApi.update({ id: type.value.id, configJson, version: type.value.version });
    // 后端返回新版本号；乐观锁冲突（409）走 throw 分支，全局提示后保留编辑现场
    if (typeof data === 'number') type.value.version = data;
    message.success('配置已保存');
    emit('saved');
  } catch {
    // 业务错误全局已提示
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NDrawer :show="props.show" :width="780" placement="right" @update:show="v => emit('update:show', v)">
    <NDrawerContent :title="`配置类型 · ${type?.name ?? ''}`" closable>
      <NSpin :show="loading" class="editor-spin">
        <NResult v-if="loadError" status="error" :title="loadError" size="small">
          <template #footer>
            <NButton size="small" @click="load">
              <template #icon>
                <NIcon :size="15"><RefreshOutline /></NIcon>
              </template>
              重试
            </NButton>
          </template>
        </NResult>
        <template v-else-if="type">
          <div class="meta">
            <NTag size="small" :bordered="false">{{ type.typeCode }}</NTag>
            <NTag size="small" :bordered="false" type="info">v{{ type.version ?? 1 }}</NTag>
            <NTag v-if="type.isBuiltin === '1'" size="small" :bordered="false" type="warning">内置</NTag>
            <span class="meta-hint">保存仅更新草稿配置；「发布」后 version+1，只影响此后新建的项目。</span>
          </div>
          <NTabs v-model:value="activeTab" type="line" animated>
            <NTabPane name="itemTypes" tab="工作项类型"><ItemTypesTab /></NTabPane>
            <NTabPane name="workflow" tab="工作流"><WorkflowTab /></NTabPane>
            <NTabPane name="stages" tab="阶段模板"><StagesTab /></NTabPane>
            <NTabPane name="views" tab="视图预设"><ViewsTab /></NTabPane>
            <NTabPane name="roles" tab="角色权限"><RolesTab /></NTabPane>
            <NTabPane name="fields" tab="编号与字段"><FieldsTab /></NTabPane>
          </NTabs>
        </template>
      </NSpin>
      <template #footer>
        <NSpace justify="end" :size="8">
          <NButton size="small" @click="emit('update:show', false)">关闭</NButton>
          <NButton size="small" type="primary" :loading="saving" :disabled="!!loadError || !type" @click="save">
            保存配置
          </NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.editor-spin {
  min-height: 240px;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.meta-hint {
  font-size: 12px;
  color: var(--text-3);
}
</style>
