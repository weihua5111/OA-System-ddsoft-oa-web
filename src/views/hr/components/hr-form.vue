<script setup lang="ts">
// 20261115-chenweihua：HR 分节表单引擎。分节+必填+行项目（新增行即时滚动可见+高亮）+附件+日期。
// 依赖：naive-ui（构建期自动按需导入）。被依赖：全部 hr 单据/档案表单。
// 约束：受控组件，只 emit 不私改模型；日期空值传 null（NDatePicker 空串崩溃坑）；
// 日期与时间戳互转走本地日历日（picker 给的是所选日本地午夜，toISOString 在 UTC+8 会存成前一天）。
import { nextTick, ref } from 'vue';

export interface HrFieldOption {
  label: string;
  // 20261115-chenweihua：R49——NSelect 选项值收窄为 string|number（SelectBaseOption 的 ValueAtom）；
  // 布尔语义选项由调用方转 '0'/'1' 字符串（入职清单先例）。
  value: string | number;
  // SelectBaseOption 带 [k:string]:unknown 索引签名，缺它则整列 options 不可赋值（TS2322 根因）。
  [k: string]: unknown;
}
export interface HrRowColumn {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select';
  options?: HrFieldOption[];
}
export interface HrField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'date' | 'textarea' | 'rows' | 'attachment';
  required?: boolean;
  options?: HrFieldOption[];
  rowColumns?: HrRowColumn[];
}
export interface HrSection {
  title: string;
  fields: HrField[];
}

const props = defineProps<{ sections: HrSection[]; modelValue: Record<string, any> }>();
const emit = defineEmits<{ (e: 'update:modelValue', v: Record<string, any>): void }>();

const errors = ref<Record<string, string>>({});
const newRowKey = ref('');

function isEmpty(v: any): boolean {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
}
function setField(key: string, v: any) {
  // 20261115-chenweihua：补填后即时清掉该字段旧错误，避免「已填对仍红着」要等下次提交才消失。
  if (errors.value[key] && !isEmpty(v)) {
    const { [key]: _omit, ...rest } = errors.value;
    errors.value = rest;
  }
  emit('update:modelValue', { ...props.modelValue, [key]: v });
}
// 20261115-chenweihua：YYYY-MM-DD → 本地午夜时间戳。new Date(字符串) 是 UTC 午夜，
// 负偏移时区下 picker 会显示前一天，故按日历字段构造本地时间。
function tsOf(v: any): number | null {
  if (!v) return null;
  const [y, m, d] = String(v).split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}
function toDateStr(ts: number | null): string | null {
  if (ts === null) return null;
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function dateValue(key: string): number | null {
  return tsOf(props.modelValue[key]);
}
function setDate(key: string, ts: number | null) {
  setField(key, toDateStr(ts));
}
async function addRow(field: HrField) {
  const rows = [...(props.modelValue[field.key] ?? [])];
  const row: Record<string, any> = {};
  (field.rowColumns ?? []).forEach(c => {
    row[c.key] = c.type === 'number' ? 0 : '';
  });
  rows.push(row);
  setField(field.key, rows);
  newRowKey.value = `${field.key}-${rows.length - 1}`;
  await nextTick();
  document.querySelector(`[data-row="${newRowKey.value}"]`)?.scrollIntoView({ behavior: 'auto' });
}
function removeRow(field: HrField, idx: number) {
  const rows = [...(props.modelValue[field.key] ?? [])];
  rows.splice(idx, 1);
  setField(field.key, rows);
}
// 20261115-chenweihua：单元格更新收成一个 patch 对象，守住 max-params≤3。
function setRowCell(field: HrField, idx: number, patch: Record<string, any>) {
  const rows = (props.modelValue[field.key] ?? []).map((r: any, i: number) => (i === idx ? { ...r, ...patch } : r));
  setField(field.key, rows);
}
function onFiles(field: HrField, files: { name: string }[]) {
  // 20261115-chenweihua：演示态附件只存文件名与 demo:// 占位协议；后台态接通后换真实上传（届时此层整体移除）。
  setField(
    field.key,
    files.map(f => ({ name: f.name, url: `demo://${f.name}` }))
  );
}
function fileList(key: string) {
  // 20261115-chenweihua：Naive 按 file.id 定位删除（doChange findIndex），id 全缺时删第二个实删第一个；
  // status 须 finished 才渲染删除按钮（showRemoveButton 只认 finished）。模型仍只存 {name,url}，
  // id 在此派生：用 url，重复时追加索引后缀保证唯一（审查 R20）。
  const used = new Set<string>();
  return (props.modelValue[key] ?? []).map((f: any, i: number) => {
    const base = String(f.url ?? '');
    let id = base;
    let n = i;
    while (used.has(id)) {
      id = `${base}#${n}`;
      n += 1;
    }
    used.add(id);
    return { id, name: f.name, url: f.url, status: 'finished' as const };
  });
}
function validate(): boolean {
  const errs: Record<string, string> = {};
  props.sections.forEach(s =>
    s.fields.forEach(f => {
      if (f.required && isEmpty(props.modelValue[f.key])) errs[f.key] = `${f.label}必填`;
    })
  );
  errors.value = errs;
  return Object.keys(errs).length === 0;
}
defineExpose({ validate });
</script>

<template>
  <div class="hr-form">
    <section v-for="s in sections" :key="s.title" class="hr-form__section">
      <h3 class="hr-form__section-title">{{ s.title }}</h3>
      <div class="hr-form__grid">
        <NFormItem
          v-for="f in s.fields"
          :key="f.key"
          :label="f.label"
          :required="f.required"
          :feedback="errors[f.key]"
          :validation-status="errors[f.key] ? 'error' : undefined"
          :class="{ 'hr-form__item--wide': f.type === 'rows' || f.type === 'textarea' || f.type === 'attachment' }"
        >
          <NInput v-if="f.type === 'text'" :value="modelValue[f.key] ?? ''" @update:value="v => setField(f.key, v)" />
          <NInputNumber
            v-else-if="f.type === 'number'"
            :value="modelValue[f.key] ?? null"
            style="width: 100%"
            @update:value="v => setField(f.key, v)"
          />
          <NSelect
            v-else-if="f.type === 'select'"
            :value="modelValue[f.key] ?? null"
            :options="f.options ?? []"
            @update:value="v => setField(f.key, v)"
          />
          <NDatePicker
            v-else-if="f.type === 'date'"
            type="date"
            :value="dateValue(f.key)"
            style="width: 100%"
            @update:value="v => setDate(f.key, typeof v === 'number' ? v : null)"
          />
          <NInput
            v-else-if="f.type === 'textarea'"
            type="textarea"
            :value="modelValue[f.key] ?? ''"
            :rows="3"
            @update:value="v => setField(f.key, v)"
          />
          <div v-else-if="f.type === 'rows'" class="hr-form__rows">
            <!-- R49：源断言为 any[]，v-for 索引才落 number（any 源经 renderList 对象重载会把 idx 推成 string） -->
            <div
              v-for="(row, idx) in (modelValue[f.key] ?? []) as any[]"
              :key="idx"
              class="hr-form__row"
              :class="{ 'hr-form__row--new': newRowKey === `${f.key}-${idx}` }"
              :data-row="`${f.key}-${idx}`"
            >
              <div v-for="c in f.rowColumns ?? []" :key="c.key" class="hr-form__cell">
                <label class="hr-form__cell-label">{{ c.label }}</label>
                <NInputNumber
                  v-if="c.type === 'number'"
                  :value="row[c.key]"
                  size="small"
                  @update:value="v => setRowCell(f, idx, { [c.key]: v })"
                />
                <NSelect
                  v-else-if="c.type === 'select'"
                  :value="row[c.key] || null"
                  :options="c.options ?? []"
                  size="small"
                  @update:value="v => setRowCell(f, idx, { [c.key]: v })"
                />
                <NDatePicker
                  v-else-if="c.type === 'date'"
                  type="date"
                  size="small"
                  :value="tsOf(row[c.key])"
                  @update:value="v => setRowCell(f, idx, { [c.key]: toDateStr(typeof v === 'number' ? v : null) })"
                />
                <NInput
                  v-else
                  :value="row[c.key] ?? ''"
                  size="small"
                  @update:value="v => setRowCell(f, idx, { [c.key]: v })"
                />
              </div>
              <NButton text type="error" size="small" @click="removeRow(f, idx)">删除</NButton>
            </div>
            <NButton dashed size="small" :data-test="`add-row-${f.key}`" @click="addRow(f)">+ 添加行</NButton>
          </div>
          <NUpload
            v-else-if="f.type === 'attachment'"
            :default-upload="false"
            :file-list="fileList(f.key)"
            @update:file-list="(fs: any[]) => onFiles(f, fs)"
          >
            <NButton size="small">上传附件</NButton>
          </NUpload>
        </NFormItem>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hr-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.hr-form__section-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  border-left: 3px solid rgb(var(--primary-color));
  padding-left: 8px;
}
.hr-form__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 20px;
}
.hr-form__item--wide {
  grid-column: 1 / -1;
}
.hr-form__rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.hr-form__row {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  padding: 8px;
  border: 1px solid var(--divider-color, #efeff5);
  border-radius: var(--app-radius, 6px);
}
.hr-form__row--new {
  border-color: rgb(var(--primary-color));
  background: color-mix(in srgb, rgb(var(--primary-color)) 6%, transparent);
}
.hr-form__cell {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hr-form__cell-label {
  font-size: 12px;
  opacity: 0.7;
}
</style>
