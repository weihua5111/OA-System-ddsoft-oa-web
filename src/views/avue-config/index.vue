<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { Crud as AvueCrud } from '@smallwei/avue';
import '@smallwei/avue/lib/index.css';
import '@/assets/styles/avue-isolated.scss';
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';
import { fetchAvueConfigDetail, fetchCreateAvueConfig, fetchUpdateAvueConfig } from '@/service/api/avue/config';
// 20261003-chenweihua：绑定 / 字段来源解析 / 运行时数据 接口
import {
  type AvueBindingVO,
  type AvueFieldVO,
  fetchGetBinding,
  fetchInstanceColumns,
  fetchMetaFields,
  fetchMetaSteps,
  fetchSaveBinding
} from '@/service/api/avue/binding';
// 20261004-chenweihua：G1 字段三步迁移接口
import {
  type AvueMigrationVO,
  fetchMigrationExecute,
  fetchMigrationHistory,
  fetchMigrationPlan,
  fetchMigrationRollback
} from '@/service/api/avue/migration';
// 20261104-chenweihua：绑定模式需要表单设计器列表 + 设计器原始 JSON（解析 rule[] 富化列属性）
import { getFormContent, getFormDesignList } from '@/service/api/formDesign/formDesign';
// 20261104-chenweihua：流程下拉改用「已发布流程定义」——步骤表按 definition_id 存，模型 id 查不到步骤
import { fetchPublishedDefinitionList } from '@/service/api/workflow';
import {
  parseAvueOption,
  runtimeColumnToEditor,
  runtimeGlobalsToEditor,
  stringifyAvueOption
} from '@/utils/avueOption';
import { formatSecurityWarnings, scanAvueOptionJsonSecurity } from '@/utils/avueOptionSecurity';
import { compileStrict, fnSource } from '@/utils/safeEvaluator';
import {
  ALIGN_OPTIONS,
  COLUMN_TYPES,
  CONTROLS_POSITION_OPTIONS,
  DATE_TYPES,
  DIALOG_TYPE_OPTIONS,
  FIXED_OPTIONS,
  LABEL_POSITION_OPTIONS,
  MENU_TYPE_OPTIONS,
  NUMBER_TYPES,
  SEARCH_TYPE_OPTIONS,
  SIZE_OPTIONS,
  SORTABLE_OPTIONS,
  TIP_PLACEMENT_OPTIONS,
  UPLOAD_TYPES,
  createDefaultColumn
} from './constants';
// 20261003-chenweihua：option 可逆序列化——保存时编码函数、加载/导入时还原，
// 保证运行时实例与配置时一致，且列回填与 doImport 共用同一逆向转换

defineOptions({ name: 'AvueConfig' });

const ready = ref(false);

const message = useMessage();
const route = useRoute();
const router = useRouter();

onMounted(async () => {
  // 等待 Element Plus + Avue 后台安装完成（deferredBootstrap 已在 app.mount 后启动）
  await ensureElementPlusReady();
  // 安装完成后直接标记就绪——组件已通过 import { Crud } 直接引入 Avue，无需依赖 $AVUE 全局属性
  ready.value = true;
  // 如果路由有 ID 参数，从后端加载配置
  const id = route.params.id;
  if (id) {
    await loadConfigFromBackend(id as string);
  }
});

// 共享状态（须先于下方引用它的逻辑声明）
/**
 * 20261022-mavis：configId / columns 会被「数据绑定」区的 loadBinding、saveBinding、
 * 绑定同步逻辑直接引用。二者原先分别声明在后面的「后端保存/加载」与「列配置」分段，
 * 文本上晚于引用处，触发 @typescript-eslint/no-use-before-define；
 * 而顶层 watch/computed 会立即求值参数，const 晚声明会直接 TDZ 崩页面。
 * 故统一上提到此处——仅调整声明位置，取值与逻辑完全不变。
 */

/** 当前编辑的配置ID（新增时为 null） */
const configId = ref<string | null>(null);

/**
 * 20261114-chenweihua：后端乐观锁版本号。保存时必须原样回传——否则两个人同时编辑同一配置，
 * 后保存者会把前者刚存的 option 整份盖掉，而且双方都提示"保存成功"。
 * 新增后为 0，每次保存成功后用后端返回值覆盖，不必再回查详情。
 */
const loadedVersion = ref<number | null>(null);

/** 列配置（默认模板；正式列以后端保存的 option 为准） */
const columns = ref<any[]>([
  { ...createDefaultColumn(1), label: '用户名', prop: 'name', search: true, required: true },
  { ...createDefaultColumn(2), label: '账号', prop: 'account', search: true, required: true },
  {
    ...createDefaultColumn(3),
    label: '角色',
    prop: 'role',
    type: 'select',
    search: true,
    dicData: '管理员,admin\n普通用户,user'
  },
  { ...createDefaultColumn(4), label: '状态', prop: 'status', type: 'select', search: true, dicData: '启用,0\n禁用,1' },
  {
    ...createDefaultColumn(5),
    label: '创建时间',
    prop: 'createTime',
    type: 'datetime',
    width: '180',
    addDisplay: false,
    editDisplay: false
  }
]);

// 数据绑定（A6：表格 ↔ 表单 / 流程步骤表单）
// 20261003-chenweihua：绑定决定"数据从哪来、新建走哪种行为"，来源字段可一键导入为列配置。
// 绑定存 fe_avue_binding，列配置存 option，二者解耦、分别保存——不耦合、不自动触发对方落盘。

// 20261104-chenweihua：绑定模式即页面顶部下拉的三项，与后端 bindType 取值一一对应。
// 「自定义」= 不绑定来源，列全部手工添加；「自定表单」= 取表单设计器（/formdesign）的表单；
// 「流程表单」= 取流程（定义 → 步骤 → 步骤绑定的表单）。后两者选定即自动铺开字段为列。
const BIND_TYPES = [
  { label: '自定义', value: 'none' },
  { label: '自定表单', value: 'form' },
  { label: '流程表单', value: 'flow_step' }
];
const ADD_BEHAVIORS = [
  { label: '直接增删改查 (crud)', value: 'crud' },
  { label: '自由流（提交给收件人 / 抄送人）', value: 'freeflow' },
  { label: '发起流程 (process)', value: 'process' }
];
const ROW_SCOPES = [
  { label: '仅本人', value: 'self' },
  { label: '本部门', value: 'dept' },
  { label: '全部', value: 'all' }
];

const binding = ref<AvueBindingVO>({
  bindType: 'none',
  addBehavior: 'crud',
  rowScope: 'self',
  instanceColumns: []
});
const formOptions = ref<{ label: string; value: string }[]>([]);
const flowOptions = ref<{ label: string; value: string; procKey: string }[]>([]);
const processOptions = ref<{ label: string; value: string }[]>([]);
const stepOptions = ref<{ label: string; value: string }[]>([]);
const instanceColumnOptions = ref<AvueFieldVO[]>([]);
const bindingSaving = ref(false);
const bindingLoaded = ref(false);

/** 兼容不同返回结构（{data}|ApiResult|{records/rows/list}），避免结构不确定导致空列表 */
function extractList(resp: any): any[] {
  if (!resp) return [];
  const body = resp.data ?? resp;
  if (Array.isArray(body)) return body;
  if (body && Array.isArray(body.data)) return body.data;
  if (body && Array.isArray(body.records)) return body.records;
  if (body && Array.isArray(body.rows)) return body.rows;
  if (body && Array.isArray(body.list)) return body.list;
  return [];
}

// 表单设计器下拉（value = formId，与后端 formKey 的换算只走 formIdOf / formKeyOf 两个函数）
async function loadFormOptions() {
  const resp: any = await getFormDesignList({ pageSize: 200 });
  formOptions.value = extractList(resp)
    .map((f: any) => ({
      label: String(f.formName || f.form_name || ''),
      value: String(f.formId ?? f.form_id ?? '')
    }))
    .filter(o => o.value);
}

/** 表单 key 约定 fd_{formId}：不符合约定的历史 key 解析不出 formId，返回空串 */
function formIdOf(formKey?: string): string {
  return formKey && formKey.startsWith('fd_') ? formKey.slice(3) : '';
}

function formKeyOf(formId?: string): string {
  return formId ? `fd_${formId}` : '';
}

// 流程定义下拉（20261104-chenweihua：改用已发布定义列表，id 才是 fe_wf_step_definition.definition_id，
// 原先取 fe_wf_model.id 会查不到步骤）；key 同时供「新建行为=发起流程」使用
async function loadFlowOptions() {
  const resp: any = await fetchPublishedDefinitionList({ pageSize: 200 });
  const list = extractList(resp);
  flowOptions.value = list.map((d: any) => ({
    label: String(d.name || d.key || ''),
    value: String(d.id),
    // 流程定义 key：流程表单的 procKey 直接取这里，不再另设一个下拉二次选择。
    // 用 || 而非 ??：后端偶发返回空串 key 时也要退化成 definitionId，与上面 label 的取值口径一致
    procKey: String(d.key || d.id)
  }));
  processOptions.value = list.map((d: any) => ({ label: String(d.name || d.key || ''), value: String(d.key ?? d.id) }));
}

/** stepKey → 该步骤绑定的表单 key 列表（流程表单模式第三级下拉的数据源） */
const stepFormKeys = ref<Record<string, string[]>>({});

// 步骤下拉：一个 stepKey 可能绑定多张表单，故步骤名去重、表单 key 归组
async function loadStepOptions(flowId: string) {
  stepOptions.value = [];
  stepFormKeys.value = {};
  if (!flowId) return;
  const { data, error } = await fetchMetaSteps(flowId);
  if (error || !data) return;
  const names = new Map<string, string>();
  const forms = new Map<string, string[]>();
  (data as any[]).forEach((s: any) => {
    const key = String(s.stepKey ?? s.step_key ?? '');
    if (!key) return;
    if (!names.has(key)) names.set(key, String(s.stepName ?? s.step_name ?? s.name ?? key));
    const formKey = String(s.formKey ?? s.form_key ?? '');
    if (!formKey) return;
    const arr = forms.get(key) ?? [];
    if (!arr.includes(formKey)) arr.push(formKey);
    forms.set(key, arr);
  });
  stepOptions.value = [...names].map(([value, label]) => ({ label, value }));
  stepFormKeys.value = Object.fromEntries(forms);
}

/** 当前所选步骤绑定的表单（多表单时可切换，label 尽量用表单名，取不到就退回 key） */
const stepFormOptions = computed(() =>
  (stepFormKeys.value[binding.value.stepKey || ''] || [])
    .map(key => ({
      label: formOptions.value.find(o => o.value === formIdOf(key))?.label || key,
      value: formIdOf(key)
    }))
    .filter(o => o.value)
);

// 实例列候选（流程状态 / 当前处理人等，仅 process 行为用）
async function loadInstanceColumns() {
  const { data } = await fetchInstanceColumns();
  if (data) instanceColumnOptions.value = data;
}

// 表单设计器字段 → 列属性映射
// 20261104-chenweihua：/avue/meta/fields 只给 prop / label / columnType / required，
// 字典项、占位符、输入长度、提示等富属性只存在于设计器 JSON（form-create v4 的 rule[]）里，
// 故前端再解析一次做富化；解析不出（未发布 / 结构异常）就静默降级，字段照常铺开。

/**
 * 设计器组件 type → avue column type
 *
 * 20261104-chenweihua：键名一律取设计器源码里真实的 type
 * （src/views/FormCreate/form-create-src/config/rule/*.js 的 const name），
 * 例如日期是 datePicker、时间选择范围是 timeRange、富文本是 fcEditor/umoEditor，
 * 之前只写了 avue 侧的名字，导致这些控件的列落回默认类型、字典也没带过来。
 * avue 已有的名字（date/datetime/…）保留为恒等映射，供 props.type 二次判定复用。
 */
const FC_TYPE_TO_AVUE: Record<string, string> = {
  // —— 文本类
  input: 'input',
  textarea: 'textarea',
  password: 'password',
  number: 'number',
  inputNumber: 'number',
  // —— 选择类
  select: 'select',
  selectHeader: 'select',
  elSelect: 'select',
  radio: 'radio',
  radios: 'radio',
  checkbox: 'checkbox',
  switch: 'switch',
  cascader: 'cascader',
  tree: 'tree',
  elTreeSelect: 'selectTree',
  elTree: 'selectTree',
  elTransfer: 'select',
  rate: 'rate',
  slider: 'slider',
  color: 'color',
  colorPicker: 'color',
  // —— 日期时间类（细分看 props.type）
  date: 'date',
  datePicker: 'date',
  datetime: 'datetime',
  daterange: 'daterange',
  dateRange: 'daterange',
  datetimerange: 'datetimerange',
  time: 'time',
  timePicker: 'time',
  timerange: 'timerange',
  timeRange: 'timerange',
  // —— 上传 / 富文本
  upload: 'upload',
  uploadFile: 'uploadFile',
  uploadImg: 'uploadImg',
  elImage: 'upload',
  signaturePad: 'input',
  frame: 'ueditor',
  fcEditor: 'ueditor',
  umoEditor: 'ueditor',
  tyeditor: 'ueditor',
  richTextEditor: 'ueditor',
  tiptap: 'ueditor',
  ueditor: 'ueditor',
  // —— 容器
  array: 'array',
  subForm: 'array',
  tableForm: 'array',
  dynamic: 'dynamic'
};

/**
 * 这些控件把真正的列类型藏在 props.type 里，需二次判定：
 * input（textarea/password/number）、datePicker（date/datetime/daterange/datetimerange）、
 * timePicker（time/timerange）。
 */
const SUB_TYPE_HOSTS = new Set(['input', 'datePicker', 'timePicker']);

/** 列类型；设计器里认不出的类型返回空串，交由后端 columnType 兜底，不硬套成输入框 */
function toColumnType(fcType: string, props: Record<string, any>): string {
  const direct = FC_TYPE_TO_AVUE[fcType] ?? '';
  const sub = String(props.type || '');
  if (SUB_TYPE_HOSTS.has(fcType) && FC_TYPE_TO_AVUE[sub]) return FC_TYPE_TO_AVUE[sub];
  return direct;
}

/** 设计器解析出的列属性补丁（只包含配置器认识的键） */
interface ColumnPatch {
  label: string;
  prop: string;
  type: string;
  required: boolean;
  dicData?: string;
  placeholder?: string;
  maxlength?: number;
  minlength?: number;
  multiple?: boolean;
  tip?: string;
}

/** form-create 的 options（数组或 {key:[…]}）→ 配置器字典文本：每行「标签,值」 */
function toDicText(options: any): string {
  let list: any[] = [];
  if (Array.isArray(options)) list = options;
  else if (Array.isArray(options?.key)) list = options.key;
  return list
    .filter((o: any) => o && (o.label !== undefined || o.value !== undefined))
    .map((o: any) => `${o.label ?? o.value},${o.value ?? o.label}`)
    .join('\n');
}

/** 单个规则节点 → 列属性补丁 */
function ruleToPatch(node: any, field: string): ColumnPatch {
  const props = node.props || {};
  const patch: ColumnPatch = {
    prop: field,
    label: (typeof node.title === 'string' && node.title.trim()) || field,
    type: toColumnType(String(node.type || 'input'), props),
    required:
      Boolean(node.$required) || (Array.isArray(node.validate) && node.validate.some((v: any) => v?.required === true))
  };
  if (typeof props.placeholder === 'string' && props.placeholder) patch.placeholder = props.placeholder;
  if (props.maxlength) patch.maxlength = Number(props.maxlength) || 0;
  if (props.minlength) patch.minlength = Number(props.minlength) || 0;
  if (props.multiple) patch.multiple = true;
  // 设计器的选项在 rule 根层（node.options）；个别组件放在 props 里，两种都认
  const dic = toDicText(node.options ?? props.options);
  if (dic) patch.dicData = dic;
  if (typeof node.info === 'string' && node.info.trim()) patch.tip = node.info.trim();
  return patch;
}

/** 设计器内容 JSON → 「prop → 补丁」；rule 是嵌套树（分组 / 子表单 / 数组容器都带 children），必须递归 */
function parseDesignerPatches(content: any): Map<string, ColumnPatch> {
  const patches = new Map<string, ColumnPatch>();
  let rules: any[] = [];
  try {
    let parsed = typeof content === 'string' ? JSON.parse(content) : content;
    // 兼容后端的两种返回形态：data 直接是 formContent 字符串，或被包成 {formContent|content}
    if (parsed && !Array.isArray(parsed) && !parsed.rule) {
      const inner = parsed.formContent ?? parsed.content;
      if (inner) parsed = typeof inner === 'string' ? JSON.parse(inner) : inner;
    }
    rules = Array.isArray(parsed) ? parsed : (parsed?.rule ?? []);
  } catch {
    return patches;
  }
  const walk = (list: any[]) => {
    if (!Array.isArray(list)) return;
    list.forEach((node: any) => {
      if (!node || typeof node !== 'object') return;
      const field = typeof node.field === 'string' ? node.field.trim() : '';
      if (field && !patches.has(field)) patches.set(field, ruleToPatch(node, field));
      if (Array.isArray(node.children)) walk(node.children);
      if (Array.isArray(node.list)) walk(node.list);
    });
  };
  walk(rules);
  return patches;
}

/** 同一张表单的设计器 JSON 在一次编辑会话里只拉一次 */
const designerPatchCache = new Map<string, Map<string, ColumnPatch>>();

async function loadDesignerPatches(formKey: string): Promise<Map<string, ColumnPatch>> {
  const cached = designerPatchCache.get(formKey);
  if (cached) return cached;
  const formId = formIdOf(formKey);
  if (!formId) return new Map<string, ColumnPatch>();
  // version 不传 → 后端取最新一版；失败时打一条 warning，避免「字典没带过来」这类
  // 表现无从排查（列照常铺开，只是缺富属性，静默降级是刻意的，但不能完全没有痕迹）
  const { data, error } = await getFormContent({ formId });
  const patches = parseDesignerPatches(data);
  if (!patches.size) {
    // eslint-disable-next-line no-console
    console.warn('[avue-config] 表单设计器 JSON 未解析出字段属性，列富化降级', { formId, error });
  }
  // 只缓存解析成功的结果：接口偶发失败不应把空补丁钉在会话缓存里，换表单重选还能再取
  if (patches.size) designerPatchCache.set(formKey, patches);
  return patches;
}

/** prop → 上次同步期望写入的属性值，用于分辨「同步写入」与「用户在列详情里手工调整」 */
const lastSyncedValues = new Map<string, Record<string, any>>();

/**
 * 来源字段铺进列配置——增量合并
 *
 * authoritative=true（用户显式选了表单/步骤）：已有同 prop 列的来源属性直接按来源覆盖；
 * authoritative=false（首屏按已存绑定回填）：只有该属性仍是新建列默认值、
 *   或仍等于上次同步写入的值才覆盖，其余一律视为手工调整予以保留。
 * 新字段一律追加到列末尾，不删除既有列。
 */
function mergeFieldsToColumns(fields: AvueFieldVO[], patches: Map<string, ColumnPatch>, authoritative: boolean) {
  const defaults = createDefaultColumn(1) as Record<string, any>;
  // prop → 列下标（同 prop 重复时以首个为准，避免同步写串列）
  const rowOf = new Map<string, number>();
  columns.value.forEach((c: any, i: number) => {
    if (!rowOf.has(c.prop)) rowOf.set(c.prop, i);
  });
  let added = 0;
  fields.forEach(f => {
    if (!f.prop) return;
    const patch: Record<string, any> = { ...patches.get(f.prop) };
    patch.prop ||= f.prop;
    patch.label ||= f.label || f.prop;
    patch.type ||= f.columnType || 'input';
    patch.required ??= Boolean(f.required);
    if (f.visible === false) patch.hide = true;
    if (f.editable === false) patch.disabled = true;

    const at = rowOf.get(f.prop);
    if (at === undefined) {
      const col = createDefaultColumn(columns.value.length + 1) as Record<string, any>;
      Object.assign(col, patch);
      columns.value.push(col);
      rowOf.set(f.prop, columns.value.length - 1);
      added += 1;
    } else {
      const col = columns.value[at] as Record<string, any>;
      const synced = lastSyncedValues.get(f.prop);
      Object.keys(patch).forEach(key => {
        const overwritable = synced ? col[key] === synced[key] : authoritative || col[key] === defaults[key];
        if (overwritable) col[key] = patch[key];
      });
    }
    lastSyncedValues.set(f.prop, patch);
  });
  return added;
}

/** 绑定是否已具备解析来源字段的条件（自定义永远不解析；历史数据只有非 fd_ formKey 时也照样解析） */
function canResolveFields(b: AvueBindingVO): boolean {
  if (b.bindType === 'none') return false;
  if (b.bindType === 'form') return Boolean(b.formId || b.formKey);
  return Boolean(b.flowId && b.stepKey);
}

/** 字段清单的解析来源参数：自定表单按 formKey，流程表单按 flowId + stepKey */
function fieldsParams(b: AvueBindingVO) {
  if (b.bindType === 'form') return { formKey: b.formKey };
  return { source: 'flow_step', flowId: b.flowId, stepKey: b.stepKey };
}

/**
 * 按当前绑定模式把来源字段铺到列配置（只改内存列配置，需点「保存配置」落盘）
 *
 * 「自定义」不动列；字段清单以后端解析为准（含步骤字段权限、流程实例列），
 * 列属性再用前端解析的设计器 rule[] 富化。
 */
async function syncFieldsFromBinding(authoritative: boolean) {
  const b = binding.value;
  if (!canResolveFields(b)) return;
  // formKey 一律由用户选择的 formId 换算；formId 被清空时同步清掉旧的 fd_ key，
  // 避免残留上一步骤/表单的 key 让字段解析和列富化取错来源（不符合 fd_ 约定的历史 key 原样保留）
  if (b.formId) b.formKey = formKeyOf(b.formId);
  else if (formIdOf(b.formKey)) b.formKey = undefined;
  const { data, error } = await fetchMetaFields(fieldsParams(b));
  // 被动同步（打开页面按已存绑定回填）只在实际新增列时提示，避免每次进入都弹提示打扰；
  // 显式选择表单/步骤时来源无字段必须告知用户
  if (error || !data || data.length === 0) {
    if (authoritative) message.warning(error?.message || '该来源没有可用字段');
    return;
  }
  const patches = await loadDesignerPatches(b.formKey || '');
  const added = mergeFieldsToColumns(data, patches, authoritative);
  if (authoritative || added > 0) {
    message.success(`已同步 ${data.length} 个字段到列配置${added ? `，新增 ${added} 列` : ''}`);
  }
}

// 加载当前配置已有的绑定
async function loadBinding() {
  if (!configId.value) return;
  const { data } = await fetchGetBinding(configId.value);
  if (data) {
    binding.value = {
      bindType: data.bindType || 'none',
      addBehavior: data.addBehavior || 'crud',
      rowScope: data.rowScope || 'self',
      instanceColumns: data.instanceColumns || [],
      formId: data.formId || formIdOf(data.formKey),
      formKey: data.formKey,
      formVersion: data.formVersion,
      flowId: data.flowId,
      stepKey: data.stepKey,
      procKey: data.procKey
    };
    if (binding.value.bindType === 'flow_step' && binding.value.flowId) {
      await loadStepOptions(binding.value.flowId);
      // 老数据只存了 formKey（未存 formId），按步骤绑定的首张表单补齐
      if (!binding.value.formId) {
        binding.value.formId = formIdOf((stepFormKeys.value[binding.value.stepKey || ''] || [])[0]);
      }
    }
  }
}

// 加载三个下拉数据源 + 已有绑定，并按绑定铺一次列，全页只跑一次
async function ensureBindingLoaded() {
  if (bindingLoaded.value) return;
  await Promise.all([loadFormOptions(), loadFlowOptions(), loadInstanceColumns()]);
  await loadBinding();
  bindingLoaded.value = true;
  await syncFieldsFromBinding(false);
}

// 模式切换：清空下游选择（「自定义」模式下列配置完全由用户手工维护，不做任何同步）
async function onBindTypeChange() {
  // 新建配置没有走后端加载，首次切模式时补拉一次下拉数据源
  await ensureBindingLoaded();
  binding.value.formId = undefined;
  binding.value.formKey = undefined;
  binding.value.flowId = undefined;
  binding.value.stepKey = undefined;
  stepOptions.value = [];
  stepFormKeys.value = {};
  // 20261104-chenweihua：切换模式必须连带重置新建行为与 procKey。
  // 流程表单隐含「发起流程」（后端 validate 里是同一条不变量），切进来就直接置 process；
  // 切走则回落普通新增并清掉 procKey——留着上一个流程的 key 属脏配置，
  // 保存时后端按新来源重新裁定，界面上重新选一次即可。
  binding.value.addBehavior = binding.value.bindType === 'flow_step' ? 'process' : 'crud';
  binding.value.procKey = undefined;
}

// 表单选择变化：换算并记住 formKey，随即铺开该表单字段（显式选择 → 允许覆盖旧属性）
async function onFormChange() {
  binding.value.formKey = formKeyOf(binding.value.formId);
  await syncFieldsFromBinding(true);
}

// 流程切换 → 清空并重新加载步骤
async function onFlowChange() {
  binding.value.stepKey = undefined;
  binding.value.formId = undefined;
  // 20261104-chenweihua：流程表单下 procKey 由顶部这个流程自动带入（保存以后端按 flowId 反查为准），
  // 这里同步只为「数据绑定」页签立刻显示正确的发起流程，不必再去下面二次选择
  if (binding.value.bindType === 'flow_step') {
    binding.value.addBehavior = 'process';
    binding.value.procKey = flowOptions.value.find(o => o.value === binding.value.flowId)?.procKey;
  }
  await loadStepOptions(binding.value.flowId || '');
}

// 步骤切换 → 自动带上该步骤绑定的首张表单，随即铺开字段
async function onStepChange() {
  const keys = stepFormKeys.value[binding.value.stepKey || ''] || [];
  binding.value.formId = formIdOf(keys[0]);
  await onFormChange();
}

// 保存绑定（存 fe_avue_binding）
async function saveBinding() {
  if (!configId.value) {
    message.warning('请先保存配置再绑定数据源');
    return;
  }
  bindingSaving.value = true;
  try {
    const { error } = await fetchSaveBinding(configId.value, binding.value);
    if (error) {
      message.error(error.message || '绑定保存失败');
      return;
    }
    message.success('绑定已保存');
  } finally {
    bindingSaving.value = false;
  }
}

// 字段迁移（G1：改名/删字段/改类型的三步修复）
// 20261004-chenweihua：已发布表单在设计器里改名/删字段/改类型后，发布链路只增量加列，
// 物理表会留下结构漂移。这里提供"检测→确认→执行/回滚"的闭环入口，
// 数据一律先落 fe_avue_field_migration 记录表再执行，前端只消费后端算好的计划。

const migrationFormKey = ref('');
const migrationPlans = ref<AvueMigrationVO[]>([]);
const migrationHistory = ref<AvueMigrationVO[]>([]);
const migrationBusy = ref(false);
const migrationLoaded = ref(false);
const MIGRATION_KIND_LABELS: Record<string, string> = {
  rename: '改名',
  drop: '删字段（归档）',
  type: '改类型'
};
const MIGRATION_STATUS_LABELS: Record<string, string> = {
  pending: '待执行',
  done: '已执行',
  rolled_back: '已回滚'
};

// 模板展示辅助：模板内直接对导入常量 / Record 做 .find、.includes、下标访问时，
// 超大 SFC 的模板虚拟代码推断会报 TS2551/TS7015/TS7006，统一收敛到 script 内
// 带显式类型的函数；下列函数运行时取值与原模板表达式完全一致。
/** 绑定来源类型 → 中文标签，未匹配时返回 undefined（模板按空文本渲染） */
function bindTypeLabel(bindType: string): string | undefined {
  return BIND_TYPES.find(o => o.value === bindType)?.label;
}
/** 字段迁移变更类型 → 中文标签，未知值回退原值 */
function migrationKindLabel(kind: string): string {
  return MIGRATION_KIND_LABELS[kind] || kind;
}
/** 字段迁移状态 → 中文标签，未知值回退原值 */
function migrationStatusLabel(status: string): string {
  return MIGRATION_STATUS_LABELS[status] || status;
}
/** 列类型 → 中文标签，未匹配或标签为空时回退原始类型 */
function columnTypeLabel(type: string): string {
  return COLUMN_TYPES.find(t => t.value === type)?.label || type;
}
/** 是否数字 / 评分 / 滑块类列 */
function isNumberColumnType(type: string): boolean {
  return NUMBER_TYPES.includes(type);
}
/** 是否日期时间类列 */
function isDateColumnType(type: string): boolean {
  return DATE_TYPES.includes(type);
}
/** 是否上传类列 */
function isUploadColumnType(type: string): boolean {
  return UPLOAD_TYPES.includes(type);
}
/** 列类型下拉选项（本地显式类型常量，供模板 v-for 使用，运行时与 COLUMN_TYPES 同一引用） */
const columnTypeOptions: Array<{ label: string; value: string }> = COLUMN_TYPES;

/** 迁移目标表单 = 当前绑定来源的表单（flow_step 场景其步骤表单同样按 fd_x 发布，此处按绑定 formKey 走） */
const migrationTargetKey = computed(() => {
  const b = binding.value;
  if (b.bindType === 'form' && b.formKey) {
    // 后端约定 formKey 形如 fd_x；下拉里存的是裸 formId，补前缀对齐
    return String(b.formKey).startsWith('fd_') ? String(b.formKey) : `fd_${b.formKey}`;
  }
  return migrationFormKey.value;
});

async function loadMigrationHistory() {
  // 未绑定目标表单时不置 loaded，避免绑定后切回页签历史不再自动加载
  if (!migrationTargetKey.value) return;
  migrationLoaded.value = true;
  const { data, error } = await fetchMigrationHistory(migrationTargetKey.value);
  if (error) {
    message.error(error.message || '迁移历史加载失败');
    return;
  }
  if (data) migrationHistory.value = data;
}

/**
 * 20261004-chenweihua：迁移动作统一骨架——busy 管理→失败提示→成功回调→刷历史。
 * 失败时不执行 onOk；行为与拆分前的三个 runner 逐行等价。
 */
async function withMigrationAction<T>(
  failMsg: string,
  // request 封装的 { data, error } 精确形状随各接口返回而异，此处不写死，
  // 改由调用处显式传 T——否则 T 推不出来会退化成 unknown，
  // 下游 `data || []` 就变成 `{}`，直接触发 TS2322。
  call: () => Promise<{ data?: unknown; error?: { message?: string } | null }>,
  onOk: (data: T | null) => Promise<void>
) {
  migrationBusy.value = true;
  try {
    const { data, error } = await call();
    if (error) {
      message.error(error.message || failMsg);
      return;
    }
    await onOk((data ?? null) as T | null);
    await loadMigrationHistory();
  } finally {
    migrationBusy.value = false;
  }
}

async function runMigrationPlan() {
  if (!migrationTargetKey.value) {
    message.warning('请先在「数据绑定」选择常规表单');
    return;
  }
  await withMigrationAction<AvueMigrationVO[]>(
    '漂移检测失败',
    () => fetchMigrationPlan(migrationTargetKey.value),
    async data => {
      migrationPlans.value = data ?? [];
      message.success(`检测完成：${migrationPlans.value.length} 项漂移（已生成待执行计划）`);
    }
  );
}

async function runMigrationExecute(row: AvueMigrationVO) {
  await withMigrationAction<AvueMigrationVO>(
    '迁移执行失败（已整体回退）',
    () => fetchMigrationExecute(row.id),
    async () => {
      message.success('迁移执行成功');
    }
  );
}

async function runMigrationRollback(row: AvueMigrationVO) {
  await withMigrationAction<AvueMigrationVO>(
    '回滚失败',
    () => fetchMigrationRollback(row.id),
    async () => {
      message.success('已回滚到迁移前结构');
    }
  );
}

/**
 * 当前激活的全局配置页签。
 * 20261022-mavis：必须声明在下方 watch 之前——watch 是 setup 顶层语句，会立即求值第一个参数，
 * 若把 const 留在文件后面的「标签页」分段里，运行时会抛
 * "Cannot access 'globalTab' before initialization"（TDZ），整个页面直接白屏。
 */
const globalTab = ref('基础');

// 切到数据绑定页签时自动加载下拉与已有绑定
watch(globalTab, tab => {
  if (tab === '数据绑定') {
    ensureBindingLoaded();
  }
  // 20261004-chenweihua：切到字段迁移页签时拉一次历史（不自动检测，检测是显式动作）；
  // 顺带确保绑定已加载——迁移目标表单直接取绑定的 formKey，免去先切页签
  if (tab === '字段迁移') {
    ensureBindingLoaded().then(() => {
      if (!migrationLoaded.value) loadMigrationHistory();
    });
  }
});

// 全局配置
const globalConfig = ref({
  // 基础
  size: 'default',
  title: '',
  // 表格外观
  height: '',
  maxHeight: 0,
  stripe: true,
  border: true,
  fit: true,
  showHeader: true,
  header: false,
  highlightCurrentRow: false,
  rowKey: 'id',
  emptyText: '暂无数据',
  calcHeight: 300,
  showOverflowTooltip: false,
  // 虚拟滚动（3.7.0+，大数据量时启用）
  virtualize: false,
  // 序号列
  index: true,
  indexWidth: 50,
  indexFixed: 'left',
  indexLabel: '#',
  // 选择框
  selection: false,
  selectionWidth: 50,
  selectionFixed: 'left',
  reserveSelection: false,
  // 展开行
  expand: false,
  expandWidth: 60,
  expandFixed: 'left',
  defaultExpandAll: false,
  // 操作栏
  menu: true,
  menuWidth: 220,
  menuTitle: '操作',
  menuFixed: 'right',
  menuType: 'text',
  menuAlign: 'center',
  menuHeaderAlign: 'center',
  // 功能按钮
  addBtn: true,
  addBtnText: '新增',
  addBtnIcon: '',
  editBtn: true,
  editBtnText: '编辑',
  editBtnIcon: '',
  delBtn: true,
  delBtnText: '删除',
  delBtnIcon: '',
  viewBtn: false,
  viewBtnText: '查看',
  viewBtnIcon: '',
  updateBtn: true,
  saveBtn: true,
  cancelBtn: true,
  searchBtn: true,
  searchBtnText: '搜索',
  refreshBtn: true,
  columnBtn: true,
  filterBtn: false,
  gridBtn: true,
  dateBtn: false,
  addRowBtn: false,
  showColumnBtn: false,
  // 排序与合计
  showSummary: false,
  sortable: false,
  columnSort: false,
  // 列状态持久化（3.9.2+）
  columnState: false,
  columnStateKey: '',
  // 树形
  lazy: false,
  // 树形父级节点 key
  rowParentKey: '',
  // 卡片
  grid: false,
  gridSpan: 8,
  // 卡片高度
  gridHeight: 0,
  // 卡片背景
  gridBackground: '',
  // 弹窗表单
  dialogType: 'dialog',
  dialogWidth: '60%',
  dialogTop: '12vh',
  // 表单宽度（如 '600px'）
  formWidth: '',
  labelWidth: 80,
  labelPosition: 'right',
  gutter: 20,
  submitText: '确定',
  emptyBtn: true,
  emptyBtnText: '清空',
  menuPosition: 'center',
  dialogDrag: false,
  dialogClickModal: false,
  dialogFullscreen: false,
  // 搜索
  searchSpan: 6,
  searchGutter: 20,
  searchIcon: false,
  searchLabelWidth: 80,
  // 全局对齐
  // 全局列对齐方式
  align: '',
  // 全局表头对齐方式
  headerAlign: '',
  // 默认排序
  // 默认排序字段名
  defaultSortProp: '',
  // 默认排序方向
  defaultSortOrder: '',
  // 树形配置
  // 树形子节点字段名
  treePropsChildren: 'children',
  // 树形是否有子节点字段名
  treePropsHasChildren: 'hasChildren',
  // 样式类名
  // 行样式类名（函数体代码，如 "return row.id % 2 === 0 ? 'row-even' : 'row-odd'"）
  rowClassNameCode: '',
  // 单元格样式类名
  cellClassNameCode: '',
  // 表头行样式类名
  headerRowClassName: '',
  // 回调方法
  // 弹窗打开前回调（函数体代码）
  beforeOpenCode: '',
  // 弹窗关闭前回调（函数体代码）
  beforeCloseCode: '',
  // 合并行/列方法（函数体代码，如 "return { rowspan: 2, colspan: 1 }"）
  spanMethodCode: '',
  // 合计行计算方法（函数体代码）
  summaryMethodCode: '',
  // 导出打印
  // 打印按钮
  printBtn: false,
  // 导出 Excel 按钮
  excelBtn: false,
  // 水印文字
  canvasText: '',
  // 水印透明度
  canvasOpacity: 0.2,
  // 按钮文案（补充）
  // 保存按钮文案
  saveBtnText: '保存',
  // 修改按钮文案（弹窗内）
  updateBtnText: '修改',
  // 取消按钮文案（弹窗内）
  cancelBtnText: '取消',
  // 全局字典
  // 全局字典数据（JSON，如 {"role":[{"label":"管理员","value":"admin"}]}）
  globalDicData: ''
});

// 列配置
// 注：columns 已上提到「共享状态」区声明（须先于数据绑定区的字段同步逻辑引用）
const selectedIndex = ref(0);

function addColumn() {
  columns.value.push(createDefaultColumn(columns.value.length + 1));
  selectedIndex.value = columns.value.length - 1;
}

function removeColumn(idx: number) {
  columns.value.splice(idx, 1);
  // 20261114-chenweihua：删空后原写法会把 selectedIndex 落到 -1，后续 v-model 绑到不存在的列，
  // 输入被静默丢弃。收敛到 0。
  if (selectedIndex.value >= columns.value.length) {
    selectedIndex.value = Math.max(columns.value.length - 1, 0);
  }
}

function moveColumn(idx: number, dir: -1 | 1) {
  const t = idx + dir;
  if (t < 0 || t >= columns.value.length) return;
  [columns.value[idx], columns.value[t]] = [columns.value[t], columns.value[idx]];
  selectedIndex.value = t;
}

// 列批量操作（A4：多选后批量删除/开搜索/设宽）
/**
 * 20261003-chenweihua：A4 列批量操作。多选不破坏现有单选取编辑（selectedIndex），
 * 勾选框只负责把列纳入批量集合；操作后清空集合，避免误操作。
 *
 * 20261114-chenweihua：集合改存 prop 而非下标。下标会随单删/上移下移/批量删/导入回填整体位移，
 * 集合无人同步 → 勾选第 3 列、单删第 1 列后再批量删除，删掉的是原第 4 列。
 */
const selectedProps = ref<Set<string>>(new Set());
const batchWidth = ref(160);

function toggleColumnSelect(prop: string) {
  const next = new Set(selectedProps.value);
  if (next.has(prop)) next.delete(prop);
  else next.add(prop);
  selectedProps.value = next;
}

function clearColumnSelect() {
  selectedProps.value = new Set();
}

function batchRemoveColumns() {
  if (selectedProps.value.size === 0) return;
  // 按 prop 过滤重建，不再按下标 splice
  columns.value = columns.value.filter(col => !selectedProps.value.has(col.prop));
  clearColumnSelect();
  if (selectedIndex.value >= columns.value.length) {
    selectedIndex.value = Math.max(columns.value.length - 1, 0);
  }
}

function batchSetSearch(on: boolean) {
  columns.value.forEach(col => {
    if (selectedProps.value.has(col.prop)) col.search = on;
  });
}

function batchSetWidth(w: number) {
  if (!w || w <= 0) return;
  columns.value.forEach(col => {
    if (selectedProps.value.has(col.prop)) col.width = String(w);
  });
}

// 生成 option

/**
 * 将代码字符串安全转为函数（统一封装，避免多处 eslint no-new-func 告警）
 *
 * 20261029-安全审计 L-10：优先走受限求值引擎（@/utils/safeEvaluator），
 * 求值全程不触 eval；仅超出子集（运行期引用白名单外能力）时惰性回退
 * new Function 并 console.warn。编译失败沿用既有返回 undefined 的降级语义。
 * @param args  形参名列表
 * @param code  函数体代码
 * @returns 编译后的函数，若编译失败返回 undefined
 */
function makeFn(args: string, code: string): any {
  if (!code || !code.trim()) return undefined;
  const argNames = args
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  // 20261112-chenweihua：编译失败不再回退 new Function（审计 M4），受限引擎是唯一执行路径
  return compileStrict(code, argNames, `配置代码(${args})`) ?? undefined;
}

/** 安全解析 JSON 字符串，失败时返回 undefined */
function parseJSON(raw: string): any {
  if (!raw || !raw.trim()) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function parseDicData(raw: string) {
  if (!raw || !raw.trim()) return undefined;
  return raw
    .split('\n')
    .filter(l => l.trim())
    .map(l => {
      const [label, value] = l.split(',').map(s => s.trim());
      return { label: label || '', value: value ?? label };
    });
}

// 静态字典结构化编辑
/**
 * 20261003-chenweihua：字典文本与行编辑共用一份 dicData 字符串
 * 不额外引入字段，避免 option 里出现配置器私有属性、也省掉导入导出时的双向转换。
 */
const dicRows = computed(() => parseDicData(columns.value[selectedIndex.value]?.dicData || '') || []);

function writeDicRows(rows: { label: string; value: string }[]) {
  const col = columns.value[selectedIndex.value];
  if (col) {
    col.dicData = rows.map(r => `${r.label},${r.value}`).join('\n');
  }
}

function addDicRow() {
  writeDicRows([...dicRows.value, { label: '', value: '' }]);
}

function updateDicRow(idx: number, key: 'label' | 'value', value: string) {
  const rows = [...dicRows.value];
  rows[idx] = { ...rows[idx], [key]: value };
  writeDicRows(rows);
}

function removeDicRow(idx: number) {
  writeDicRows(dicRows.value.filter((_, i) => i !== idx));
}

// eslint-disable-next-line complexity
const generatedOption = computed(() => {
  const g = globalConfig.value;
  const opt: Record<string, any> = {};
  // 基础
  if (g.size !== 'small') opt.size = g.size;
  if (g.title) opt.title = g.title;
  // 表格外观
  if (g.height) opt.height = g.height;
  if (g.maxHeight) opt.maxHeight = g.maxHeight;
  if (g.stripe) opt.stripe = true;
  if (g.border) opt.border = true;
  if (!g.fit) opt.fit = false;
  if (!g.showHeader) opt.showHeader = false;
  if (g.header) opt.header = true;
  if (g.highlightCurrentRow) opt.highlightCurrentRow = true;
  if (g.rowKey !== 'id') opt.rowKey = g.rowKey;
  if (g.emptyText !== '暂无数据') opt.emptyText = g.emptyText;
  if (g.calcHeight) opt.calcHeight = g.calcHeight;
  if (g.showOverflowTooltip) opt.showOverflowTooltip = true;
  if (g.virtualize) opt.virtualize = true;
  // 序号列
  if (g.index) opt.index = true;
  if (g.indexWidth !== 50) opt.indexWidth = g.indexWidth;
  if (g.indexFixed !== 'left') opt.indexFixed = g.indexFixed;
  if (g.indexLabel !== '#') opt.indexLabel = g.indexLabel;
  // 选择框
  if (g.selection) opt.selection = true;
  if (g.selectionWidth !== 50) opt.selectionWidth = g.selectionWidth;
  if (g.selectionFixed !== 'left') opt.selectionFixed = g.selectionFixed;
  if (g.reserveSelection) opt.reserveSelection = true;
  // 展开行
  if (g.expand) opt.expand = true;
  if (g.expandWidth !== 60) opt.expandWidth = g.expandWidth;
  if (g.expandFixed !== 'left') opt.expandFixed = g.expandFixed;
  if (g.defaultExpandAll) opt.defaultExpandAll = true;
  // 操作栏
  if (!g.menu) opt.menu = false;
  if (g.menuWidth !== 220) opt.menuWidth = g.menuWidth;
  if (g.menuTitle !== '操作') opt.menuTitle = g.menuTitle;
  if (g.menuFixed !== 'right') opt.menuFixed = g.menuFixed;
  if (g.menuType !== 'text') opt.menuType = g.menuType;
  if (g.menuAlign !== 'center') opt.menuAlign = g.menuAlign;
  if (g.menuHeaderAlign !== 'center') opt.menuHeaderAlign = g.menuHeaderAlign;
  // 功能按钮
  if (!g.addBtn) opt.addBtn = false;
  if (g.addBtnText !== '新增') opt.addBtnText = g.addBtnText;
  if (g.addBtnIcon) opt.addBtnIcon = g.addBtnIcon;
  if (!g.editBtn) opt.editBtn = false;
  if (g.editBtnText !== '编辑') opt.editBtnText = g.editBtnText;
  if (g.editBtnIcon) opt.editBtnIcon = g.editBtnIcon;
  if (!g.delBtn) opt.delBtn = false;
  if (g.delBtnText !== '删除') opt.delBtnText = g.delBtnText;
  if (g.delBtnIcon) opt.delBtnIcon = g.delBtnIcon;
  if (g.viewBtn) opt.viewBtn = true;
  if (g.viewBtnText !== '查看') opt.viewBtnText = g.viewBtnText;
  if (g.viewBtnIcon) opt.viewBtnIcon = g.viewBtnIcon;
  if (!g.updateBtn) opt.updateBtn = false;
  if (!g.saveBtn) opt.saveBtn = false;
  if (!g.cancelBtn) opt.cancelBtn = false;
  if (!g.searchBtn) opt.searchBtn = false;
  if (g.searchBtnText !== '搜索') opt.searchBtnText = g.searchBtnText;
  if (!g.refreshBtn) opt.refreshBtn = false;
  if (!g.columnBtn) opt.columnBtn = false;
  if (!g.filterBtn) opt.filterBtn = false;
  if (g.gridBtn) opt.gridBtn = true;
  if (g.dateBtn) opt.dateBtn = true;
  if (g.addRowBtn) opt.addRowBtn = true;
  if (g.showColumnBtn) opt.showColumnBtn = true;
  // 排序与合计
  if (g.showSummary) opt.showSummary = true;
  if (g.sortable) opt.sortable = true;
  if (g.columnSort) opt.columnSort = true;
  if (g.columnState) opt.columnState = true;
  if (g.columnStateKey) opt.columnStateKey = g.columnStateKey;
  // 树形
  if (g.lazy) opt.lazy = true;
  if (g.rowParentKey) opt.rowParentKey = g.rowParentKey;
  // 卡片
  if (g.grid) opt.grid = true;
  if (g.gridSpan !== 8) opt.gridSpan = g.gridSpan;
  if (g.gridHeight) opt.gridHeight = g.gridHeight;
  if (g.gridBackground) opt.gridBackground = g.gridBackground;
  // 弹窗表单
  if (g.dialogType !== 'dialog') opt.dialogType = g.dialogType;
  if (g.dialogWidth !== '60%') opt.dialogWidth = g.dialogWidth;
  if (g.dialogTop !== '12vh') opt.dialogTop = g.dialogTop;
  if (g.formWidth) opt.formWidth = g.formWidth;
  if (g.labelWidth !== 80) opt.labelWidth = g.labelWidth;
  if (g.labelPosition !== 'right') opt.labelPosition = g.labelPosition;
  if (g.gutter !== 20) opt.gutter = g.gutter;
  if (g.submitText !== '确定') opt.submitText = g.submitText;
  if (!g.emptyBtn) opt.emptyBtn = false;
  if (g.emptyBtnText !== '清空') opt.emptyBtnText = g.emptyBtnText;
  if (g.menuPosition !== 'center') opt.menuPosition = g.menuPosition;
  if (g.dialogDrag) opt.dialogDrag = true;
  if (g.dialogClickModal) opt.dialogClickModal = true;
  if (g.dialogFullscreen) opt.dialogFullscreen = true;
  // 搜索
  if (g.searchSpan !== 6) opt.searchSpan = g.searchSpan;
  if (g.searchGutter !== 20) opt.searchGutter = g.searchGutter;
  if (g.searchIcon) opt.searchIcon = true;
  if (g.searchLabelWidth !== 80) opt.searchLabelWidth = g.searchLabelWidth;

  // 全局对齐
  if (g.align) opt.align = g.align;
  if (g.headerAlign) opt.headerAlign = g.headerAlign;
  // 默认排序
  if (g.defaultSortProp) opt.defaultSort = { prop: g.defaultSortProp, order: g.defaultSortOrder || 'ascending' };
  // 树形配置
  if (g.treePropsChildren !== 'children' || g.treePropsHasChildren !== 'hasChildren') {
    opt.treeProps = { children: g.treePropsChildren, hasChildren: g.treePropsHasChildren };
  }
  // 样式类名（代码转函数）
  const rowClassName = makeFn('row,rowIndex', g.rowClassNameCode);
  if (rowClassName) opt.rowClassName = rowClassName;
  const cellClassName = makeFn('row,column,rowIndex,columnIndex', g.cellClassNameCode);
  if (cellClassName) opt.cellClassName = cellClassName;
  if (g.headerRowClassName) opt.headerRowClassName = g.headerRowClassName;
  // 回调方法（代码转函数）
  const beforeOpen = makeFn('done,type', g.beforeOpenCode);
  if (beforeOpen) opt.beforeOpen = beforeOpen;
  const beforeClose = makeFn('done,type', g.beforeCloseCode);
  if (beforeClose) opt.beforeClose = beforeClose;
  const spanMethod = makeFn('param', g.spanMethodCode);
  if (spanMethod) opt.spanMethod = spanMethod;
  const summaryMethod = makeFn('param', g.summaryMethodCode);
  if (summaryMethod) opt.summaryMethod = summaryMethod;
  // 导出打印
  if (g.printBtn) opt.printBtn = true;
  if (g.excelBtn) opt.excelBtn = true;
  if (g.canvasText) opt.canvasOption = { text: g.canvasText, opacity: g.canvasOpacity };
  // 按钮文案（补充）
  if (g.saveBtnText !== '保存') opt.saveBtnText = g.saveBtnText;
  if (g.updateBtnText !== '修改') opt.updateBtnText = g.updateBtnText;
  if (g.cancelBtnText !== '取消') opt.cancelBtnText = g.cancelBtnText;
  // 全局字典
  const globalDic = parseJSON(g.globalDicData);
  if (globalDic) opt.dicData = globalDic;

  // 列
  // eslint-disable-next-line complexity
  opt.column = columns.value.map(c => {
    const col: Record<string, any> = { label: c.label, prop: c.prop };
    if (c.type !== 'input') col.type = c.type;
    if (c.width) col.width = c.width;
    if (c.minWidth) col.minWidth = c.minWidth;
    if (c.fixed !== false) col.fixed = c.fixed;
    if (c.align !== 'left') col.align = c.align;
    if (c.headerAlign) col.headerAlign = c.headerAlign;
    if (c.resizable !== true) col.resizable = c.resizable;
    if (c.sortable !== false) col.sortable = c.sortable;
    if (c.overHidden) col.overHidden = true;
    if (c.ellipsis) col.ellipsis = true;
    if (c.startPlaceholder) col.startPlaceholder = c.startPlaceholder;
    if (c.endPlaceholder) col.endPlaceholder = c.endPlaceholder;
    // 原生属性绑定（JSON 解析）
    const bind = parseJSON(c.bind);
    if (bind) col.bind = bind;
    // 样式类名
    if (c.className) col.className = c.className;
    if (c.labelClassName) col.labelClassName = c.labelClassName;
    if (c.cellClassName) col.cellClassName = c.cellClassName;
    // 搜索
    if (c.search) col.search = true;
    if (c.searchValue) col.searchValue = c.searchValue;
    if (c.searchPlaceholder) col.searchPlaceholder = c.searchPlaceholder;
    if (c.searchSpan !== 6) col.searchSpan = c.searchSpan;
    if (c.searchRange) col.searchRange = true;
    if (c.searchClearable) col.searchClearable = true;
    if (c.searchMultiple) col.searchMultiple = true;
    if (c.searchLabelWidth !== 80) col.searchLabelWidth = c.searchLabelWidth;
    if (c.searchLabelPosition) col.searchLabelPosition = c.searchLabelPosition;
    if (c.searchTags) col.searchTags = true;
    if (c.searchOrder) col.searchOrder = c.searchOrder;
    if (c.searchType) col.searchType = c.searchType;
    // 表单显隐
    if (!c.display) col.display = false;
    if (!c.addDisplay) col.addDisplay = false;
    if (!c.editDisplay) col.editDisplay = false;
    if (!c.viewDisplay) col.viewDisplay = false;
    if (c.disabled) col.disabled = true;
    if (c.addDisabled) col.addDisabled = true;
    if (c.editDisabled) col.editDisabled = true;
    if (c.viewDisabled) col.viewDisabled = true;
    if (c.hide) col.hide = true;
    // 表单
    if (c.value) col.value = c.value;
    // 校验规则：优先使用自定义规则代码，否则用 required 快捷生成
    const rules = makeFn('form', c.rulesCode);
    if (rules) {
      // 20261114-chenweihua：规则代码由用户书写，求值失败只能让该列不出 rules。
      // 不兜底会让异常冒泡出 computed → 整页渲染中断，连保存都点不了。
      try {
        col.rules = rules();
      } catch (e) {
        console.error(`[avue-config] 列 ${c.prop} 的校验规则代码执行失败，已跳过`, e);
      }
    } else if (c.required) {
      const isSelect = [
        'select',
        'radio',
        'checkbox',
        'cascader',
        'tree',
        'selectTree',
        'date',
        'datetime',
        'daterange',
        'datetimerange',
        'time',
        'timerange',
        'upload',
        'uploadFile',
        'uploadImg'
      ].includes(c.type);
      col.rules = [
        {
          required: true,
          message: `${isSelect ? '请选择' : '请输入'}${c.label}`,
          trigger: isSelect ? 'change' : 'blur'
        }
      ];
    }
    if (c.span !== 12) col.span = c.span;
    if (c.placeholder) col.placeholder = c.placeholder;
    if (c.maxlength) col.maxlength = c.maxlength;
    if (c.minlength) col.minlength = c.minlength;
    if (c.pattern) col.pattern = c.pattern;
    if (c.group) col.group = c.group;
    // 格式化（代码转函数）
    const formatter = makeFn('row,column,cellValue,index', c.formatterCode);
    if (formatter) col.formatter = formatter;
    if (c.html) col.html = true;
    const displayAs = makeFn('row,column,cellValue,index', c.displayAsCode);
    if (displayAs) col.displayAs = displayAs;
    // 字典
    const dd = parseDicData(c.dicData);
    if (dd) col.dicData = dd;
    if (c.dicMethod) col.dicMethod = c.dicMethod;
    if (c.dicUrl) col.dicUrl = c.dicUrl;
    if (c.dicFlag) col.dicFlag = true;
    if (c.filterable) col.filterable = true;
    if (c.multiple) col.multiple = true;
    if (c.allowCreate) col.allowCreate = true;
    if (c.defaultFirstOption) col.defaultFirstOption = true;
    if (c.checkStrictly) col.checkStrictly = true;
    if (c.accordion) col.accordion = true;
    if (c.expandTrigger) col.expandTrigger = c.expandTrigger;
    if (!c.showAllLevels) col.showAllLevels = false;
    if (c.separator !== '/') col.separator = c.separator;
    if (c.clearable) col.clearable = true;
    if (c.collapseTags) col.collapseTags = true;
    if (!c.emitPath) col.emitPath = false;
    // 字典高级（JSON 解析）
    const props = parseJSON(c.dicProps);
    if (props) col.props = props;
    const dicQuery = parseJSON(c.dicQuery);
    if (dicQuery) col.dicQuery = dicQuery;
    const dicHeaders = parseJSON(c.dicHeaders);
    if (dicHeaders) col.dicHeaders = dicHeaders;
    const dicFormatter = makeFn('res', c.dicFormatterCode);
    if (dicFormatter) col.dicFormatter = dicFormatter;
    // 插槽（注意：Avue 官方属性为全小写 searchslot）
    if (c.slot) col.slot = c.slot;
    if (c.formslot) col.formslot = true;
    if (c.searchSlot) col.searchslot = true;
    // 数字
    if (NUMBER_TYPES.includes(c.type)) {
      if (c.min !== 0) col.min = c.min;
      if (c.max !== 999) col.max = c.max;
      if (c.step !== 1) col.step = c.step;
      if (c.precision !== 0) col.precision = c.precision;
      if (!c.controls) col.controls = false;
      if (c.controlsPosition === 'right') col.controlsPosition = 'right';
    }
    // 日期
    if (DATE_TYPES.includes(c.type)) {
      if (c.format) col.format = c.format;
      if (c.valueFormat) col.valueFormat = c.valueFormat;
    }
    // 开关
    if (c.type === 'switch') {
      if (c.activeText) col.activeText = c.activeText;
      if (c.inactiveText) col.inactiveText = c.inactiveText;
      if (c.activeValue !== 1) col.activeValue = c.activeValue;
      if (c.inactiveValue !== 0) col.inactiveValue = c.inactiveValue;
    }
    // 上传
    if (UPLOAD_TYPES.includes(c.type)) {
      if (c.accept) col.accept = c.accept;
      if (c.fileSize !== 10) col.fileSize = c.fileSize;
      if (c.limit !== 3) col.limit = c.limit;
      if (c.fileType) col.fileType = c.fileType;
      if (c.action) col.action = c.action;
      if (c.listType) col.listType = c.listType;
      const headers = parseJSON(c.headers);
      if (headers) col.headers = headers;
      const uploadData = parseJSON(c.uploadData);
      if (uploadData) col.data = uploadData;
      // 上传高级（OSS 配置，JSON 解析）
      const oss = parseJSON(c.oss);
      if (oss) col.oss = oss;
      const qiniu = parseJSON(c.qiniu);
      if (qiniu) col.qiniu = qiniu;
      const ali = parseJSON(c.ali);
      if (ali) col.ali = ali;
    }
    // 文本域
    if (c.type === 'textarea') {
      if (c.minRows !== 2) col.minRows = c.minRows;
      if (c.maxRows !== 4) col.maxRows = c.maxRows;
    }
    // 提示
    if (c.tip) col.tip = c.tip;
    if (c.tipPlacement !== 'top') col.tipPlacement = c.tipPlacement;
    return col;
  });

  return opt;
});

/**
 * 将 option 对象序列化为 JS 代码字符串
 * 递归处理，函数类型直接输出函数体（不包裹引号），避免 JSON.stringify 丢失函数
 * 同时过滤 undefined/null 值，保持输出干净
 */
function serializeOption(obj: Record<string, any>, indent = 0): string {
  const pad = '  '.repeat(indent);
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null);
  if (entries.length === 0) return '{}';
  const lines = entries.map(([key, val]) => {
    const k = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : `"${key}"`;
    // 20261114-chenweihua：函数取 fnSource（编译时的源码旁路），裸 toString 会输出解释器外壳
    if (typeof val === 'function') return `${pad}  ${k}: ${fnSource(val)}`;
    if (Array.isArray(val)) return `${pad}  ${k}: ${JSON.stringify(val)}`;
    if (typeof val === 'object') return `${pad}  ${k}: ${serializeOption(val, indent + 1)}`;
    return `${pad}  ${k}: ${JSON.stringify(val)}`;
  });
  return `{\n${lines.join(',\n')}\n${pad}}`;
}

/**
 * 20261114-chenweihua：预览与生成代码统一 300ms 防抖。
 * generatedOption 改任一属性都会整份重建（所有列对象换 identity），直接绑给 Avue 会命中它对
 * option 的 deep watch → init() 重建全部表格列/搜索表单/弹窗表单；输入框是逐字符 v-model，
 * 不防抖等于每敲一个字重建一次整表，列数越多越卡。生成代码同理（每键全量序列化 + 整段替换 pre）。
 * 保存链路读的是 generatedOption.value，不受此处防抖影响。
 */
const previewOption = shallowRef<Record<string, unknown>>(generatedOption.value);
const generatedCode = ref(serializeOption(generatedOption.value));
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

watch(generatedOption, next => {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    previewOption.value = next;
    generatedCode.value = serializeOption(next);
  }, 300);
});

onBeforeUnmount(() => {
  if (refreshTimer) clearTimeout(refreshTimer);
  // 20261114-chenweihua：这两个缓存在模块作用域，不随实例销毁；离开页面时清掉，避免只增不减
  designerPatchCache.clear();
  lastSyncedValues.clear();
});

// 预览
const previewData = ref([
  { id: 1, name: '张三', account: 'zhangsan', role: 'admin', status: '0', createTime: '2026-01-01 10:00:00' },
  { id: 2, name: '李四', account: 'lisi', role: 'user', status: '1', createTime: '2026-02-15 14:30:00' },
  { id: 3, name: '王五', account: 'wangwu', role: 'user', status: '0', createTime: '2026-03-20 09:15:00' }
]);

const previewPage = ref({ currentPage: 1, pageSize: 10, total: 3 });
const previewSearch = ref<Record<string, any>>({});

function onPreviewLoad(pg: any) {
  previewPage.value.currentPage = pg.currentPage;
  previewPage.value.pageSize = pg.pageSize;
}

function onPreviewSave(row: any, done: () => void) {
  const newId = Math.max(...previewData.value.map(d => d.id), 0) + 1;
  previewData.value.unshift({ ...row, id: newId });
  done();
  previewPage.value.total = previewData.value.length;
}

function onPreviewUpdate(row: any, _i: number, done: () => void) {
  const idx = previewData.value.findIndex(d => d.id === row.id);
  if (idx !== -1) previewData.value[idx] = { ...row };
  done();
}

function onPreviewDel(row: any) {
  const idx = previewData.value.findIndex(d => d.id === row.id);
  if (idx !== -1) {
    previewData.value.splice(idx, 1);
    previewPage.value.total = previewData.value.length;
  }
}

function onPreviewSearch(form: any, done: () => void) {
  previewSearch.value = form;
  done();
}

// 导入/复制
const importText = ref('');
const showImport = ref(false);

function doImport() {
  try {
    // 20261003-chenweihua：与后端加载共用可逆解析 + 统一逆向转换，
    // 修复旧实现只转 data/dicData、漏转 bind/props/headers 等对象的缺口
    const opt = parseAvueOption(importText.value);
    // 20261017-chenweihua：导入的 JSON 是最主要的不可信来源——其中的 __fn__ 函数体
    // 将被 new Function 编译执行，先扫描告警（非阻断，合法配置也可能调 fetch）
    const warnText = formatSecurityWarnings(scanAvueOptionJsonSecurity(importText.value), '导入的配置');
    if (warnText) message.warning(warnText);
    if (opt.column && Array.isArray(opt.column)) {
      columns.value = opt.column.map((c: any) => ({
        ...createDefaultColumn(0),
        ...runtimeColumnToEditor(c)
      }));
      const g = globalConfig.value;
      runtimeGlobalsToEditor(opt, g);
      showImport.value = false;
      importText.value = '';
      selectedIndex.value = 0;
      clearColumnSelect();
    } else {
      message.error('导入失败：option 中缺少 column 数组');
    }
  } catch (e) {
    // 20261114-chenweihua：原先 catch 直接忽略，贴错 JSON 时界面毫无反馈，用户以为导入成功
    console.error('[avue-config] 导入 option 失败', e);
    message.error('导入失败：不是合法的 option JSON');
  }
}

const copied = ref(false);
function copyCode() {
  // 20261114-chenweihua：复制取实时序列化结果——代码面板有 300ms 防抖，取面板值会复制到旧内容
  navigator.clipboard
    .writeText(serializeOption(generatedOption.value))
    .then(() => {
      copied.value = true;
      setTimeout(() => {
        copied.value = false;
      }, 2000);
    })
    .catch(() => {
      // 20261114-chenweihua：非安全上下文/用户拒绝授权时原先是 unhandled rejection，按钮无反馈
      message.error('复制失败：浏览器未授权剪贴板');
    });
}

// 后端保存/加载

// 注：configId 已上提到「共享状态」区声明（须先于数据绑定区的 loadBinding / saveBinding 引用）
/** 配置名称 */
const saveName = ref('');
/** 配置描述 */
const saveDesc = ref('');
/** 保存中 */
const saving = ref(false);

/**
 * 20261114-chenweihua：落库前的列标识校验。prop 是表格取值与表单字段名的唯一来源：
 * 空 → 取不到值；重复 → 两列绑同一字段直接串列；含空白/引号 → 序列化与取值都会脏；
 * `$` 开头是 Avue 内部字段（$index 等），覆盖后表格渲染错乱。
 * 允许 a.b 形态的嵌套路径，避免打断既有用法。
 */
function validateColumns(): string | null {
  if (!columns.value.length) return '至少需要一列，无法保存';
  const seen = new Set<string>();
  for (const [i, col] of columns.value.entries()) {
    const prop = String(col?.prop ?? '').trim();
    const at = `第 ${i + 1} 列`;
    if (!prop) return `${at}缺少字段名 (prop)`;
    if (prop.startsWith('$')) return `${at}字段名「${prop}」不能以 $ 开头（Avue 内部字段）`;
    if (/[\s'"]/.test(prop)) return `${at}字段名「${prop}」含空白或引号`;
    if (seen.has(prop)) return `${at}字段名「${prop}」重复`;
    seen.add(prop);
  }
  return null;
}

/** 保存配置到后端 */
async function saveConfig() {
  if (!saveName.value.trim()) {
    message.error('请输入配置名称');
    return;
  }
  const columnError = validateColumns();
  if (columnError) {
    message.error(columnError);
    return;
  }
  saving.value = true;
  try {
    // 20261003-chenweihua：用可逆序列化替代 JSON.stringify——
    // 后者会静默丢弃 formatter/rowClassName/spanMethod 等函数，导致运行时实例与配置时不一致
    const optionJson = stringifyAvueOption(generatedOption.value);
    // 20261017-chenweihua：持久化前的最后检查点——扫描告警不阻止保存
    // （合法配置也可能调 fetch，拦死会逼人绕过；告警的价值是让危险可见）
    const saveWarn = formatSecurityWarnings(scanAvueOptionJsonSecurity(optionJson), '待保存的配置');
    if (saveWarn) message.warning(saveWarn);
    if (configId.value) {
      // 修改
      const { data, error } = await fetchUpdateAvueConfig({
        id: configId.value,
        // 20261114-chenweihua：带上读取时的版本号，后端据此判并发冲突（409）
        version: loadedVersion.value ?? undefined,
        configName: saveName.value,
        configDesc: saveDesc.value,
        optionJson
      });
      if (error) {
        message.error(error.message || '保存失败');
        return;
      }
      // 后端回传新版本号，本地跟上；否则下一次保存会拿旧版本号自撞冲突
      if (typeof data === 'number') loadedVersion.value = data;
      message.success('保存成功');
    } else {
      // 新增
      const { data, error } = await fetchCreateAvueConfig({
        configName: saveName.value,
        configDesc: saveDesc.value,
        optionJson
      });
      if (error) {
        message.error(error.message || '保存失败');
        return;
      }
      // data 为字符串 ID（后端已转 String 避免精度丢失）
      if (data) {
        configId.value = data;
        // 新记录由后端写入初始版本 0
        loadedVersion.value = 0;
        // 保存成功后更新 URL，使刷新页面时不丢失编辑状态
        router.replace(`/avue-config/editor/${data}`);
      }
      message.success('保存成功');
    }
  } finally {
    saving.value = false;
  }
}

/** 从后端加载配置 */
async function loadConfigFromBackend(id: string | number) {
  // 强制转字符串：防止 Vue Router 在某些场景下将数值型 path param 转为 Number 导致精度丢失
  const idStr = String(id).trim();
  if (!idStr || idStr === 'undefined' || idStr === 'null') {
    message.error('无效的配置ID');
    return;
  }
  const { data, error } = await fetchAvueConfigDetail(idStr);
  if (error || !data) {
    message.error(error?.message || '加载配置失败');
    return;
  }
  // data.id 已由后端 @JsonSerialize(ToStringSerializer) 保障为字符串
  // 再次 String() 兜底，防止中间层序列化反转时意外转为 Number
  configId.value = String(data.id);
  // 记录读取时的版本号，保存时回传给后端做乐观锁比较
  loadedVersion.value = typeof data.version === 'number' ? data.version : null;
  saveName.value = data.configName || '';
  saveDesc.value = data.configDesc || '';
  // 解析 option JSON 并回填到配置器
  try {
    // 20261003-chenweihua：走可逆解析，把 {__fn__} 标记还原为函数后再回填
    const opt = parseAvueOption(data.optionJson);
    // 20261017-chenweihua：后端配置同样可能被越权写入——加载时扫描告警，
    // 让管理员看到自己打开的配置里含哪些敏感代码（审计报告问题 9 / L-10）
    const loadWarn = formatSecurityWarnings(scanAvueOptionJsonSecurity(data.optionJson), '加载的配置');
    if (loadWarn) message.warning(loadWarn);
    applyOptionToConfig(opt);
  } catch {
    message.error('配置 JSON 解析失败');
  }
  // 20261104-chenweihua：配置回填完成后立即按已存绑定铺列——顶部模式下拉要一进页面就是准的
  await ensureBindingLoaded();
}

/**
 * 将后端 option JSON 回填到配置器的 globalConfig 和 columns
 * 20261003-chenweihua：改用统一逆向转换——
 * 旧实现仅按同名键覆盖、且把已解析的数组/对象原样塞回字符串字段（dicData 数组、
 * data/bind/props 等对象），导致重开配置时编辑区显示 [object Object] 或崩溃；
 * 现与 doImport 共用 runtimeColumnToEditor / runtimeGlobalsToEditor，行为一致。
 */
function applyOptionToConfig(opt: Record<string, any>) {
  // 回填全局配置（复合键拆分、函数还原 Code、全局字典数组转 JSON）
  const g = globalConfig.value;
  runtimeGlobalsToEditor(opt, g);
  // 回填列配置（运行时结构与编辑器字符串结构互转）
  // 20261003-chenweihua：idx 传 0，与 doImport 保持一致，避免出现 '列undefined' 默认值
  if (Array.isArray(opt.column)) {
    columns.value = opt.column.map((c: any) => ({
      ...createDefaultColumn(0),
      ...runtimeColumnToEditor(c)
    }));
    // 20261114-chenweihua：列集整体换掉了，选中项与批量勾选必须复位，否则指向已不存在的列
    selectedIndex.value = 0;
    clearColumnSelect();
  }
}

// 标签页
// 20261104-chenweihua：页签条与内容块统一交给模板里的 ElTabs/ElTabPane 渲染，
// 标签名即 pane 的 name，顺序以模板为准，故删除原先供 v-for 用的 GLOBAL_TABS / COLUMN_TABS 数组。
// globalTab / columnTab 存的就是 pane 的 name（中文标签文本），取值不变、切换逻辑不变。
const columnTab = ref('基础');
</script>

<template>
  <div v-if="ready" class="avue-config-root avue-crud-container">
    <div class="cfg-header">
      <!-- 左侧：配置名 + 列来源模式（始终靠左） -->
      <div class="cfg-header-left">
        <span v-if="saveName" class="cfg-meta">
          <strong>{{ saveName }}</strong>
          <span v-if="saveDesc" class="cfg-meta-desc">{{ saveDesc }}</span>
        </span>
        <!--
          20261104-chenweihua：列来源的唯一入口——自定义（手工加列）/ 自定表单 / 流程表单，
          选定表单或流程步骤即自动把字段铺进「列配置」并按设计器属性填好「列详情」
        -->
        <div class="cfg-bind">
          <ElSelect v-model="binding.bindType" class="cfg-input" @change="onBindTypeChange">
            <ElOption v-for="o in BIND_TYPES" :key="o.value" :value="o.value" :label="o.label" />
          </ElSelect>
          <!--
            20261104-chenweihua：占位提示改用 ElSelect 的 placeholder，并删掉 value="" 那条选项。
            原生 select 只能拿第一个 option 当占位符，EP 有独立属性；留着它「请选择表单」会变成
            可点选的一项，选中即把已选表单清空，且下拉里永远多一条无意义条目。
          -->
          <ElSelect
            v-if="binding.bindType === 'form'"
            v-model="binding.formId"
            class="cfg-input"
            placeholder="请选择表单"
            @change="onFormChange"
          >
            <ElOption v-for="o in formOptions" :key="o.value" :value="o.value" :label="o.label" />
          </ElSelect>
          <template v-if="binding.bindType === 'flow_step'">
            <ElSelect v-model="binding.flowId" class="cfg-input" placeholder="请选择流程" @change="onFlowChange">
              <ElOption v-for="o in flowOptions" :key="o.value" :value="o.value" :label="o.label" />
            </ElSelect>
            <ElSelect
              v-model="binding.stepKey"
              class="cfg-input"
              placeholder="请选择步骤"
              :disabled="!stepOptions.length"
              @change="onStepChange"
            >
              <ElOption v-for="o in stepOptions" :key="o.value" :value="o.value" :label="o.label" />
            </ElSelect>
            <!-- 一个步骤可能挂多张表单，单张时置灰只作展示 -->
            <ElSelect
              v-if="stepFormOptions.length"
              v-model="binding.formId"
              class="cfg-input"
              :disabled="stepFormOptions.length < 2"
              @change="onFormChange"
            >
              <ElOption v-for="o in stepFormOptions" :key="o.value" :value="o.value" :label="o.label" />
            </ElSelect>
          </template>
        </div>
      </div>
      <!-- 右侧：输入框 + 操作按钮（始终靠右，输入框与按钮之间有统一间距） -->
      <div class="cfg-header-right">
        <div class="cfg-header-inputs">
          <ElInput v-model="saveName" placeholder="配置名称 *" class="cfg-input" />
          <ElInput v-model="saveDesc" placeholder="配置描述" class="cfg-input" />
          <ElButton type="primary" size="small" :disabled="saving" @click="saveConfig">
            {{ saving ? '保存中...' : configId ? '保存配置' : '保存到后端' }}
          </ElButton>
        </div>
        <div class="cfg-header-actions">
          <ElButton size="small" @click="showImport = true">导入 JSON</ElButton>
          <ElButton size="small" @click="copyCode">{{ copied ? '已复制!' : '复制 option 代码' }}</ElButton>
        </div>
      </div>
    </div>

    <div class="cfg-body">
      <!-- 左栏 -->
      <div class="cfg-left">
        <div class="panel">
          <!-- 20261104-chenweihua：全局配置页签条与内容块合并为 el-tabs，原 v-if 内容块搬入同名 el-tab-pane -->
          <div class="panel-body">
            <ElTabs v-model="globalTab" class="panel-tabs">
              <!-- 基础 -->
              <ElTabPane label="基础" name="基础" lazy>
                <div class="cfg-row">
                  <label>尺寸</label>
                  <ElSelect v-model="globalConfig.size">
                    <ElOption v-for="o in SIZE_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>表格标题</label>
                  <ElInput v-model="globalConfig.title" />
                </div>
              </ElTabPane>
              <!-- 表格外观 -->
              <ElTabPane label="表格外观" name="表格外观" lazy>
                <div class="cfg-row">
                  <label>表格高度</label>
                  <ElInput v-model="globalConfig.height" placeholder="如 auto 或 400" />
                </div>
                <div class="cfg-row">
                  <label>最大高度</label>
                  <ElInputNumber v-model="globalConfig.maxHeight" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>行数据 Key</label>
                  <ElInput v-model="globalConfig.rowKey" />
                </div>
                <div class="cfg-row">
                  <label>空数据文本</label>
                  <ElInput v-model="globalConfig.emptyText" />
                </div>
                <div class="cfg-row">
                  <label>高度补偿(calcHeight)</label>
                  <ElInputNumber v-model="globalConfig.calcHeight" size="small" controls-position="right" />
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.stripe">斑马纹</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.border">纵向边框</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.fit">列宽自撑开</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.showHeader">显示表头</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.header">隐藏头部操作</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.highlightCurrentRow">高亮当前行</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.showOverflowTooltip">内容过长提示</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.virtualize">虚拟滚动</ElCheckbox>
                </div>
              </ElTabPane>
              <!-- 序号列 -->
              <ElTabPane label="序号列" name="序号列" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.index">显示序号列</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>序号列宽度</label>
                  <ElInputNumber v-model="globalConfig.indexWidth" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>序号列冻结</label>
                  <ElSelect v-model="globalConfig.indexFixed">
                    <ElOption :value="true" label="冻结" />
                    <ElOption :value="false" label="不冻结" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>序号列标题</label>
                  <ElInput v-model="globalConfig.indexLabel" />
                </div>
              </ElTabPane>
              <!-- 选择框 -->
              <ElTabPane label="选择框" name="选择框" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.selection">显示选择框</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>选择框宽度</label>
                  <ElInputNumber v-model="globalConfig.selectionWidth" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>选择框冻结</label>
                  <ElSelect v-model="globalConfig.selectionFixed">
                    <ElOption :value="true" label="冻结" />
                    <ElOption :value="false" label="不冻结" />
                  </ElSelect>
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.reserveSelection">保留选中</ElCheckbox>
                </div>
              </ElTabPane>
              <!-- 展开行 -->
              <ElTabPane label="展开行" name="展开行" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.expand">展开行</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>展开列宽度</label>
                  <ElInputNumber v-model="globalConfig.expandWidth" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>展开列冻结</label>
                  <ElSelect v-model="globalConfig.expandFixed">
                    <ElOption :value="true" label="冻结" />
                    <ElOption :value="false" label="不冻结" />
                  </ElSelect>
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.defaultExpandAll">默认全展开</ElCheckbox>
                </div>
              </ElTabPane>
              <!-- 操作栏 -->
              <ElTabPane label="操作栏" name="操作栏" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.menu">显示操作栏</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>操作栏宽度</label>
                  <ElInputNumber v-model="globalConfig.menuWidth" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>操作栏标题</label>
                  <ElInput v-model="globalConfig.menuTitle" />
                </div>
                <div class="cfg-row">
                  <label>操作列冻结</label>
                  <ElSelect v-model="globalConfig.menuFixed">
                    <ElOption :value="false" label="不冻结" />
                    <ElOption :value="true" label="冻结" />
                    <ElOption value="left" label="左冻结" />
                    <ElOption value="right" label="右冻结" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>按钮样式</label>
                  <ElSelect v-model="globalConfig.menuType">
                    <ElOption v-for="o in MENU_TYPE_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>按钮对齐</label>
                  <ElSelect v-model="globalConfig.menuAlign">
                    <ElOption v-for="o in ALIGN_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>表头对齐</label>
                  <ElSelect v-model="globalConfig.menuHeaderAlign">
                    <ElOption v-for="o in ALIGN_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
              </ElTabPane>
              <!-- 功能按钮 -->
              <ElTabPane label="功能按钮" name="功能按钮" lazy>
                <div class="cfg-row">
                  <label>新增按钮文案</label>
                  <ElInput v-model="globalConfig.addBtnText" />
                </div>
                <div class="cfg-row">
                  <label>编辑按钮文案</label>
                  <ElInput v-model="globalConfig.editBtnText" />
                </div>
                <div class="cfg-row">
                  <label>删除按钮文案</label>
                  <ElInput v-model="globalConfig.delBtnText" />
                </div>
                <div class="cfg-row">
                  <label>查看按钮文案</label>
                  <ElInput v-model="globalConfig.viewBtnText" />
                </div>
                <div class="cfg-row">
                  <label>新增按钮图标</label>
                  <ElInput v-model="globalConfig.addBtnIcon" placeholder="如 el-icon-plus" />
                </div>
                <div class="cfg-row">
                  <label>编辑按钮图标</label>
                  <ElInput v-model="globalConfig.editBtnIcon" placeholder="如 el-icon-edit" />
                </div>
                <div class="cfg-row">
                  <label>删除按钮图标</label>
                  <ElInput v-model="globalConfig.delBtnIcon" placeholder="如 el-icon-delete" />
                </div>
                <div class="cfg-row">
                  <label>查看按钮图标</label>
                  <ElInput v-model="globalConfig.viewBtnIcon" placeholder="如 el-icon-view" />
                </div>
                <div class="cfg-row">
                  <label>搜索按钮文案</label>
                  <ElInput v-model="globalConfig.searchBtnText" />
                </div>
                <div class="cfg-row">
                  <label>清空按钮文案</label>
                  <ElInput v-model="globalConfig.emptyBtnText" />
                </div>
                <div class="cfg-row">
                  <label>弹窗确定文案</label>
                  <ElInput v-model="globalConfig.submitText" />
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.addBtn">新增</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.editBtn">编辑</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.delBtn">删除</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.viewBtn">查看</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.updateBtn">弹窗修改</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.saveBtn">弹窗保存</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.cancelBtn">弹窗取消</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.searchBtn">搜索</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.refreshBtn">刷新</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.columnBtn">列显隐</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.filterBtn">过滤</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.gridBtn">卡片切换</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.dateBtn">日期</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.addRowBtn">行新增</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.showColumnBtn">列状态保存</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.emptyBtn">清空</ElCheckbox>
                </div>
              </ElTabPane>
              <!-- 排序合计 -->
              <ElTabPane label="排序合计" name="排序合计" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.showSummary">表尾合计行</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.sortable">全局列排序</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.columnSort">列拖拽排序</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.columnState">列状态持久化</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>列状态 Key</label>
                  <ElInput v-model="globalConfig.columnStateKey" placeholder="如 avue_column_state" />
                </div>
              </ElTabPane>
              <!-- 树形卡片 -->
              <ElTabPane label="树形卡片" name="树形卡片" lazy>
                <div class="cfg-row">
                  <label>卡片栅格</label>
                  <ElInputNumber v-model="globalConfig.gridSpan" size="small" controls-position="right" />
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.lazy">懒加载子节点</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.grid">卡片模式</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>父级节点 Key</label>
                  <ElInput v-model="globalConfig.rowParentKey" placeholder="如 parentId" />
                </div>
                <div class="cfg-row">
                  <label>卡片高度</label>
                  <ElInputNumber
                    v-model="globalConfig.gridHeight"
                    size="small"
                    controls-position="right"
                    placeholder="0 为自适应"
                  />
                </div>
                <div class="cfg-row">
                  <label>卡片背景</label>
                  <ElInput v-model="globalConfig.gridBackground" placeholder="如 #f5f5f5" />
                </div>
              </ElTabPane>
              <!-- 弹窗表单 -->
              <ElTabPane label="弹窗表单" name="弹窗表单" lazy>
                <div class="cfg-row">
                  <label>弹窗类型</label>
                  <ElSelect v-model="globalConfig.dialogType">
                    <ElOption v-for="o in DIALOG_TYPE_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>弹窗宽度</label>
                  <ElInput v-model="globalConfig.dialogWidth" placeholder="如 50%" />
                </div>
                <div class="cfg-row">
                  <label>弹窗顶部距离</label>
                  <ElInput v-model="globalConfig.dialogTop" />
                </div>
                <div class="cfg-row">
                  <label>表单宽度</label>
                  <ElInput v-model="globalConfig.formWidth" placeholder="如 600px" />
                </div>
                <div class="cfg-row">
                  <label>标签宽度</label>
                  <ElInputNumber v-model="globalConfig.labelWidth" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>标签位置</label>
                  <ElSelect v-model="globalConfig.labelPosition">
                    <ElOption v-for="o in LABEL_POSITION_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>表单项间距</label>
                  <ElInputNumber v-model="globalConfig.gutter" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>按钮位置</label>
                  <ElSelect v-model="globalConfig.menuPosition">
                    <ElOption value="left" label="左对齐" />
                    <ElOption value="center" label="居中" />
                    <ElOption value="right" label="右对齐" />
                  </ElSelect>
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.dialogDrag">弹窗可拖拽</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.dialogClickModal">点击遮罩关闭</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.dialogFullscreen">弹窗全屏</ElCheckbox>
                </div>
              </ElTabPane>
              <!-- 搜索配置 -->
              <ElTabPane label="搜索配置" name="搜索配置" lazy>
                <div class="cfg-row">
                  <label>搜索项栅列</label>
                  <ElInputNumber v-model="globalConfig.searchSpan" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>搜索项间距</label>
                  <ElInputNumber v-model="globalConfig.searchGutter" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>搜索标签宽度</label>
                  <ElInputNumber v-model="globalConfig.searchLabelWidth" size="small" controls-position="right" />
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.searchIcon">搜索图标</ElCheckbox>
                </div>
              </ElTabPane>

              <!-- 全局对齐：统一设置列内容和表头对齐方式 -->
              <ElTabPane label="全局对齐" name="全局对齐" lazy>
                <div class="cfg-row">
                  <label>全局列对齐 (align)</label>
                  <ElSelect v-model="globalConfig.align">
                    <ElOption value="" label="默认" />
                    <ElOption v-for="o in ALIGN_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>全局表头对齐 (headerAlign)</label>
                  <ElSelect v-model="globalConfig.headerAlign">
                    <ElOption value="" label="默认" />
                    <ElOption v-for="o in ALIGN_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
              </ElTabPane>

              <!-- 默认排序：表格加载时的默认排序列与方向 -->
              <ElTabPane label="默认排序" name="默认排序" lazy>
                <div class="cfg-row">
                  <label>排序列名 (defaultSort.prop)</label>
                  <ElInput v-model="globalConfig.defaultSortProp" placeholder="如 createTime" />
                </div>
                <div class="cfg-row">
                  <label>排序方向 (defaultSort.order)</label>
                  <ElSelect v-model="globalConfig.defaultSortOrder">
                    <ElOption value="ascending" label="升序" />
                    <ElOption value="descending" label="降序" />
                  </ElSelect>
                </div>
              </ElTabPane>

              <!-- 样式类名：通过代码自定义行/单元格样式 -->
              <ElTabPane label="样式类名" name="样式类名" lazy>
                <div class="cfg-row">
                  <label>行类名函数 (rowClassName)</label>
                  <ElInput
                    v-model="globalConfig.rowClassNameCode"
                    type="textarea"
                    :rows="3"
                    placeholder="return rowIndex % 2 === 0 ? 'row-even' : 'row-odd';"
                  />
                </div>
                <div class="cfg-row">
                  <label>单元格类名函数 (cellClassName)</label>
                  <ElInput
                    v-model="globalConfig.cellClassNameCode"
                    type="textarea"
                    :rows="3"
                    placeholder="return column.property === 'status' ? 'cell-status' : '';"
                  />
                </div>
                <div class="cfg-row">
                  <label>表头行类名 (headerRowClassName)</label>
                  <ElInput v-model="globalConfig.headerRowClassName" />
                </div>
              </ElTabPane>

              <!-- 回调方法：弹窗打开/关闭前、合并行/列、合计行计算 -->
              <ElTabPane label="回调方法" name="回调方法" lazy>
                <div class="cfg-row">
                  <label>弹窗打开前 (beforeOpen)</label>
                  <ElInput
                    v-model="globalConfig.beforeOpenCode"
                    type="textarea"
                    :rows="3"
                    placeholder="done(); // 调用 done() 继续打开弹窗"
                  />
                </div>
                <div class="cfg-row">
                  <label>弹窗关闭前 (beforeClose)</label>
                  <ElInput
                    v-model="globalConfig.beforeCloseCode"
                    type="textarea"
                    :rows="3"
                    placeholder="done(); // 调用 done() 继续关闭弹窗"
                  />
                </div>
                <div class="cfg-row">
                  <label>合并行/列方法 (spanMethod)</label>
                  <ElInput
                    v-model="globalConfig.spanMethodCode"
                    type="textarea"
                    :rows="3"
                    placeholder="const { rowIndex, columnIndex } = param;"
                  />
                </div>
                <div class="cfg-row">
                  <label>合计行计算 (summaryMethod)</label>
                  <ElInput
                    v-model="globalConfig.summaryMethodCode"
                    type="textarea"
                    :rows="3"
                    placeholder="const { columns, data } = param;"
                  />
                </div>
              </ElTabPane>

              <!-- 导出打印：打印按钮、Excel 导出、水印配置 -->
              <ElTabPane label="导出打印" name="导出打印" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="globalConfig.printBtn">打印按钮</ElCheckbox>
                  <ElCheckbox v-model="globalConfig.excelBtn">Excel 导出按钮</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>水印文字 (canvasOption.text)</label>
                  <ElInput v-model="globalConfig.canvasText" />
                </div>
                <div class="cfg-row">
                  <label>水印透明度 (0-1)</label>
                  <ElInputNumber
                    v-model="globalConfig.canvasOpacity"
                    size="small"
                    controls-position="right"
                    :step="0.1"
                    :min="0"
                    :max="1"
                  />
                </div>
              </ElTabPane>

              <!-- 按钮文案：弹窗保存/修改/取消按钮的自定义文字 -->
              <ElTabPane label="按钮文案" name="按钮文案" lazy>
                <div class="cfg-row">
                  <label>保存按钮文案 (saveBtnText)</label>
                  <ElInput v-model="globalConfig.saveBtnText" />
                </div>
                <div class="cfg-row">
                  <label>修改按钮文案 (updateBtnText)</label>
                  <ElInput v-model="globalConfig.updateBtnText" />
                </div>
                <div class="cfg-row">
                  <label>取消按钮文案 (cancelBtnText)</label>
                  <ElInput v-model="globalConfig.cancelBtnText" />
                </div>
              </ElTabPane>

              <!-- 全局字典：配置全局通用字典数据 -->
              <ElTabPane label="全局字典" name="全局字典" lazy>
                <div class="cfg-row">
                  <label>全局字典数据 (JSON 格式)</label>
                  <ElInput
                    v-model="globalConfig.globalDicData"
                    type="textarea"
                    :rows="8"
                    placeholder='{"sex": [{"label":"男","value":0},{"label":"女","value":1}]}'
                  />
                </div>
              </ElTabPane>

              <!-- 数据绑定：表格 ↔ 表单 / 流程步骤表单 -->
              <ElTabPane label="数据绑定" name="数据绑定" lazy>
                <div class="cfg-row">
                  <!-- 20261104-chenweihua：来源绑定（模式 / 表单 / 流程 / 步骤）已统一到页面顶部下拉，此处不再重复 -->
                  <span class="cfg-meta">列来源：{{ bindTypeLabel(binding.bindType) }}</span>
                </div>

                <div class="cfg-row">
                  <label>新建行为</label>
                  <!--
                    20261104-chenweihua：流程表单锁定为「发起流程」。
                    以前新建行为与列来源是两条互不关联的轴，能存出「列取自步骤表单、点新增却直接写业务表」
                    这种不自洽配置；后端 validate 已把这条规则做成不变量，这里同步锁定避免界面上
                    选出一个必然被服务端改写的值。
                  -->
                  <ElSelect v-model="binding.addBehavior" :disabled="binding.bindType === 'flow_step'">
                    <ElOption v-for="o in ADD_BEHAVIORS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                  <span v-if="binding.bindType === 'flow_step'" class="cfg-meta">流程表单固定发起流程</span>
                </div>

                <template v-if="binding.addBehavior === 'process'">
                  <!-- procKey 在流程表单下由顶部流程自动带入，只有自定表单才需要单独指定发起哪个流程 -->
                  <div v-if="binding.bindType !== 'flow_step'" class="cfg-row">
                    <label>选择流程 (procKey)</label>
                    <ElSelect v-model="binding.procKey">
                      <ElOption v-for="o in processOptions" :key="o.value" :value="o.value" :label="o.label" />
                    </ElSelect>
                  </div>
                  <div class="cfg-row">
                    <label>实例列（流程状态 / 处理人等）</label>
                    <ElCheckboxGroup v-model="binding.instanceColumns" class="cfg-checks">
                      <ElCheckbox v-for="c in instanceColumnOptions" :key="c.prop" :value="c.prop">
                        {{ c.label }} ({{ c.prop }})
                      </ElCheckbox>
                    </ElCheckboxGroup>
                  </div>
                </template>

                <div class="cfg-row">
                  <label>行权限范围</label>
                  <ElSelect v-model="binding.rowScope">
                    <ElOption v-for="o in ROW_SCOPES" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>

                <hr class="cfg-divider" />
                <div class="cfg-row">
                  <ElButton type="primary" size="small" :disabled="bindingSaving" @click="saveBinding">
                    {{ bindingSaving ? '保存中...' : '保存绑定' }}
                  </ElButton>
                </div>
                <p class="cfg-tip">
                  绑定决定数据来源与新建行为；来源字段通过「导入字段」加入列配置后，需点右上角「保存配置」落盘。
                </p>
              </ElTabPane>

              <!-- 字段迁移（G1）：已发布表单改名/删字段/改类型的三步修复 -->
              <ElTabPane label="字段迁移" name="字段迁移" lazy>
                <div class="cfg-row">
                  <label>迁移目标表单</label>
                  <ElInput :model-value="migrationTargetKey || '未绑定常规表单'" readonly />
                </div>
                <div class="cfg-row">
                  <ElButton type="primary" size="small" :disabled="migrationBusy" @click="runMigrationPlan">
                    {{ migrationBusy ? '处理中...' : '检测漂移并生成计划' }}
                  </ElButton>
                </div>

                <template v-if="migrationPlans.length > 0">
                  <hr class="cfg-divider" />
                  <div class="cfg-row">
                    <label>待执行计划（{{ migrationPlans.length }} 项）</label>
                  </div>
                  <div v-for="p in migrationPlans" :key="p.id" class="column-item">
                    <span class="col-label">
                      {{ migrationKindLabel(p.changeKind) }}： {{ p.oldField }}
                      <template v-if="p.newField">→ {{ p.newField }}</template>
                      <template v-if="p.changeKind === 'type'">（{{ p.oldType }} → {{ p.newType }}）</template>
                    </span>
                    <span class="col-actions">
                      <ElButton
                        type="primary"
                        size="small"
                        :disabled="migrationBusy"
                        @click.stop="runMigrationExecute(p)"
                      >
                        执行
                      </ElButton>
                    </span>
                  </div>
                </template>

                <hr class="cfg-divider" />
                <div class="cfg-row"><label>迁移历史</label></div>
                <div v-if="migrationHistory.length === 0" class="cfg-row">
                  <span class="cfg-tip">暂无迁移记录</span>
                </div>
                <div v-for="h in migrationHistory" :key="h.id" class="column-item">
                  <span class="col-label">
                    {{ migrationKindLabel(h.changeKind) }}： {{ h.oldField }}
                    <template v-if="h.newField">→ {{ h.newField }}</template>
                    ｜{{ migrationStatusLabel(h.status) }}
                  </span>
                  <span class="col-actions">
                    <ElButton
                      v-if="h.status === 'done'"
                      type="danger"
                      plain
                      size="small"
                      :disabled="migrationBusy"
                      @click.stop="runMigrationRollback(h)"
                    >
                      回滚
                    </ElButton>
                  </span>
                </div>
                <p class="cfg-tip">
                  改名/删字段的旧列只归档不删除（列名 _arc_
                  前缀），数据保留可回滚；执行与回滚均为单事务原子，失败自动整体回退。
                </p>
              </ElTabPane>
            </ElTabs>
          </div>
        </div>

        <div class="panel">
          <div class="panel-title">
            <span>列配置</span>
            <ElButton type="primary" size="small" @click="addColumn">+ 添加列</ElButton>
          </div>
          <div v-if="selectedProps.size > 0" class="batch-bar">
            <span class="batch-count">已选 {{ selectedProps.size }} 列</span>
            <ElButton size="small" @click="batchSetSearch(true)">批量开搜索</ElButton>
            <ElButton size="small" @click="batchSetSearch(false)">批量关搜索</ElButton>
            <ElInput
              class="batch-w"
              type="number"
              placeholder="宽"
              :model-value="String(batchWidth)"
              @update:model-value="batchWidth = Number($event)"
            />
            <ElButton size="small" @click="batchSetWidth(batchWidth)">设宽</ElButton>
            <ElButton type="danger" plain size="small" @click="batchRemoveColumns">批量删除</ElButton>
            <ElButton size="small" @click="clearColumnSelect">取消</ElButton>
          </div>
          <div class="column-list">
            <div
              v-for="(col, idx) in columns"
              :key="idx"
              class="column-item"
              :class="{ active: selectedIndex === idx, 'col-selected': selectedProps.has(col.prop) }"
              @click="selectedIndex = idx"
            >
              <!--
                20261104-chenweihua：勾选改由 change 触发——el-checkbox 根节点是 label，
                点标签空白处浏览器会再向内部 input 派发一次 click，若用 @click 会翻两次等于没选中；
                click 只保留 .stop，避免冒泡到 .column-item 把「选中该列」一起触发。
              -->
              <ElCheckbox
                class="col-check"
                :model-value="selectedProps.has(col.prop)"
                @click.stop
                @change="toggleColumnSelect(col.prop)"
              />
              <span class="col-idx">{{ idx + 1 }}</span>
              <span class="col-label">{{ col.label }}</span>
              <span class="col-type">{{ columnTypeLabel(col.type) }}</span>
              <span class="col-actions">
                <ElButton size="small" :disabled="idx === 0" @click.stop="moveColumn(idx, -1)">↑</ElButton>
                <ElButton size="small" :disabled="idx === columns.length - 1" @click.stop="moveColumn(idx, 1)">
                  ↓
                </ElButton>
                <ElButton type="danger" plain size="small" @click.stop="removeColumn(idx)">×</ElButton>
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- 中栏：列详情 -->
      <div class="cfg-center">
        <div class="panel">
          <div class="panel-title">列详情 - {{ columns[selectedIndex]?.label || '无' }}</div>
          <div v-if="columns[selectedIndex]" class="panel-body">
            <!-- 20261104-chenweihua：列详情页签条与内容块合并为 el-tabs，原 v-if 内容块搬入同名 el-tab-pane -->
            <ElTabs v-model="columnTab" class="panel-tabs">
              <!-- 基础 -->
              <ElTabPane label="基础" name="基础" lazy>
                <div class="cfg-row">
                  <label>列标题 (label)</label>
                  <ElInput v-model="columns[selectedIndex].label" />
                </div>
                <div class="cfg-row">
                  <label>字段名 (prop)</label>
                  <ElInput v-model="columns[selectedIndex].prop" />
                </div>
                <div class="cfg-row">
                  <label>类型 (type)</label>
                  <ElSelect v-model="columns[selectedIndex].type">
                    <ElOption v-for="o in columnTypeOptions" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>列宽 (width)</label>
                  <ElInput v-model="columns[selectedIndex].width" placeholder="如 180" />
                </div>
                <div class="cfg-row">
                  <label>最小宽度 (minWidth)</label>
                  <ElInput v-model="columns[selectedIndex].minWidth" />
                </div>
                <div class="cfg-row">
                  <label>列冻结 (fixed)</label>
                  <ElSelect v-model="columns[selectedIndex].fixed">
                    <ElOption v-for="o in FIXED_OPTIONS" :key="String(o.value)" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>对齐 (align)</label>
                  <ElSelect v-model="columns[selectedIndex].align">
                    <ElOption v-for="o in ALIGN_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>表头对齐</label>
                  <ElSelect v-model="columns[selectedIndex].headerAlign">
                    <ElOption value="" label="默认" />
                    <ElOption v-for="o in ALIGN_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>表单跨度 (span)</label>
                  <ElInputNumber
                    v-model="columns[selectedIndex].span"
                    size="small"
                    controls-position="right"
                    :min="1"
                    :max="24"
                  />
                </div>
                <div class="cfg-row">
                  <label>默认值 (value)</label>
                  <ElInput v-model="columns[selectedIndex].value" />
                </div>
                <div class="cfg-row">
                  <label>占位文本</label>
                  <ElInput v-model="columns[selectedIndex].placeholder" />
                </div>
                <div class="cfg-row">
                  <label>起始占位符</label>
                  <ElInput v-model="columns[selectedIndex].startPlaceholder" placeholder="范围选择时" />
                </div>
                <div class="cfg-row">
                  <label>结束占位符</label>
                  <ElInput v-model="columns[selectedIndex].endPlaceholder" placeholder="范围选择时" />
                </div>
                <div class="cfg-row">
                  <label>最大输入长度</label>
                  <ElInputNumber v-model="columns[selectedIndex].maxlength" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>最小输入长度</label>
                  <ElInputNumber v-model="columns[selectedIndex].minlength" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>正则校验 (pattern)</label>
                  <ElInput v-model="columns[selectedIndex].pattern" placeholder="如 ^1[3-9]\\d{9}$" />
                </div>
                <div class="cfg-row">
                  <label>分组名</label>
                  <ElInput v-model="columns[selectedIndex].group" placeholder="同名列在表单内归为一组" />
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].resizable">可拖动宽度</ElCheckbox>
                  <div class="cfg-row cfg-mt">
                    <label>排序 (sortable)</label>
                    <ElSelect v-model="columns[selectedIndex].sortable">
                      <ElOption
                        v-for="o in SORTABLE_OPTIONS"
                        :key="String(o.value)"
                        :value="o.value"
                        :label="o.label"
                      />
                    </ElSelect>
                  </div>
                  <ElCheckbox v-model="columns[selectedIndex].overHidden">超长提示</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].ellipsis">超长省略号</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].required">必填</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].hide">表格隐藏</ElCheckbox>
                </div>
              </ElTabPane>

              <!-- 搜索 -->
              <ElTabPane label="搜索" name="搜索" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].search">是否为搜索项</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>搜索初始值</label>
                  <ElInput v-model="columns[selectedIndex].searchValue" />
                </div>
                <div class="cfg-row">
                  <label>搜索占位文本</label>
                  <ElInput v-model="columns[selectedIndex].searchPlaceholder" />
                </div>
                <div class="cfg-row">
                  <label>搜索项栅列</label>
                  <ElInputNumber v-model="columns[selectedIndex].searchSpan" size="small" controls-position="right" />
                </div>
                <div class="cfg-row">
                  <label>搜索标签宽度</label>
                  <ElInputNumber
                    v-model="columns[selectedIndex].searchLabelWidth"
                    size="small"
                    controls-position="right"
                  />
                </div>
                <div class="cfg-row">
                  <label>搜索标签位置</label>
                  <ElSelect v-model="columns[selectedIndex].searchLabelPosition">
                    <ElOption value="" label="默认" />
                    <ElOption v-for="o in LABEL_POSITION_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].searchRange">范围搜索</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].searchClearable">可清除</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].searchMultiple">多选</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].searchTags">标签模式</ElCheckbox>
                </div>
                <!-- 搜索排序：控制搜索项在搜索栏中的排列顺序 -->
                <div class="cfg-row">
                  <label>搜索排序 (searchOrder)</label>
                  <ElInputNumber v-model="columns[selectedIndex].searchOrder" size="small" controls-position="right" />
                </div>
                <!-- 搜索类型：覆盖搜索时的组件类型，如 select 改为 input -->
                <div class="cfg-row">
                  <label>搜索类型 (searchType)</label>
                  <ElSelect v-model="columns[selectedIndex].searchType">
                    <ElOption value="" label="默认" />
                    <ElOption v-for="o in SEARCH_TYPE_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
              </ElTabPane>

              <!-- 表单显隐 -->
              <ElTabPane label="表单显隐" name="表单显隐" lazy>
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].display">弹窗显示</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].addDisplay">新增时显示</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].editDisplay">编辑时显示</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].viewDisplay">查看时显示</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].disabled">禁用</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].addDisabled">新增时禁用</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].editDisabled">编辑时禁用</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].viewDisabled">查看时禁用</ElCheckbox>
                </div>
              </ElTabPane>

              <!-- 字典 -->
              <ElTabPane label="字典" name="字典" lazy>
                <div class="cfg-row">
                  <label>字典数据 (每行一个，格式: 标签,值)</label>
                  <ElInput
                    v-model="columns[selectedIndex].dicData"
                    type="textarea"
                    :rows="5"
                    placeholder="管理员,admin&#10;普通用户,user"
                  />
                </div>
                <!-- 20261003-chenweihua：结构化编辑字典项，改的就是上面的 dicData 文本 -->
                <div class="cfg-row">
                  <label>字典项（结构化编辑）</label>
                  <div class="dic-rows">
                    <div v-for="(row, idx) in dicRows" :key="idx" class="dic-row">
                      <ElInput
                        :model-value="row.label"
                        placeholder="标签"
                        @update:model-value="updateDicRow(idx, 'label', $event)"
                      />
                      <ElInput
                        :model-value="row.value"
                        placeholder="值"
                        @update:model-value="updateDicRow(idx, 'value', $event)"
                      />
                      <ElButton type="danger" plain size="small" @click="removeDicRow(idx)">×</ElButton>
                    </div>
                    <ElButton type="primary" size="small" @click="addDicRow">+ 添加字典项</ElButton>
                  </div>
                </div>
                <div class="cfg-row">
                  <label>字典请求方式</label>
                  <ElSelect v-model="columns[selectedIndex].dicMethod">
                    <ElOption value="" label="不请求" />
                    <ElOption value="get" label="GET" />
                    <ElOption value="post" label="POST" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>字典接口 URL</label>
                  <ElInput v-model="columns[selectedIndex].dicUrl" />
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].dicFlag">打开表单时重新请求</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].filterable">可筛选</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].multiple">多选</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].allowCreate">允许创建</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].defaultFirstOption">首选项默认选中</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].checkStrictly">父子不关联</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].accordion">手风琴模式</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].showAllLevels">显示全部级别</ElCheckbox>
                </div>
                <div class="cfg-row">
                  <label>展开触发方式</label>
                  <ElSelect v-model="columns[selectedIndex].expandTrigger">
                    <ElOption value="" label="默认" />
                    <ElOption value="hover" label="悬停" />
                    <ElOption value="click" label="点击" />
                  </ElSelect>
                </div>
                <div class="cfg-row">
                  <label>分隔符</label>
                  <ElInput v-model="columns[selectedIndex].separator" />
                </div>
                <!-- 以下为选择类组件通用属性 -->
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].clearable">可清空</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].collapseTags">折叠标签</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].emitPath">返回完整路径(级联)</ElCheckbox>
                </div>
              </ElTabPane>

              <!-- 数字日期 -->
              <ElTabPane label="数字日期" name="数字日期" lazy>
                <template v-if="isNumberColumnType(columns[selectedIndex].type)">
                  <div class="cfg-row">
                    <label>最小值</label>
                    <ElInputNumber v-model="columns[selectedIndex].min" size="small" controls-position="right" />
                  </div>
                  <div class="cfg-row">
                    <label>最大值</label>
                    <ElInputNumber v-model="columns[selectedIndex].max" size="small" controls-position="right" />
                  </div>
                  <div class="cfg-row">
                    <label>步长</label>
                    <ElInputNumber v-model="columns[selectedIndex].step" size="small" controls-position="right" />
                  </div>
                  <div class="cfg-row">
                    <label>精度</label>
                    <ElInputNumber v-model="columns[selectedIndex].precision" size="small" controls-position="right" />
                  </div>
                  <div class="cfg-checks">
                    <ElCheckbox v-model="columns[selectedIndex].controls">显示控制按钮</ElCheckbox>
                  </div>
                  <!-- 控制按钮位置：right 为只在右侧显示，默认两侧 -->
                  <div class="cfg-row">
                    <label>控制按钮位置</label>
                    <ElSelect v-model="columns[selectedIndex].controlsPosition">
                      <ElOption value="" label="两侧(默认)" />
                      <ElOption
                        v-for="o in CONTROLS_POSITION_OPTIONS"
                        :key="o.value"
                        :value="o.value"
                        :label="o.label"
                      />
                    </ElSelect>
                  </div>
                </template>
                <template v-if="isDateColumnType(columns[selectedIndex].type)">
                  <div class="cfg-row">
                    <label>显示格式 (format)</label>
                    <ElInput v-model="columns[selectedIndex].format" placeholder="如 yyyy-MM-dd" />
                  </div>
                  <div class="cfg-row">
                    <label>值格式 (valueFormat)</label>
                    <ElInput v-model="columns[selectedIndex].valueFormat" placeholder="如 yyyy-MM-dd" />
                  </div>
                </template>
                <template v-if="columns[selectedIndex].type === 'switch'">
                  <div class="cfg-row">
                    <label>开启文字</label>
                    <ElInput v-model="columns[selectedIndex].activeText" />
                  </div>
                  <div class="cfg-row">
                    <label>关闭文字</label>
                    <ElInput v-model="columns[selectedIndex].inactiveText" />
                  </div>
                  <div class="cfg-row">
                    <label>开启值</label>
                    <ElInputNumber
                      v-model="columns[selectedIndex].activeValue"
                      size="small"
                      controls-position="right"
                    />
                  </div>
                  <div class="cfg-row">
                    <label>关闭值</label>
                    <ElInputNumber
                      v-model="columns[selectedIndex].inactiveValue"
                      size="small"
                      controls-position="right"
                    />
                  </div>
                </template>
                <p
                  v-if="
                    !isNumberColumnType(columns[selectedIndex].type) &&
                    !isDateColumnType(columns[selectedIndex].type) &&
                    columns[selectedIndex].type !== 'switch'
                  "
                  class="empty-tip"
                >
                  当前列类型无数字/日期配置项
                </p>
              </ElTabPane>

              <!-- 上传文本 -->
              <ElTabPane label="上传文本" name="上传文本" lazy>
                <template v-if="isUploadColumnType(columns[selectedIndex].type)">
                  <div class="cfg-row">
                    <label>接受的文件类型</label>
                    <ElInput v-model="columns[selectedIndex].accept" placeholder="如 image/png" />
                  </div>
                  <div class="cfg-row">
                    <label>文件大小限制(MB)</label>
                    <ElInputNumber v-model="columns[selectedIndex].fileSize" size="small" controls-position="right" />
                  </div>
                  <div class="cfg-row">
                    <label>上传数量限制</label>
                    <ElInputNumber v-model="columns[selectedIndex].limit" size="small" controls-position="right" />
                  </div>
                  <div class="cfg-row">
                    <label>文件类型限制</label>
                    <ElInput v-model="columns[selectedIndex].fileType" placeholder="如 png,jpg" />
                  </div>
                  <div class="cfg-row">
                    <label>上传地址</label>
                    <ElInput v-model="columns[selectedIndex].action" />
                  </div>
                  <div class="cfg-row">
                    <label>列表展示类型</label>
                    <ElSelect v-model="columns[selectedIndex].listType">
                      <ElOption value="" label="默认" />
                      <ElOption value="picture-card" label="卡片图片" />
                      <ElOption value="picture" label="图片列表" />
                      <ElOption value="text" label="文件列表" />
                    </ElSelect>
                  </div>
                  <div class="cfg-row">
                    <label>上传请求头 (headers, JSON)</label>
                    <ElInput
                      v-model="columns[selectedIndex].headers"
                      type="textarea"
                      :rows="2"
                      placeholder='{"Authorization":"Bearer xxx"}'
                    />
                  </div>
                  <div class="cfg-row">
                    <label>上传附加数据 (data, JSON)</label>
                    <ElInput
                      v-model="columns[selectedIndex].uploadData"
                      type="textarea"
                      :rows="2"
                      placeholder='{"key":"value"}'
                    />
                  </div>
                  <!-- OSS 配置：阿里云/七牛云/自建 OSS，JSON 格式 -->
                  <div class="cfg-row">
                    <label>OSS 配置 (oss, JSON)</label>
                    <ElInput
                      v-model="columns[selectedIndex].oss"
                      type="textarea"
                      :rows="3"
                      placeholder='{"region":"oss-cn-hangzhou","bucket":"xxx"}'
                    />
                  </div>
                  <div class="cfg-row">
                    <label>七牛云配置 (qiniu, JSON)</label>
                    <ElInput
                      v-model="columns[selectedIndex].qiniu"
                      type="textarea"
                      :rows="3"
                      placeholder='{"AK":"xxx","SK":"xxx","bucket":"xxx"}'
                    />
                  </div>
                  <div class="cfg-row">
                    <label>阿里云配置 (ali, JSON)</label>
                    <ElInput
                      v-model="columns[selectedIndex].ali"
                      type="textarea"
                      :rows="3"
                      placeholder='{"region":"oss-cn-hangzhou","bucket":"xxx","endpoint":"xxx"}'
                    />
                  </div>
                </template>
                <template v-if="columns[selectedIndex].type === 'textarea'">
                  <div class="cfg-row">
                    <label>最小行数</label>
                    <ElInputNumber v-model="columns[selectedIndex].minRows" size="small" controls-position="right" />
                  </div>
                  <div class="cfg-row">
                    <label>最大行数</label>
                    <ElInputNumber v-model="columns[selectedIndex].maxRows" size="small" controls-position="right" />
                  </div>
                </template>
                <p
                  v-if="!isUploadColumnType(columns[selectedIndex].type) && columns[selectedIndex].type !== 'textarea'"
                  class="empty-tip"
                >
                  当前列类型无上传/文本域配置项
                </p>
              </ElTabPane>

              <!-- 提示 -->
              <ElTabPane label="提示" name="提示" lazy>
                <div class="cfg-row">
                  <label>提示文字</label>
                  <ElInput v-model="columns[selectedIndex].tip" />
                </div>
                <div class="cfg-row">
                  <label>提示位置</label>
                  <ElSelect v-model="columns[selectedIndex].tipPlacement">
                    <ElOption v-for="o in TIP_PLACEMENT_OPTIONS" :key="o.value" :value="o.value" :label="o.label" />
                  </ElSelect>
                </div>
              </ElTabPane>

              <!-- 格式化：自定义单元格显示内容和条件显示 -->
              <ElTabPane label="格式化" name="格式化" lazy>
                <!-- formatter：格式化单元格值，参数为 row, column, cellValue, index -->
                <div class="cfg-row">
                  <label>格式化函数 (formatter)</label>
                  <ElInput
                    v-model="columns[selectedIndex].formatterCode"
                    type="textarea"
                    :rows="4"
                    placeholder="return cellValue;"
                  />
                </div>
                <!-- displayAs：条件控制单元格是否显示 -->
                <div class="cfg-row">
                  <label>条件显示函数 (displayAs)</label>
                  <ElInput
                    v-model="columns[selectedIndex].displayAsCode"
                    type="textarea"
                    :rows="4"
                    placeholder="return true;"
                  />
                </div>
                <!-- html：是否以 HTML 方式渲染单元格内容 -->
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].html">渲染 HTML</ElCheckbox>
                </div>
              </ElTabPane>

              <!-- 样式类名：列级别的行/单元格/标签样式 -->
              <ElTabPane label="样式类名" name="样式类名" lazy>
                <div class="cfg-row">
                  <label>列类名 (className)</label>
                  <ElInput v-model="columns[selectedIndex].className" />
                </div>
                <div class="cfg-row">
                  <label>标签类名 (labelClassName)</label>
                  <ElInput v-model="columns[selectedIndex].labelClassName" />
                </div>
                <div class="cfg-row">
                  <label>单元格类名 (cellClassName)</label>
                  <ElInput v-model="columns[selectedIndex].cellClassName" />
                </div>
              </ElTabPane>

              <!-- 插槽：自定义列的表格/表单/搜索区域渲染 -->
              <ElTabPane label="插槽" name="插槽" lazy>
                <div class="cfg-row">
                  <label>表格插槽名 (slot)</label>
                  <ElInput v-model="columns[selectedIndex].slot" placeholder="如 statusSlot" />
                </div>
                <div class="cfg-checks">
                  <ElCheckbox v-model="columns[selectedIndex].formslot">表单插槽 (formslot)</ElCheckbox>
                  <ElCheckbox v-model="columns[selectedIndex].searchSlot">搜索插槽 (searchSlot)</ElCheckbox>
                </div>
              </ElTabPane>

              <!-- 高级：原生属性绑定和校验规则代码 -->
              <ElTabPane label="高级" name="高级" lazy>
                <!-- bind：直接绑定到 Element Plus 组件的原生属性，JSON 格式 -->
                <div class="cfg-row">
                  <label>原生属性绑定 (bind, JSON)</label>
                  <ElInput
                    v-model="columns[selectedIndex].bind"
                    type="textarea"
                    :rows="3"
                    placeholder='{"autocomplete":"off"}'
                  />
                </div>
                <!-- rulesCode：自定义校验规则代码，返回 rules 数组 -->
                <div class="cfg-row">
                  <label>校验规则代码 (rules)</label>
                  <ElInput
                    v-model="columns[selectedIndex].rulesCode"
                    type="textarea"
                    :rows="5"
                    placeholder="return [{ required: true, message: '必填', trigger: 'blur' }];"
                  />
                </div>
              </ElTabPane>

              <!-- 字典高级：props 映射、请求参数、请求头、格式化 -->
              <ElTabPane label="字典高级" name="字典高级" lazy>
                <!-- props：字典数据的 label/value 映射，JSON 格式 -->
                <div class="cfg-row">
                  <label>字段映射 (props, JSON)</label>
                  <ElInput
                    v-model="columns[selectedIndex].dicProps"
                    type="textarea"
                    :rows="3"
                    placeholder='{"label":"name","value":"id"}'
                  />
                </div>
                <!-- dicQuery：字典请求的额外参数，JSON 格式 -->
                <div class="cfg-row">
                  <label>请求参数 (dicQuery, JSON)</label>
                  <ElInput
                    v-model="columns[selectedIndex].dicQuery"
                    type="textarea"
                    :rows="3"
                    placeholder='{"type":"user"}'
                  />
                </div>
                <!-- dicHeaders：字典请求的自定义请求头，JSON 格式 -->
                <div class="cfg-row">
                  <label>请求头 (dicHeaders, JSON)</label>
                  <ElInput
                    v-model="columns[selectedIndex].dicHeaders"
                    type="textarea"
                    :rows="3"
                    placeholder='{"Authorization":"Bearer xxx"}'
                  />
                </div>
                <!-- dicFormatter：字典响应数据的自定义处理函数 -->
                <div class="cfg-row">
                  <label>响应格式化 (dicFormatter)</label>
                  <ElInput
                    v-model="columns[selectedIndex].dicFormatterCode"
                    type="textarea"
                    :rows="4"
                    placeholder="return res.data;"
                  />
                </div>
              </ElTabPane>
            </ElTabs>
          </div>
          <div v-else class="panel-body"><p class="empty-tip">请添加或选择一个列</p></div>
        </div>
      </div>

      <!-- 右栏 -->
      <div class="cfg-right">
        <div class="panel panel-preview">
          <div class="panel-title">实时预览</div>
          <div class="panel-body panel-body-preview">
            <component
              :is="AvueCrud"
              :search="previewSearch"
              :data="previewData"
              :option="previewOption"
              :page="previewPage"
              @update:search="previewSearch = $event"
              @update:page="previewPage = $event"
              @on-load="onPreviewLoad"
              @row-save="onPreviewSave"
              @row-update="onPreviewUpdate"
              @row-del="onPreviewDel"
              @search-change="onPreviewSearch"
            />
          </div>
        </div>
        <div class="panel panel-code">
          <div class="panel-title">
            <span>生成代码 (option)</span>
            <ElButton size="small" @click="copyCode">{{ copied ? '已复制!' : '复制' }}</ElButton>
          </div>
          <div class="panel-body code-wrap">
            <pre class="code-block"><code>{{ generatedCode }}</code></pre>
          </div>
        </div>
      </div>
    </div>

    <div v-if="showImport" class="import-overlay" @click.self="showImport = false">
      <div class="import-dialog">
        <h4>导入 option JSON</h4>
        <ElInput v-model="importText" type="textarea" :rows="15" placeholder="粘贴 option JSON" />
        <div class="import-actions">
          <ElButton size="small" @click="showImport = false">取消</ElButton>
          <ElButton type="primary" size="small" @click="doImport">导入</ElButton>
        </div>
      </div>
    </div>
  </div>
  <div v-else class="h-200px flex items-center justify-center">
    <span class="text-gray-400">正在加载 Avue CRUD 配置器...</span>
  </div>
</template>

<style scoped>
.avue-config-root {
  height: 100%;
  display: flex;
  flex-direction: column;
  /* 20261108：页面铺满内容区，去掉四周 12px 留白（框架层 page-host 的留白已由路由豁免） */
  padding: 0;
  gap: 12px;
}
.cfg-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}
/* 左侧区域：配置名信息 + 列来源下拉，始终靠左 */
.cfg-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 1; /* 20261104-chenweihua：流程表单模式最多四个下拉并列，允许收缩以免把右侧按钮挤出屏幕 */
  min-width: 0; /* 允许内容收缩，避免撑开 */
}
/* 20261104-chenweihua：列来源模式下拉组（配置名右侧），窄一点避免挤压右侧操作区 */
.cfg-bind {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.cfg-bind .cfg-input {
  --el-input-width: 130px;
  --el-select-width: 130px;
}
.cfg-header .cfg-meta {
  font-size: 14px;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 配置描述：与配置名之间留一点间距，弱化显示（原为模板内联 style） */
.cfg-header .cfg-meta-desc {
  margin-left: 8px;
  color: #999;
}
/* 右侧区域：输入框 + 操作按钮，始终靠右 */
.cfg-header-right {
  display: flex;
  align-items: center;
  gap: 16px; /* 输入框组与操作按钮之间的间距 */
  margin-left: auto; /* 关键：始终推到右侧，不受左侧内容显隐影响 */
  flex-shrink: 0;
}
.cfg-header-inputs {
  display: flex;
  gap: 12px; /* 输入框之间、输入框与按钮之间的统一间距 */
  align-items: center;
}
/* 操作按钮组样式 */
.cfg-header-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}
/* 20261108：头部「保存到后端 / 导入 JSON / 复制 option 代码」按钮与配置名称、描述输入框同高
 * （ElButton size=small 默认 24px，ElInput 默认 32px，同一行里高度参差；这里统一取组件尺寸变量） */
.cfg-header .el-button--small {
  height: var(--el-component-size);
}
/*
 * 20261104-chenweihua：配置名称/描述输入框只保留宽度，边框、字号、聚焦态均由 Element Plus 提供。
 * 宽度通过 EP 自带的 --el-input-width / --el-select-width 变量下发：组件根节点的
 * width 本身就是 width: var(--el-input-width)，走变量既不用和组件规则比权重，
 * 也不受「组件 CSS 与本页 scoped CSS 谁后注入」的影响。
 */
.cfg-input {
  --el-input-width: 160px;
  --el-select-width: 160px;
}
.cfg-body {
  flex: 1;
  display: flex;
  gap: 12px;
  overflow: hidden;
}
.cfg-left {
  width: 300px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}
.cfg-center {
  width: 340px;
  flex-shrink: 0;
  overflow-y: auto;
}
.cfg-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}
.panel {
  /*
   * 20261120-chenweihua：面板底色/描边改走 Element Plus 语义变量。
   * 本页所有控件都是 el-*，EP 官方暗色变量表（deferredBootstrap 里已引入，选择器 html.dark）
   * 一挂上就把 --el-bg-color-overlay 变成 #1d1e1f、--el-border-color-lighter 变成 #363637；
   * 原来写死 #fff / #ebeef5 会把整块面板留在亮色里，暗色下变成"白卡片里套着黑输入框"。
   * 亮色主题下这两个变量与原来的字面量逐位相等（#ffffff / #ebeef5），零视觉变化。
   */
  background: var(--el-bg-color-overlay);
  border-radius: 8px;
  border: 1px solid var(--el-border-color-lighter);
  display: flex;
  flex-direction: column;
}
.panel-title {
  padding: 10px 14px;
  font-size: 14px;
  font-weight: 600;
  border-bottom: 1px solid var(--el-border-color-lighter);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}
/* 20261104-chenweihua：页签条改用 el-tabs，原 .tab-btn 手写样式已无引用，以下仅做紧凑化覆盖 */
.panel-tabs :deep(.el-tabs__header) {
  margin: 0 0 8px;
}
/*
 * 20261104-chenweihua：页签条改为整行折行。
 * EP 默认 .el-tabs__nav 是 float:left + white-space:nowrap 的单行条，装不下时靠 nav-wrap
 * 的 is-scrollable（左右箭头 + 行内 translateX 平移）横向滚动。本页左栏 20 个、中栏 12 个
 * 页签，面板只有两三百像素宽，排在后面的页签看不见也点不到。
 * 这里让 nav 变成块级 flex 并允许换行：nav 宽度即容器宽度，EP 量出来不再溢出，
 * is-scrollable 与 translateX 自然不会出现，箭头也就无需额外处理。
 */
.panel-tabs :deep(.el-tabs__nav) {
  float: none;
  flex-wrap: wrap;
  white-space: normal;
  gap: 2px;
}
/*
 * 折行后不能用 EP 的下划线指示器：.el-tabs__active-bar 是绝对定位在 nav-wrap 的 bottom:0，
 * 多行时它只会贴在最后一行下面，第一行的选中页签看起来像没选中。
 * 故隐去下划线，改成选中项自身的高亮底块（行位置无关，始终正确）。
 */
.panel-tabs :deep(.el-tabs__active-bar) {
  display: none;
}
.panel-tabs :deep(.el-tabs__nav-wrap::after) {
  height: 1px;
  background-color: var(--el-border-color-lighter);
}
.panel-tabs :deep(.el-tabs__item) {
  height: 26px;
  line-height: 26px;
  padding: 0 8px;
  font-size: 12px;
  border-radius: 3px;
}
.panel-tabs :deep(.el-tabs__item.is-active) {
  background-color: var(--el-color-primary-light-9);
}
.panel-body {
  padding: 12px 14px;
}
.cfg-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 10px;
}
.cfg-mt {
  margin-top: 8px;
}
.cfg-row label {
  font-size: 12px;
  color: var(--el-text-color-regular);
  font-weight: 500;
}
/* 20261104-chenweihua：el-input / el-textarea / el-select 宽度本就是 100%，无需覆盖；
   只有 el-input-number 自带 150px 定宽，必须显式拉满一行 */
.cfg-row .el-input-number {
  width: 100%;
}
.cfg-row :deep(.el-textarea__inner) {
  font-family: var(--font-mono);
}
/* 20261104-chenweihua：字典项结构化编辑行，el-input 默认占满宽度，需显式横向排布，否则标签/值各占一整行 */
.dic-row {
  display: flex;
  gap: 6px;
  align-items: center;
}
.dic-row .el-input {
  flex: 1;
  min-width: 0;
}
.cfg-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 4px;
}
/*
 * 20261104-chenweihua：配置面板内复选框统一 12px 字号（EP 默认 14px）——用组件自带的
 * --el-checkbox-font-size 变量在两个面板上一次性下发，比逐个 :deep 覆盖更省，
 * 也不会波及右侧预览区里的 avue 表格复选框。
 */
.cfg-left,
.cfg-center {
  --el-checkbox-font-size: 12px;
}
/* el-checkbox 默认 30px 右间距、32px 行高与本面板的紧凑排版不符，一并压掉 */
.cfg-checks .el-checkbox {
  margin-right: 0;
  height: auto;
}
.column-list {
  padding: 6px;
}
.column-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.15s;
}
.column-item:hover {
  background: var(--el-fill-color-light);
}
/* 选中态：浅主色底 + 主色文字，亮色 #ecf5ff/#409eff，暗色 #18222b/#409eff */
.column-item.active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}
.col-idx {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #e4e7ed;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  flex-shrink: 0;
}
.column-item.active .col-idx {
  background: var(--el-color-primary);
  color: #fff;
}
.col-label {
  flex: 1;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.col-type {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  background: #f4f4f5;
  padding: 1px 6px;
  border-radius: 3px;
}
.col-actions {
  display: flex;
  gap: 2px;
}
/* 20261104-chenweihua：勾选框换成 el-checkbox（自带 14px 方框），只需保留排布约束并压掉默认 30px 右间距 */
.col-check {
  flex-shrink: 0;
  align-self: center;
  margin-right: 0;
  height: auto;
}
.column-item.col-selected {
  background: var(--el-color-warning-light-9);
  box-shadow: inset 2px 0 0 var(--el-color-warning);
}
.batch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}
.batch-count {
  font-size: 12px;
  color: var(--el-text-color-regular);
  margin-right: 2px;
}
/* 20261104-chenweihua：批量宽度输入框换成 el-input，边框/内边距交给组件，只定宽（同 .cfg-input，走变量下发） */
.batch-w {
  --el-input-width: 90px;
}
.empty-tip {
  margin: 0;
  color: #999;
  text-align: center;
  padding: 40px 0;
}
/* 20261104-chenweihua：原 .cfg-btn / .cfg-btn-sm / -primary / -danger 系列已全量换成 el-button，模板零引用，规则删除 */
.panel-preview {
  flex: 1;
  overflow: hidden;
}
.panel-body-preview {
  overflow: auto;
  padding: 8px;
}
.panel-code {
  height: 280px;
  flex-shrink: 0;
}
.code-wrap {
  overflow: auto;
  padding: 0;
}
.code-block {
  margin: 0;
  padding: 12px;
  font-size: 12px;
  font-family: var(--font-mono);
  background: #1e1e1e;
  color: #d4d4d4;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-all;
}
.import-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}
.import-dialog {
  background: var(--el-bg-color-overlay);
  border-radius: 8px;
  padding: 20px;
  width: 500px;
  max-width: 90%;
}
.import-dialog h4 {
  margin: 0 0 12px;
  font-size: 16px;
}
/* 20261104-chenweihua：导入文本域改为 el-input[textarea]——宽度作用于组件根节点，等宽字体下沉到内层 */
.import-dialog .el-textarea {
  width: 100%;
}
.import-dialog :deep(.el-textarea__inner) {
  font-family: var(--font-mono);
}
.import-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

/*
 * ═══ 20261120-chenweihua 暗色补齐 ═══
 * 上面能换成 EP 变量的已换（EP 官方暗色表一挂上就跟着翻）。
 * 这里只处理两类没法换变量的地方：
 * 1) 亮色值在 EP 变量里没有逐位相等的对应项（#e4e7ed / #f4f4f5），换成变量会动到亮色观感，
 *    所以亮色保留原字面量，暗色单独覆盖；
 * 2) 左侧预览区由 @smallwei/avue 渲染，avue 自带的 index.css 里是写死的 Element UI 亮色值
 *    （th 白底、td 白底、表头黑字），优先级压过 EP 暗色变量，必须显式改回来。
 */
html.dark .col-idx {
  background: var(--el-fill-color-dark);
}
html.dark .col-type {
  background: var(--el-fill-color-light);
}
html.dark .panel-body-preview :deep(.avue-crud__header) {
  background-color: transparent;
}
html.dark .panel-body-preview :deep(.el-table th.el-table__cell) {
  background-color: var(--el-table-header-bg-color);
  color: var(--el-table-header-text-color);
  border-color: var(--el-table-border-color);
}
html.dark .panel-body-preview :deep(.el-table td.el-table__cell) {
  background-color: transparent;
  border-color: var(--el-table-border-color);
}
html.dark .panel-body-preview :deep(.el-table__row--striped td.el-table__cell) {
  background-color: var(--el-fill-color-light);
}

/*
 * 20261228-chenweihua：暗色补齐（第二轮）
 * 预览区里的 avue 弹窗（新增/编辑/查看）样式来自 @smallwei/avue 的 index.css，仍有写死的亮色：
 * 1) .avue-dialog 标题 rgba(0,0,0,.85) 黑字、header 分隔线 #f0f0f0、footer 整条 #fff 白底；
 * 2) .avue--detail 查看态整块 #fafafa / #fff 底、禁用输入框白底深灰字、表单标签深灰字；
 * 3) .avue-upload--list 上传框 #fbfdff 底 + #c0ccda 虚线。
 * 亮色不动，这里只在 html.dark 下改走 EP 暗色语义变量。
 * 注意：avue 弹窗默认 append-to-body=true（挂在 body 下，不在 .panel-body-preview 内），
 * 所以这里必须用 :global 完整选择器（:global(html.dark ...)），带 :deep() 的写法匹配不到。
 */
:global(html.dark .avue-dialog .el-dialog__header),
:global(html.dark .avue-dialog .el-drawer__header) {
  border-bottom-color: var(--el-border-color-lighter);
  color: var(--el-text-color-primary);
}
:global(html.dark .avue-dialog .el-dialog__title) {
  color: var(--el-text-color-primary);
}
:global(html.dark .avue-dialog__footer) {
  background-color: var(--el-bg-color-overlay);
  border-top-color: var(--el-border-color-lighter);
}
:global(html.dark .avue--detail .el-form-item),
:global(html.dark .avue--detail .el-form-item__label),
:global(html.dark .avue--detail .el-form-item__content),
:global(html.dark .avue--detail__column .el-form-item) {
  background: transparent;
}
:global(html.dark .avue--detail .el-form-item__label) {
  color: var(--el-text-color-secondary);
}
:global(html.dark .avue--detail .el-form-item__content) {
  border-left-color: var(--el-border-color-lighter);
}
:global(html.dark .avue--detail .el-input.is-disabled .el-input__wrapper),
:global(html.dark .avue--detail .el-input.is-disabled .el-input__inner),
:global(html.dark .avue--detail .el-textarea.is-disabled .el-textarea__inner),
:global(html.dark .avue--detail .el-range-editor.is-disabled),
:global(html.dark .avue--detail .el-range-editor.is-disabled input) {
  background-color: transparent;
  color: var(--el-text-color-regular);
}
:global(html.dark .avue--detail .el-checkbox__input.is-disabled + span.el-checkbox__label),
:global(html.dark .avue--detail .el-radio__input.is-disabled + span.el-radio__label),
:global(html.dark .avue--detail .el-select__wrapper.is-disabled .el-select__selected-item) {
  color: var(--el-text-color-regular);
}
:global(html.dark .avue-upload--list .el-upload) {
  background-color: transparent;
  border-color: var(--el-border-color);
}
</style>
