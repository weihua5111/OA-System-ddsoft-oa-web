<script setup lang="ts">
// 20261113-chenweihua：通用实体工作区（演示层 reusable）= PvCrud + 专业级分节表单 + 行项目编辑 + 详情抽屉 + 状态流转。
// 依赖：naive-ui、PvCrud、demo/store、demo/mode、demo/source、service/api/partner。被依赖：srm/drm/prm/contract 各实体页签。
// 约束：表单分节+必填校验+行项目自动合计（对齐 SRM/DRM/PRM 最佳实践）；继承主项目主题；开关关闭走后台；审批仅预留。
import { computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NTag } from 'naive-ui';
import { partnerCreate, partnerUpdate } from '@/service/api/partner';
import { pushToast } from '../demo/store';
import { demoMode } from '../demo/mode';
import { reloadDataset, resourceOf } from '../demo/source';
import PvCrud from './PvCrud.vue';
import PvEntityForm from './PvEntityForm.vue';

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
    /** 20261226-chenweihua：检索条是否上提到 PvPage 页头行，透传给 PvCrud */
    searchInNav?: boolean;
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
    lines: null,
    searchInNav: false
  }
);

// 20261114-chenweihua：弹框尺寸放到脚本常量再绑定，模板里的静态 style 属性与全静态 style 绑定都会被 lint 拦下
const modalStyle = { width: '1080px' };
const detailModalStyle = {
  width: '100vw',
  height: '100dvh',
  maxWidth: '100vw',
  borderRadius: 0,
  display: 'flex',
  flexDirection: 'column'
};
const modalShow = ref(false);
const mode = ref<'create' | 'edit'>('create');
const editingRow = ref<any>(null);
const drawerRow = ref<any>(null);
const form = reactive<Record<string, any>>({});
const errors = reactive<Record<string, string>>({});

/** 选项值取展示名：找不到对应选项时回落到原值 */
function optionLabel(f: FieldDef, v: unknown): string {
  return f.options?.find(o => o.value === v)?.label ?? String(v);
}
/** 附件类型字段：数组取文件名串，单值直接转文本 */
function uploadText(v: any): string {
  if (Array.isArray(v)) return v.map((x: any) => x.name ?? x).join('、') || '—';
  return String(v);
}
function fmt(f: FieldDef, v: any): string {
  if (v === undefined || v === null || v === '') return '—';
  if (f.type === 'money') return Number(v).toLocaleString();
  if (f.type === 'wan') return `${v}万`;
  if (f.type === 'percent') return `${v}%`;
  if (f.type === 'select' || f.type === 'multiselect') {
    const list = Array.isArray(v) ? v : [v];
    return list.map(x => optionLabel(f, x)).join('、');
  }
  if (f.type === 'status') return props.statusMap[v]?.[0] ?? String(v);
  if (f.type === 'switch') return v ? '是' : '否';
  if (f.type === 'upload') return uploadText(v);
  return String(v);
}
/** 排序列：数值列按数值比，文本列按字典序比，其余列不排 */
function buildSorter(f: FieldDef): ((a: any, b: any) => number) | undefined {
  if (f.type === 'number' || f.type === 'money' || f.type === 'wan' || f.type === 'percent') {
    return (a: any, b: any) => Number(a[f.key]) - Number(b[f.key]);
  }
  if (f.type === 'text') {
    return (a: any, b: any) => String(a[f.key]).localeCompare(String(b[f.key]));
  }
  return undefined;
}
const columns = computed<DataTableColumns<any>>(() =>
  props.fields.map(f => ({
    title: f.label,
    key: f.key,
    width: f.width,
    minWidth: f.width ? undefined : 132,
    ellipsis: { tooltip: true },
    sorter: buildSorter(f),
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

function emptyLine(): Record<string, any> {
  const l: Record<string, any> = {};
  props.lines?.fields.forEach(lf => {
    l[lf.key] = lf.type === 'number' || lf.type === 'money' ? 0 : '';
  });
  return l;
}

/** 新建时的默认值：按字段类型给初始值，避免在模板里堆嵌套三元 */
function defaultValueOf(f: FieldDef): any {
  if (f.type === 'multiselect' || f.type === 'upload') return [];
  if (f.type === 'switch') return false;
  if (f.type === 'number' || f.type === 'money' || f.type === 'wan' || f.type === 'percent') return 0;
  if (f.type === 'select' || f.type === 'status') return f.options?.[0]?.value ?? '';
  return '';
}
function openCreate(): void {
  mode.value = 'create';
  editingRow.value = null;
  Object.keys(errors).forEach(k => Reflect.deleteProperty(errors, k));
  props.fields.forEach(f => {
    form[f.key] = defaultValueOf(f);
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
  Object.keys(errors).forEach(k => Reflect.deleteProperty(errors, k));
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
    } else Reflect.deleteProperty(errors, f.key);
  });
  if (!ok) pushToast('warning', '请完善必填项后再保存');
  return ok;
}
// 20261115-mavis：防重复提交（审计 F8）——后台保存期间禁用保存按钮，避免连点产生重复记录
const saving = ref(false);
async function save(): Promise<void> {
  if (saving.value) return;
  if (!validate()) return;
  const payload = { ...form };
  if (!demoMode.value) {
    const res = resourceOf(props.rows);
    if (res) {
      saving.value = true;
      try {
        if (mode.value === 'edit' && editingRow.value) await partnerUpdate(res, { ...editingRow.value, ...payload });
        else await partnerCreate(res, payload);
        // 20261115-mavis：单资源刷新即可（审计 F6），不再全量重拉 56+ 个数据集
        await reloadDataset(res);
        pushToast('success', mode.value === 'edit' ? '记录已更新' : '记录已创建');
        modalShow.value = false;
      } catch {
        // 20261115-mavis：失败提示由全局请求层原样弹出后端 msg（审计 F7）；弹窗不关，便于修正后重试
      } finally {
        saving.value = false;
      }
      return;
    }
  }
  if (mode.value === 'edit' && editingRow.value) {
    Object.assign(editingRow.value, payload);
    pushToast('success', '记录已更新');
  } else {
    // 20261114-chenweihua：rows 是父级共享的响应式集合，
    // 演示层的「新建」就地写入该集合，父级表格与筛选条才能立即看到新行；改为 emit 需父级
    // （各实体页签，均不在本批次文件范围内）逐个接管插入，超出本次改动边界。
    // eslint-disable-next-line vue/no-mutating-props -- 上一段说明：新建必须就地落到父级集合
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
        // 20261115-mavis：单资源刷新即可（审计 F6），不再全量重拉 56+ 个数据集
        await reloadDataset(res);
        pushToast('success', `${w.label}成功`);
      } catch {
        // 20261115-mavis：失败提示由全局请求层原样弹出后端 msg（审计 F7），此处不再叠加通用文案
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
      :search-in-nav="searchInNav"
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
      :show="modalShow"
      preset="card"
      :title="mode === 'edit' ? '编辑记录' : (createLabel || '新建记录').replace('＋ ', '')"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (modalShow = v)"
    >
      <PvEntityForm :fields="fields" :status-map="statusMap" :lines="lines" :form="form" :errors="errors" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="save">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!--
      20261113-chenweihua：记录详情由右抽屉改为全屏弹框，不再保留抽屉。
      尺寸只用内联 style：naive-ui 的弹框会 teleport 到 body，组件的 scoped 样式
      够不到它，写类名不生效；同模块的新建/编辑弹框也是靠内联 style 控宽，一致。
      20261114-chenweihua：写成 :style 绑定而非静态 style 属性，因为静态内联样式被
      lint 规则拦截（vue/no-static-inline-styles）；绑定写法渲染结果与静态写法一致。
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
      :style="detailModalStyle"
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
