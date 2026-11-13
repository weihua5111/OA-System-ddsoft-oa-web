<script setup lang="ts">
// 20261113-chenweihua：通用实体工作区（演示层 reusable）= PvCrud + 专业级分节表单 + 行项目编辑 + 详情抽屉 + 状态流转。
// 依赖：naive-ui、PvCrud、demo/store、demo/mode、demo/source、service/api/partner。被依赖：srm/drm/prm/contract 各实体页签。
// 约束：表单分节+必填校验+行项目自动合计（对齐 SRM/DRM/PRM 最佳实践）；继承主项目主题；开关关闭走后台；审批仅预留。
import { computed, h, nextTick, reactive, ref } from 'vue';
import { type DataTableColumns, NTag } from 'naive-ui';
import { partnerCreate, partnerUpdate } from '@/service/api/partner';
import { pushToast } from '../demo/store';
import { demoMode } from '../demo/mode';
import { reloadPartnerData, resourceOf } from '../demo/source';
import PvCrud from './PvCrud.vue';

export interface FieldDef {
  key: string;
  label: string;
  type?:
    | 'text'
    | 'textarea'
    | 'number'
    | 'money'
    | 'wan'
    | 'percent'
    | 'date'
    | 'select'
    | 'multiselect'
    | 'status'
    | 'switch'
    | 'upload';
  options?: { label: string; value: string }[];
  width?: number;
  required?: boolean;
  group?: string;
  placeholder?: string;
  help?: string;
  span?: 1 | 2;
  unit?: string;
}
export interface LineField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'money' | 'select';
  options?: { label: string; value: string }[];
  width?: number;
}
export interface LinesDef {
  key: string;
  title: string;
  fields: LineField[];
  totalKey?: string;
}
export interface WorkflowDef {
  label: string;
  when: string[];
  to: string;
  key?: string;
  tone?: 'primary' | 'error' | 'warning' | 'success';
}
const props = withDefaults(
  defineProps<{
    rows: any[];
    fields: FieldDef[];
    rowKey?: string;
    searchKeys?: string[];
    searchPlaceholder?: string;
    filters?: { key: string; label: string; options: { label: string; value: string }[] }[];
    createLabel?: string;
    statusKey?: string;
    statusMap?: Record<string, [string, string]>;
    workflow?: WorkflowDef[];
    lines?: LinesDef | null;
  }>(),
  {
    rowKey: 'id',
    searchKeys: () => [],
    searchPlaceholder: '搜索…',
    filters: () => [],
    createLabel: '',
    statusKey: 'status',
    statusMap: () => ({}),
    workflow: () => [],
    lines: null
  }
);

const modalShow = ref(false);
const mode = ref<'create' | 'edit'>('create');
const editingRow = ref<any>(null);
const drawerRow = ref<any>(null);
const form = reactive<Record<string, any>>({});
const errors = reactive<Record<string, string>>({});

function fmt(f: FieldDef, v: any): string {
  if (v === undefined || v === null || v === '') return '—';
  if (f.type === 'money') return Number(v).toLocaleString();
  if (f.type === 'wan') return `${v}万`;
  if (f.type === 'percent') return `${v}%`;
  if (f.type === 'select' || f.type === 'multiselect')
    return Array.isArray(v)
      ? v.map(x => f.options?.find(o => o.value === x)?.label ?? x).join('、')
      : (f.options?.find(o => o.value === v)?.label ?? String(v));
  if (f.type === 'status') return props.statusMap[v]?.[0] ?? String(v);
  if (f.type === 'switch') return v ? '是' : '否';
  if (f.type === 'upload') return Array.isArray(v) ? v.map((x: any) => x.name ?? x).join('、') || '—' : String(v);
  return String(v);
}
const columns = computed<DataTableColumns<any>>(() =>
  props.fields.map(f => ({
    title: f.label,
    key: f.key,
    width: f.width,
    minWidth: f.width ? undefined : 132,
    ellipsis: { tooltip: true },
    sorter:
      f.type === 'number' || f.type === 'money' || f.type === 'wan' || f.type === 'percent'
        ? (a: any, b: any) => Number(a[f.key]) - Number(b[f.key])
        : f.type === 'text'
          ? (a: any, b: any) => String(a[f.key]).localeCompare(String(b[f.key]))
          : undefined,
    render: (r: any) => {
      if (f.type === 'status') {
        const c = props.statusMap[r[f.key]] ?? [String(r[f.key]), ''];
        return h(NTag, { size: 'small', bordered: false, type: (c[1] || undefined) as never }, () => c[0]);
      }
      if (f.type === 'percent' || f.type === 'money' || f.type === 'wan')
        return h('span', { style: { fontWeight: 600, fontVariantNumeric: 'tabular-nums' } }, fmt(f, r[f.key]));
      return fmt(f, r[f.key]);
    }
  }))
);

const groups = computed(() => {
  const order: string[] = [];
  const map = new Map<string, FieldDef[]>();
  props.fields.forEach(f => {
    const g = f.group ?? '基本信息';
    if (!map.has(g)) {
      map.set(g, []);
      order.push(g);
    }
    map.get(g)!.push(f);
  });
  return order.map(name => ({ name, fields: map.get(name)! }));
});

function emptyLine(): Record<string, any> {
  const l: Record<string, any> = {};
  props.lines?.fields.forEach(lf => {
    l[lf.key] = lf.type === 'number' || lf.type === 'money' ? 0 : '';
  });
  return l;
}
function recalc(): void {
  if (props.lines?.totalKey) {
    const sum = (form[props.lines.key] ?? []).reduce(
      (s: number, l: any) => s + (Number(l.qty) || 0) * (Number(l.price) || 0),
      0
    );
    form[props.lines.totalKey] = Math.round(sum);
  }
}
const linesWrap = ref<HTMLElement | null>(null);
function addLine(): void {
  form[props.lines!.key].push(emptyLine());
  recalc();
  nextTick(() => {
    const rows = linesWrap.value?.querySelectorAll('.lines-row');
    const last = rows?.[rows.length - 1] as HTMLElement | undefined;
    last?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    last?.classList.add('line-flash');
    window.setTimeout(() => last?.classList.remove('line-flash'), 900);
  });
}
function removeLine(i: number): void {
  form[props.lines!.key].splice(i, 1);
  recalc();
}

function openCreate(): void {
  mode.value = 'create';
  editingRow.value = null;
  Object.keys(errors).forEach(k => delete errors[k]);
  props.fields.forEach(f => {
    form[f.key] =
      f.type === 'multiselect' || f.type === 'upload'
        ? []
        : f.type === 'switch'
          ? false
          : f.type === 'number' || f.type === 'money' || f.type === 'wan' || f.type === 'percent'
            ? 0
            : f.type === 'select' || f.type === 'status'
              ? (f.options?.[0]?.value ?? '')
              : '';
  });
  if (props.lines) {
    form[props.lines.key] = [emptyLine()];
    if (props.lines.totalKey) form[props.lines.totalKey] = 0;
  }
  modalShow.value = true;
}
function openEdit(row: any): void {
  mode.value = 'edit';
  editingRow.value = row;
  Object.keys(errors).forEach(k => delete errors[k]);
  props.fields.forEach(f => {
    form[f.key] = row[f.key] ?? (f.type === 'multiselect' || f.type === 'upload' ? [] : '');
  });
  if (props.lines) {
    form[props.lines.key] = row[props.lines.key] ? JSON.parse(JSON.stringify(row[props.lines.key])) : [];
  }
  modalShow.value = true;
}
function validate(): boolean {
  let ok = true;
  props.fields.forEach(f => {
    if (!f.required) return;
    const v = form[f.key];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
    if (empty) {
      errors[f.key] = `${f.label}为必填项`;
      ok = false;
    } else delete errors[f.key];
  });
  if (!ok) pushToast('warning', '请完善必填项后再保存');
  return ok;
}
async function save(): Promise<void> {
  if (!validate()) return;
  const payload = { ...form };
  if (!demoMode.value) {
    const res = resourceOf(props.rows);
    if (res) {
      try {
        if (mode.value === 'edit' && editingRow.value) await partnerUpdate(res, { ...editingRow.value, ...payload });
        else await partnerCreate(res, payload);
        await reloadPartnerData();
        pushToast('success', mode.value === 'edit' ? '记录已更新' : '记录已创建');
        modalShow.value = false;
      } catch {
        pushToast('error', '后台保存失败，请检查后台服务');
      }
      return;
    }
  }
  if (mode.value === 'edit' && editingRow.value) {
    Object.assign(editingRow.value, payload);
    pushToast('success', '记录已更新');
  } else {
    props.rows.unshift({ ...payload, [props.rowKey]: `n${Date.now()}` });
    pushToast('success', '记录已创建');
  }
  modalShow.value = false;
}
async function runWorkflow(w: WorkflowDef): Promise<void> {
  if (!drawerRow.value) return;
  if (!demoMode.value) {
    const res = resourceOf(props.rows);
    if (res) {
      try {
        await partnerUpdate(res, { ...drawerRow.value, [w.key ?? props.statusKey]: w.to });
        await reloadPartnerData();
        pushToast('success', `${w.label}成功`);
      } catch {
        pushToast('error', '后台更新失败');
      }
      return;
    }
  }
  drawerRow.value[w.key ?? props.statusKey] = w.to;
  pushToast('success', `${w.label}成功（审批预留）`);
}
const activeWorkflow = computed(() =>
  props.workflow.filter(w => drawerRow.value && w.when.includes(drawerRow.value[w.key ?? props.statusKey]))
);
</script>

<template>
  <div>
    <PvCrud
      :rows="rows"
      :columns="columns"
      :row-key="rowKey"
      :search-keys="searchKeys"
      :search-placeholder="searchPlaceholder"
      :filters="filters"
      :create-label="createLabel"
      @create="openCreate"
      @edit="openEdit"
      @view="(r: any) => (drawerRow = r)"
    >
      <!-- 页签级自定义动作透传给检索条右侧（与「新建」并列，见 PvCrud extra-actions） -->
      <template v-if="$slots['extra-actions']" #extra-actions>
        <slot name="extra-actions" />
      </template>
    </PvCrud>

    <NModal
      v-model:show="modalShow"
      preset="card"
      :title="mode === 'edit' ? '编辑记录' : (createLabel || '新建记录').replace('＋ ', '')"
      style="width: 1080px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="90" size="small" class="pro-form">
        <div v-for="g in groups" :key="g.name" class="form-section">
          <div class="section-title">{{ g.name }}</div>
          <NGrid :cols="3" :x-gap="14">
            <NGi
              v-for="f in g.fields"
              :key="f.key"
              :span="f.span ?? (f.type === 'textarea' || f.type === 'multiselect' || f.type === 'upload' ? 3 : 1)"
            >
              <NFormItem
                :label="f.label"
                :required="f.required"
                :feedback="errors[f.key]"
                :validation-status="errors[f.key] ? 'error' : undefined"
              >
                <NSelect
                  v-if="f.type === 'select' || f.type === 'status'"
                  v-model:value="form[f.key]"
                  :options="
                    f.type === 'status'
                      ? Object.entries(statusMap).map(([v, c]) => ({ label: c[0], value: v }))
                      : f.options
                  "
                  :placeholder="f.placeholder ?? `请选择${f.label}`"
                />
                <NSelect
                  v-else-if="f.type === 'multiselect'"
                  v-model:value="form[f.key]"
                  multiple
                  :options="f.options"
                  :placeholder="f.placeholder ?? `请选择${f.label}`"
                />
                <input v-else-if="f.type === 'date'" v-model="form[f.key]" type="date" class="pv-date" />
                <NSwitch v-else-if="f.type === 'switch'" v-model:value="form[f.key]" />
                <NInput
                  v-else-if="f.type === 'textarea'"
                  v-model:value="form[f.key]"
                  type="textarea"
                  :rows="2"
                  :placeholder="f.placeholder"
                />
                <div
                  v-else-if="f.type === 'number' || f.type === 'money' || f.type === 'wan' || f.type === 'percent'"
                  class="num-wrap"
                >
                  <NInputNumber v-model:value="form[f.key]" style="width: 100%" :placeholder="f.placeholder" />
                  <span v-if="f.unit || f.type === 'wan' || f.type === 'percent'" class="unit">
                    {{ f.unit ?? (f.type === 'wan' ? '万' : '%') }}
                  </span>
                </div>
                <NUpload
                  v-else-if="f.type === 'upload'"
                  v-model:file-list="form[f.key]"
                  :default-upload="false"
                  multiple
                >
                  <NButton size="small">上传附件</NButton>
                </NUpload>
                <NInput v-else v-model:value="form[f.key]" :placeholder="f.placeholder ?? `请输入${f.label}`" />
              </NFormItem>
              <div v-if="f.help" class="help">{{ f.help }}</div>
            </NGi>
          </NGrid>
        </div>

        <div v-if="lines" ref="linesWrap" class="form-section">
          <div class="section-title">
            {{ lines.title }}
            <NButton size="tiny" type="primary" quaternary @click="addLine">＋ 添加行</NButton>
          </div>
          <div
            class="lines-head"
            :style="{
              gridTemplateColumns: lines.fields.map(lf => (lf.width ? `${lf.width}px` : '1fr')).join(' ') + ' 40px'
            }"
          >
            <span v-for="lf in lines.fields" :key="lf.key">{{ lf.label }}</span>
            <span />
          </div>
          <div
            v-for="(ln, i) in form[lines.key]"
            :key="i"
            class="lines-row"
            :style="{
              gridTemplateColumns: lines.fields.map(lf => (lf.width ? `${lf.width}px` : '1fr')).join(' ') + ' 40px'
            }"
          >
            <template v-for="lf in lines.fields" :key="lf.key">
              <NInputNumber
                v-if="lf.type === 'number' || lf.type === 'money'"
                v-model:value="ln[lf.key]"
                size="small"
                @update:value="recalc"
              />
              <NSelect v-else-if="lf.type === 'select'" v-model:value="ln[lf.key]" size="small" :options="lf.options" />
              <NInput v-else v-model:value="ln[lf.key]" size="small" />
            </template>
            <NButton size="tiny" quaternary type="error" @click="removeLine(i)">✕</NButton>
          </div>
          <div class="lines-foot">
            <NButton size="small" type="primary" quaternary @click="addLine">＋ 添加行</NButton>
            <div v-if="lines.totalKey" class="lines-total">
              合计：
              <strong>{{ Number(form[lines.totalKey] ?? 0).toLocaleString() }}</strong>
              元（自动计算 = Σ 数量×单价）
            </div>
          </div>
        </div>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="save">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!--
      20261113-chenweihua：记录详情由右抽屉改为全屏弹框，不再保留抽屉。
      尺寸只用内联 style：naive-ui 的弹框会 teleport 到 body，组件的 scoped 样式
      够不到它，写类名不生效；同模块的新建/编辑弹框也是靠内联 style 控宽，一致。
      卡片本身改成纵向 flex，内容区 flex:1 + min-height:0 + overflow:auto，
      于是标题栏钉在顶部、正文自己滚，底部动作区不会被挤出视口。
      100dvh 而非 100vh：带地址栏的移动端视口下 100vh 会超出一屏导致裁切。
      插槽名 drawer-extra 保持不变（srm/prm 共六处页签在用），只是承载容器换掉。
    -->
    <NModal
      :show="!!drawerRow"
      preset="card"
      title="记录详情"
      closable
      style="width: 100vw; height: 100dvh; max-width: 100vw; border-radius: 0; display: flex; flex-direction: column"
      content-style="flex: 1; min-height: 0; overflow: auto"
      @update:show="
        (v: boolean) => {
          if (!v) drawerRow = null;
        }
      "
    >
      <!-- 关闭动效期间弹框仍挂着内容节点，此时行数据已置空，必须用 v-if 兜住 -->
      <template v-if="drawerRow">
        <NDescriptions :column="1" size="small" bordered label-placement="left">
          <NDescriptionsItem v-for="f in fields" :key="f.key" :label="f.label">
            {{ fmt(f, drawerRow[f.key]) }}
          </NDescriptionsItem>
        </NDescriptions>
        <div v-if="lines && drawerRow[lines.key]?.length" class="drawer-lines">
          <div class="section-title">{{ lines.title }}</div>
          <div v-for="(ln, i) in drawerRow[lines.key]" :key="i" class="drawer-line">
            {{ lines.fields.map(lf => `${lf.label} ${ln[lf.key] ?? '—'}`).join(' · ') }}
          </div>
        </div>
        <div v-if="activeWorkflow.length" class="wf">
          <div class="wf-title">状态流转（人工确认 · 审批预留）</div>
          <NSpace>
            <NButton
              v-for="w in activeWorkflow"
              :key="w.label"
              size="small"
              :type="w.tone ?? 'primary'"
              @click="runWorkflow(w)"
            >
              {{ w.label }}
            </NButton>
          </NSpace>
        </div>
        <slot name="drawer-extra" :row="drawerRow" />
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.pro-form {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 6px;
}
.form-section {
  margin-bottom: 14px;
}
.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 800;
  color: var(--pv-primary);
  margin-bottom: 10px;
  padding-left: 8px;
  border-left: 3px solid var(--pv-primary);
}
.num-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}
.unit {
  font-size: 12px;
  color: var(--pv-muted);
  flex: 0 0 auto;
}
.pv-date {
  width: 100%;
  height: 34px;
  border: 1px solid var(--pv-border);
  border-radius: 6px;
  padding: 0 10px;
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 13px;
  color-scheme: light dark;
}
.pv-date:focus {
  outline: none;
  border-color: var(--pv-primary);
  box-shadow: 0 0 0 2px var(--pv-primary-soft);
}
.help {
  font-size: 12px;
  color: var(--pv-muted);
  margin: -4px 0 6px;
}
.lines-head,
.lines-row {
  display: grid;
  gap: 8px;
  align-items: center;
  margin-bottom: 6px;
}
.lines-head {
  font-size: 12px;
  color: var(--pv-muted);
  font-weight: 600;
}
.lines-total {
  margin-top: 8px;
  font-size: 13px;
  color: var(--pv-text-2);
  text-align: right;
}
.lines-total strong {
  color: var(--pv-primary);
  font-size: 15px;
}
.lines-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
}
.lines-foot .lines-total {
  margin-top: 0;
}
.line-flash {
  animation: lineFlash 0.9s ease;
  border-radius: 6px;
}
@keyframes lineFlash {
  0% {
    background: var(--pv-primary-soft);
  }
  100% {
    background: transparent;
  }
}
.drawer-lines {
  margin-top: 14px;
}
.drawer-line {
  font-size: 12px;
  color: var(--pv-text-2);
  background: var(--pv-fill);
  border-radius: 6px;
  padding: 6px 10px;
  margin-bottom: 5px;
}
.wf {
  margin-top: 16px;
}
.wf-title {
  font-size: 13px;
  color: var(--pv-muted);
  margin-bottom: 8px;
}
</style>
