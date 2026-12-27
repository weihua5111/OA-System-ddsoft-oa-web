<script setup lang="ts">
// 20261225-chenweihua：W11 表单与自定义字段设计器。左侧字段类型面板，中间画布字段（上移/下移/删除均走接口持久化），
// 右侧属性区（标签、必填、校验、宽度）；预览与保存最小表单渲染。
import { computed, defineOptions, onMounted, ref } from 'vue';
import { NButton, NCheckbox, NDatePicker, NEmpty, NInput, NModal, NSelect, NSpin, NUpload } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgDesignApi } from '../api/cfg-design-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { DesignerField, FieldType, FormDesign } from '../demo/ext/cfg-design';

defineOptions({ name: 'AuditConfigForm' });

const loading = ref(false);
const err = ref('');
const forms = ref<FormDesign[]>([]);
const currentId = ref('');
const draftFields = ref<DesignerField[]>([]);
const formName = ref('');
const formBiz = ref('');
const selectedIdx = ref(-1);
const previewShow = ref(false);

const TYPE_OPTIONS: Array<{ type: FieldType; label: string; placeholder: string }> = [
  { type: 'TEXT', label: '单行文本', placeholder: '请输入文本' },
  { type: 'NUMBER', label: '数字', placeholder: '请输入数字' },
  { type: 'DATE', label: '日期', placeholder: '选择日期' },
  { type: 'SELECT', label: '下拉选择', placeholder: '请选择' },
  { type: 'TEXTAREA', label: '多行文本', placeholder: '请输入说明' },
  { type: 'ATTACH', label: '附件', placeholder: '上传附件' },
  { type: 'USER', label: '人员选择', placeholder: '选择人员' }
];

const TYPE_LABEL: Record<FieldType, string> = TYPE_OPTIONS.reduce(
  (acc, o) => ({ ...acc, [o.type]: o.label }),
  {} as Record<FieldType, string>
);

const selected = computed(() => (selectedIdx.value >= 0 ? draftFields.value[selectedIdx.value] : null));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const list = await cfgDesignApi.form.list();
    forms.value = list;
    if (list.length) await selectForm(list[0].id);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function selectForm(id: string): Promise<void> {
  currentId.value = id;
  try {
    const detail = await cfgDesignApi.form.detail(id);
    formName.value = detail.name;
    formBiz.value = detail.bizObject;
    draftFields.value = JSON.parse(JSON.stringify(detail.fields)) as DesignerField[];
    selectedIdx.value = draftFields.value.length ? 0 : -1;
  } catch (e) {
    toastError(e);
  }
}

function addField(type: FieldType): void {
  const opt = TYPE_OPTIONS.find(o => o.type === type);
  const field: DesignerField = {
    id: `FLD-N${Date.now()}`,
    type,
    label: opt ? opt.label : '新字段',
    required: false,
    width: 50,
    options: type === 'SELECT' ? ['选项一', '选项二'] : [],
    placeholder: opt?.placeholder || ''
  };
  draftFields.value.push(field);
  selectedIdx.value = draftFields.value.length - 1;
}

function pick(idx: number): void {
  selectedIdx.value = idx;
}

async function move(dir: 'UP' | 'DOWN'): Promise<void> {
  if (selectedIdx.value < 0) return;
  try {
    await cfgDesignApi.form.moveField(currentId.value, draftFields.value[selectedIdx.value].id, dir);
    await selectForm(currentId.value);
  } catch (e) {
    toastError(e);
  }
}

async function removeField(): Promise<void> {
  if (!selected.value) return;
  try {
    await cfgDesignApi.form.removeField(currentId.value, selected.value.id);
    toastOk('字段已删除');
    await selectForm(currentId.value);
  } catch (e) {
    toastError(e);
  }
}

function onOptionsInput(v: string): void {
  if (!selected.value) return;
  selected.value.options = v
    .split(/[,，]/)
    .map(s => s.trim())
    .filter(Boolean);
}

async function save(): Promise<void> {
  if (!formName.value.trim()) {
    toastError('请填写表单名称');
    return;
  }
  const emptyLabel = draftFields.value.find(f => !f.label.trim());
  if (emptyLabel) {
    selectedIdx.value = draftFields.value.indexOf(emptyLabel);
    toastError('存在未填写标签的字段，请补全后再保存');
    return;
  }
  const badOptions = draftFields.value.find(f => f.type === 'SELECT' && f.options.length === 0);
  if (badOptions) {
    selectedIdx.value = draftFields.value.indexOf(badOptions);
    toastError(`下拉选择字段「${badOptions.label}」至少需要配置一个选项`);
    return;
  }
  try {
    await cfgDesignApi.form.save({
      id: currentId.value || undefined,
      name: formName.value.trim(),
      bizObject: formBiz.value,
      fields: draftFields.value
    });
    toastOk('表单已保存');
    await load();
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage
    title="表单与自定义字段设计器"
    desc="拖入字段、编排顺序、配置必填与宽度；预览渲染最小表单，保存后供业务对象挂接"
  >
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="previewShow = true">预览</NButton>
      <NButton size="small" type="primary" @click="save">保存表单</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="layout">
        <PanelCard title="字段类型">
          <div class="type-list">
            <button v-for="t in TYPE_OPTIONS" :key="t.type" class="type-btn" @click="addField(t.type)">
              {{ t.label }}
            </button>
          </div>
          <div class="form-switch">
            <label>当前表单</label>
            <NSelect
              :value="currentId"
              size="small"
              :options="forms.map(f => ({ label: f.name, value: f.id }))"
              @update:value="selectForm($event as string)"
            />
          </div>
        </PanelCard>

        <PanelCard title="画布字段" :extra="`共 ${draftFields.length} 个字段`">
          <div v-if="!draftFields.length" class="empty"><NEmpty description="从左侧添加字段到画布" /></div>
          <div
            v-for="(f, idx) in draftFields"
            :key="f.id"
            class="field-row"
            :class="{ active: idx === selectedIdx }"
            @click="pick(idx)"
          >
            <div class="field-main">
              <div class="field-label">
                {{ f.label }}
                <i v-if="f.required">*</i>
              </div>
              <div class="field-meta">{{ TYPE_LABEL[f.type] }} · 宽度 {{ f.width }}%</div>
            </div>
            <div class="field-ops">
              <NButton size="tiny" text type="primary" :disabled="idx === 0" @click.stop="move('UP')">上移</NButton>
              <NButton
                size="tiny"
                text
                type="primary"
                :disabled="idx === draftFields.length - 1"
                @click.stop="move('DOWN')"
              >
                下移
              </NButton>
              <NButton size="tiny" text type="error" @click.stop="removeField">删除</NButton>
            </div>
          </div>
        </PanelCard>

        <PanelCard title="字段属性">
          <div v-if="selected" class="prop">
            <div class="f-row">
              <label>字段标签</label>
              <NInput v-model:value="selected.label" size="small" maxlength="32" />
            </div>
            <div class="f-row">
              <label>必填</label>
              <NCheckbox v-model:checked="selected.required" />
            </div>
            <div class="f-row">
              <label>宽度占比</label>
              <NSelect
                v-model:value="selected.width"
                size="small"
                :options="[
                  { label: '半行（50%）', value: 50 },
                  { label: '整行（100%）', value: 100 }
                ]"
              />
            </div>
            <div v-if="selected.type === 'SELECT'" class="f-row">
              <label>选项（逗号分隔）</label>
              <NInput :value="selected.options.join('，')" size="small" @update:value="onOptionsInput" />
            </div>
            <div class="f-row">
              <label>占位提示</label>
              <NInput v-model:value="selected.placeholder" size="small" maxlength="40" />
            </div>
          </div>
          <div v-else class="empty">在画布中选择字段后配置属性</div>
        </PanelCard>
      </div>
    </NSpin>

    <NModal v-model:show="previewShow" preset="card" :title="`预览：${formName}`" style="width: 560px">
      <div class="preview">
        <div
          v-for="f in draftFields"
          :key="f.id"
          class="pv-field"
          :style="{ gridColumn: f.width === 100 ? '1 / -1' : 'auto' }"
        >
          <label class="pv-label">
            {{ f.label }}
            <i v-if="f.required">*</i>
          </label>
          <NSelect
            v-if="f.type === 'SELECT'"
            :options="f.options.map(o => ({ label: o, value: o }))"
            size="small"
            placeholder="请选择"
          />
          <NInput
            v-else-if="f.type === 'TEXTAREA'"
            type="textarea"
            size="small"
            :rows="2"
            :placeholder="f.placeholder"
          />
          <NInput v-else-if="f.type === 'NUMBER'" size="small" placeholder="请输入数字" />
          <NDatePicker
            v-else-if="f.type === 'DATE'"
            size="small"
            type="date"
            placeholder="选择日期"
            style="width: 100%"
          />
          <NUpload v-else-if="f.type === 'ATTACH'" size="small" :default-upload="false" multiple>
            <NButton size="small">选择附件</NButton>
          </NUpload>
          <NInput v-else size="small" :placeholder="f.placeholder" />
        </div>
        <div v-if="!draftFields.length"><NEmpty description="暂无字段可预览" size="small" /></div>
      </div>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 260px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.type-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}
.type-btn {
  height: 34px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.type-btn:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.form-switch {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.field-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  margin-bottom: 8px;
  cursor: pointer;
}
.field-row.active {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.field-main {
  flex: 1 1 auto;
  min-width: 0;
}
.field-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.field-label i {
  color: var(--pv-error);
  font-style: normal;
}
.field-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.field-ops {
  display: flex;
  gap: 6px;
  white-space: nowrap;
}
.prop {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.preview {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.pv-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.pv-label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.pv-label i {
  color: var(--pv-error);
  font-style: normal;
}
</style>
