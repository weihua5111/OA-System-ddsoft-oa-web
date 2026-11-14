<script setup lang="ts">
/**
 * FormManagementPanel - 表单管理面板
 *

 * 来源：legacyConfig ProcessDefSet.vue 第3364-4237行及后续内容
 *
 * 功能层级：
 * 1. 共享表单选择 - 共享步骤下拉选择器，选择后同步表单数据
 * 2. 自定义表单 - 表单类型选择（表单/文档/表格）、文档编辑器类型、表单树形选择器
 * 3. 单表单模式 - 单表单类型选择、表单绑定选择
 * 4. 表单设置 - 表单显示模式（拼接显示）、公共模式、表单标题栏显示、非默认表单位置
 * 5. 表单列表管理 - 表单数据表格、名称编辑、版本选择、默认表单设置、编辑/预览/删除
 * 6. 多表单设置 - 多表单位置选择
 * 7. 表单组件设置 - 字段属性表格、组件属性（必填/只读/保密/隐藏）、颜色选择器、字段联动等
 * 8. 数据存储 - 展开行配置，包括存储条件、存储类型、重写值、存储地址等
 */
import { defineOptions } from 'vue';
import { computed, h, nextTick, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NColorPicker,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPopconfirm,
  NPopover,
  NRadio,
  NRadioGroup,
  NScrollbar,
  NSelect,
  NTreeSelect
} from 'naive-ui';
import { AddCircleOutline, CheckmarkCircleOutline, HelpCircleOutline, RemoveCircleOutline } from '@vicons/ionicons5';
import { getExcelId, getFileSystemExcelName } from '@/service/api/common';
import { fileCopy, permanentDelete } from '@/service/api/filemanager';
import {
  getOaQuireComponents,
  getOaQuireFieldPermissions,
  publishOaQuireSchema,
  saveOaQuireFieldPermissions
} from '@/service/api/office-quire';
import { fetchSuperFormInstancePage } from '@/service/api/superForm';
import { getFormFields } from '@/api-legacy/flow';
import FileSelector from '@/views/_business/filemanager/filemanager/components/FileSelector.vue';
import FormFieldAttriLink from './FormFieldAttriLink.vue';
import SpliceStepForm from './SpliceStepForm.vue';
import SetUploadFileStorageName from './SetUploadFileStorageName.vue';
import SetDataSourceDataBase from './SetDataSourceDataBase.vue';
import ProcessSetExcel from './ProcessSetExcel.vue';
import LinkExpression from './LinkExpression.vue';
import DatabaseConnectionConfig from './DatabaseConnectionConfig.vue';

// 图标 - 用于表单字段数据来源和数据存储的渲染

// 表单字段API - 用于按表单ID加载字段列表

// Excel工具API - 用于从Excel文件名提取ID、获取Excel文件名称

const props = withDefaults(defineProps<Props>(), {
  formConfig: () => ({
    formDisplay: 'splice',
    publicMode: [],
    formTitleDisplay: [],
    tabPosition: 'top',
    moreFormPosition: 'formRight',
    formList: [],
    spliceStepList: []
  }),
  shareFormStepList: () => [],
  formopts: () => [],
  stepList: () => [],
  allFlowNodeData: () => ({}),
  curStepId: '',
  modelid: '',
  curFlowNodeData: () => ({}),
  procVersion: 1
});

const emit = defineEmits<{
  (e: 'update:formConfig', value: any): void;
  (e: 'update:formList', value: FormListItem[]): void;
  (e: 'openFormSelector', type: number): void;
  (e: 'openFormDesigner', formId: string): void;
  (e: 'previewForm', form: FormListItem): void;
  (e: 'setAttriLink', fieldId: string, link: any): void;
  // 2026-10-16：showSpliceSet 从未被 emit（见 ProcessDefSet.vue 同名空处理器）。
  // 历史原因：拼接设置弹窗早期由父组件打开，子组件发事件请父组件弹；后来本面板拿到自己的
  // spliceStepFormModal ref，改由 setFormSplice() 直接打开，父级驱动那条路就此作废。
  // 运行时零影响，属维护噪音，暂不清理。
  (e: 'showSpliceSet'): void;
  (e: 'reloadFormFields', formId: string, formVersion: string): void;
}>();

defineOptions({ name: 'FormManagementPanel' });

// ==================== Props定义 ====================

interface FormListItem {
  formId: string;
  formName: string;
  formVersion: string;
  type: number;
  defaultForm: boolean;
  hide: boolean;
  hideFormBorder?: boolean;
  shareStepId?: string;
  shareStepName?: string;
  fields?: FormFieldItem[];
  fileName?: string;
  fileId?: string;
  formEditorId?: string;
  /**
   * 20261109-chenweihua：超级表单实例 ID（type=6 时有值）。
   * <p>绑定的是「实例」而不是配置模板——用户在步骤上选一个具体实例，
   * 流程详情按该实例渲染。formId 写成 `sf_<实例id>`，与 formDesign 的表单 id
   * 命名空间隔离，避免两种 id 在同一张表单列表里互相覆盖。</p>
   */
  superFormInstanceId?: string;
  /**
   * 20261109-chenweihua：超级表单实例绑定的「主表单」formDesign 表单 ID（type=6 时有值）。
   * <p>超级表单只是把一张普通表单包了一层，字段定义与常规表单完全一致：
   * 步骤设置里要按这个 ID 调 `/admin/formDesign/getFormFields` 拉字段列表，
   * 否则超级表单项的字段表永远是空的。</p>
   */
  mainFormId?: string;
  /**
   * 20261109-chenweihua：文档的二级类型（type=2 时有值）。
   * <p>取值同 DOCUMENT_TYPE_ONLINE 等常量；'5'=在线文档，
   * 表示这一项绑定的是「在线文档模板文件」而非普通富文本文档。</p>
   */
  documentType?: string;
  /**
   * 20261109-chenweihua：在线文档模板的原始文件 ID（用户选中的那个）。
   * <p>fileId 存的是**副本**的 id（原文件被删除时模板仍在），
   * originFileId 只作溯源用，不参与渲染。</p>
   */
  originFileId?: string;
  // 【关键修复】表单来源模式：'custom' = 自定义表单（多表单模式），'one' = 单表单模式
  // 两个选择器是互斥的（类似单选）：自定义绑定了表单 → 单表单清空，反之亦然。
  // 缺省时按 'custom' 处理（兼容历史数据）
  source?: 'custom' | 'one';
  [key: string]: any;
}

interface FormFieldItem {
  fieldId: string;
  fieldName: string;
  fieldType: string;
  parentId: string;
  attriSet: string;
  dataSource: DataSourceConfig;
  link: any;
  dataStorage: DataStorageItem[];
  dicData: string;
  attach: AttachConfig;
  abstract: boolean;
  headField: boolean;
  headColor: string;
  abstractColor: string;
  notColor: string;
  requiredColor: string;
  readOnlyColor: string;
  /**
   * 20261111-chenweihua：oa-office 文档组件的业务主键（物理表列 component_id）。
   * 只有 type=7 的表单项才有值；存量表单留空，权限同步时回落到 fieldId。
   */
  componentId?: string;
  /** oa-office 字段权限：可写（默认 true，未配置时按全开处理） */
  writable?: boolean;
  /** oa-office 字段权限：可见 */
  visible?: boolean;
  /** oa-office 字段权限：可复制 */
  copyable?: boolean;
  [key: string]: any;
}

interface DataSourceConfig {
  valType: string;
  fixedVal?: string;
  cellVal?: string;
  column?: string;
  stepId?: string;
  formId?: string;
  formFieldId?: string;
  database?: { name?: string; [key: string]: any };
  databaseConnectionConfig?: any;
  showConnectConfigModal?: boolean;
  sql?: string;
  Interface?: string;
  [key: string]: any;
}

interface AttachConfig {
  storageTag?: { name?: string; [key: string]: any };
  chooseTag?: { name?: string; [key: string]: any };
  [key: string]: any;
}

interface DataStorageItem {
  stepId: string;
  stepFormId: string;
  stepFormFieldId: string;
  formList: any[];
  formFieldList: any[];
  operator: string;
  valType: string;
  fixedValOne: string;
  fixedValTwo: string;
  cellValOne: string;
  cellValTwo: string;
  stepIdOne?: string;
  formIdOne?: string;
  formFieldIdOne?: string;
  formOneList?: any[];
  formFieldOneList?: any[];
  stepIdTwo?: string;
  formIdTwo?: string;
  formFieldIdTwo?: string;
  formTwoList?: any[];
  formFieldTwoList?: any[];
  storageValType: string;
  rewrite: boolean;
  storageAddress: string;
  saveTableTitle: boolean;
  fieldColumns: { fieldId: string | undefined; column: string; storageValType: string }[];
  [key: string]: any;
}

interface Props {
  formConfig: {
    formDisplay?: string;
    publicMode?: string[];
    formTitleDisplay?: string[];
    tabPosition?: string;
    moreFormPosition?: string;
    formList?: FormListItem[];
    spliceStepList?: any[];
    /**
     * 表单模式互斥单选：'custom' = 自定义表单（多表单模式），'one' = 单表单模式。
     * 与 FormListItem.source 共用同一套语义，不另建第二套状态。
     * 旧数据没有这个键，缺省时由 effectiveFormSource 按 formList[].source 派生（兼容历史）。
     */
    formSource?: 'custom' | 'one';
    /**
     * 20261109-chenweihua：四个「类型下拉」的当前选择，随 formConfig JSON 一起落库。
     * - formType / documentType：自定义表单（多表单模式）的表单类型 / 文档二级类型
     * - oneFormType / oneDocumentType：单表单模式的表单类型 / 文档二级类型
     * 老数据没有这些键 ⇒ 保持组件本地默认值，不强行改写。
     */
    formType?: string;
    documentType?: string;
    oneFormType?: string;
    oneDocumentType?: string;
  };
  shareFormStepList?: Array<{ label: string; value: string; key: string }>;
  formopts?: any[];
  stepList?: any[];
  allFlowNodeData?: Record<string, any>;
  curStepId?: string;
  modelid?: string;
  curFlowNodeData?: any;
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
}

// ==================== 预定义颜色 ====================

const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#00ced1',
  '#1e90ff',
  '#c71585',
  'rgba(255, 69, 0, 0.68)',
  'rgb(255, 120, 0)',
  'hsv(51, 100, 98)',
  'hsva(120, 40, 94, 0.5)',
  'hsl(181, 100%, 37%)',
  'rgba(0, 180, 255, 0.41)'
];

// ==================== 状态定义 ====================

/**
 * 20261109-chenweihua：表单类型 / 文档类型的**默认值**。
 *
 * <p>这两个常量必须声明在下面的 ref 之前 —— eslint 的 no-use-before-define
 * 不允许在初始化表达式里引用后声明的常量。</p>
 *
 * <p>用途：回填 formConfig 时若库里没有对应键（老数据 / 别的步骤），
 * 要重置成默认值而不是保留上一个步骤的选择（跨步骤状态泄漏）。</p>
 */
const DEFAULT_FORM_TYPE = '1';
const DEFAULT_DOCUMENT_TYPE = '2';

const shareStepObj = ref<any>(null);
const customFormType = ref<string>(DEFAULT_FORM_TYPE);
const customDocumentType = ref<string>(DEFAULT_DOCUMENT_TYPE);
const customFormObj = reactive<{ fileName: string; fileId: string }>({ fileName: '', fileId: '' });
// 表单绑定视图状态 - 【关键修复】
// 之前这两个 ref 一旦初始化为空就再也没有被赋值过，导致 NTreeSelect 永远显示空，
// 看起来像"绑定丢了/没持久化"。实际上 formConfig.formList 才是真实数据源（已持久化到后端），
// 这里只在视图层跟随 formListData 自动算出"已选表单 key 列表"，避免与持久化数据脱节。
const selectedfrmopts = ref<any[]>([]);
const oneFormType = ref<string>(DEFAULT_FORM_TYPE);
const oneDocumentType = ref<string>(DEFAULT_DOCUMENT_TYPE);
const oneFormObj = reactive<{ fileName: string; fileId: string }>({ fileName: '', fileId: '' });
const selectedOnefrmopts = ref<any[]>([]);

/**
 * 20261109-chenweihua：表单类型 / 文档类型的取值常量。
 *
 * <p>取值口径（两处下拉共用同一套语义，避免历史上「自定义模式=5 表格、单表单模式=3 表格」
 * 那种同数字不同含义的分裂）：</p>
 * <ul>
 *   <li>表单类型：1=表单、2=文档、3=表格、6=超级表单</li>
 *   <li>文档类型（表单类型=2 时的二级选项）：2=ck编辑器、3=TinyMCE、4=UEditor-plus、5=在线文档</li>
 * </ul>
 */
const FORM_TYPE_FORM = '1';
const FORM_TYPE_DOCUMENT = '2';
const FORM_TYPE_TABLE = '3';
/** 超级表单：绑定的是「超级表单实例」，流程详情按实例渲染，与普通表单同一套 formList 机制 */
const FORM_TYPE_SUPER_FORM = '6';
/** 在线文档：表单类型=文档 时的二级选项，绑定一个「在线文档模板文件」 */
const DOCUMENT_TYPE_ONLINE = '5';
/**
 * 20261111-chenweihua：oa-office 表单（文档内嵌内容控件的 quire 表单）。
 * 绑定项存 fileId / fileName，字段来自 docx 里的内容控件而不是 formDesign，
 * 流程详情不走 form-create，由 OaOfficePreview 内嵌编辑器承载。
 */
const FORM_TYPE_OA_OFFICE = '7';

/**
 * 已绑定的表单列表（真实持久化源）。
 *
 * <p>声明提前到这里，是为了让下方的「超级表单 / 在线文档模板」绑定逻辑能直接引用它
 * （ESLint no-use-before-define）。其内容与后续 formConfig.watch 的回填保持一致。</p>
 */
const formListData = ref<FormListItem[]>([]);

// ==================== 超级表单（20261109 新增） ====================

/**
 * 超级表单实例下拉的数据源与当前绑定。
 *
 * <p>绑定对象是「超级表单实例」（不是配置模板）：用户在一个步骤上选实例，
 * 流程详情按该实例渲染。实例列表跨配置拉取（后端 /superform/instance/list 的
 * configId 可选，不传即返回全部实例），每项展示「实例标题（所属配置名）」，
 * 标题为空时回落配置名。</p>
 */
const superFormInstanceOptions = ref<{ label: string; value: string }[]>([]);
/** 实例 id → 展示信息。用于下拉回显（选项未加载时也能显示已绑定的标题） */
const superFormInstanceMap = ref<Record<string, { title: string; configName: string; mainFormId?: string }>>({});
const superFormLoading = ref(false);

/**
 * 20261109-chenweihua：实例列表请求序号（用于丢弃过期的响应）。
 * 连续搜索时只有最后一次请求的结果才允许写回状态。
 */
let superFormRequestSeq = 0;

/**
 * 已尝试拉取过主表单字段的超级表单（key = `超级表单项formId:主表单ID`）。
 *
 * <p>为什么要记住：主表单可能确实一个字段都没有，`getFormFieldData` 写回空数组后
 * 会触发 formConfig 的 deep watch，watch 又看到"字段为空"就会再次请求 —— 无限循环。
 * 记录一次尝试即可，页面重新挂载后自然重置。</p>
 */
const superFormFieldsTried = new Set<string>();

/**
 * 下拉真正使用的选项 = 已加载的实例 + **已绑定的实例**。
 *
 * <p>为什么要合并：NSelect 是 remote 模式，选项来自服务端。
 * 若已绑定的那个实例不在当前 options 里（例如刚打开页面还没拉列表，
 * 或它被搜索条件过滤掉了），NSelect 只能显示原始 id（雪花号），
 * 用户看到的是一串数字而不是标题 —— 表现为"绑定丢了"。</p>
 *
 * <p>已绑定项的标题来自 formListData 的 formName（那是持久化数据，权威源）。</p>
 */
const superFormSelectOptions = computed<{ label: string; value: string }[]>(() => {
  const options = [...superFormInstanceOptions.value];
  const known = new Set(options.map(o => o.value));
  formListData.value.forEach(item => {
    const id = item.superFormInstanceId ? String(item.superFormInstanceId) : '';
    if (!id || known.has(id)) return;
    known.add(id);
    options.push({ label: item.formName || `超级表单 ${id}`, value: id });
  });
  return options;
});

/** 拉取超级表单实例列表（支持按标题搜索） */
async function loadSuperFormInstances(keyword?: string) {
  superFormLoading.value = true;
  // 20261109-chenweihua：请求序号守卫 —— 连续搜索时后发出的请求可能先返回，
  // 旧响应会把新结果覆盖掉（表现为"输入 abc 却显示 ab 的结果"）。
  superFormRequestSeq += 1;
  const seq = superFormRequestSeq;
  try {
    const { data, error } = await fetchSuperFormInstancePage({
      pageNum: 1,
      pageSize: 100,
      title: keyword?.trim() || undefined
    });
    if (seq !== superFormRequestSeq) return;
    if (error) {
      window.$message?.error(error.message || '加载超级表单实例失败');
      return;
    }
    const rows = Array.isArray(data?.rows) ? (data.rows as any[]) : [];
    const map = { ...superFormInstanceMap.value };
    const options = rows.map(row => {
      const id = String(row.id ?? '');
      const title = String(row.title ?? '').trim() || `超级表单 ${id}`;
      const configName = String(row.configName ?? '').trim();
      // mainFormId：后端列表行带回的主表单ID，绑定后用它拉字段列表
      const mainFormId = String(row.mainFormId ?? '').trim();
      map[id] = { title, configName, mainFormId };
      return { label: configName ? `${title}（${configName}）` : title, value: id };
    });
    superFormInstanceMap.value = map;
    superFormInstanceOptions.value = options;
  } catch (e) {
    console.error('[loadSuperFormInstances] 加载超级表单实例失败', e);
  } finally {
    if (seq === superFormRequestSeq) {
      superFormLoading.value = false;
    }
  }
}

/**
 * 20261109-chenweihua：超级表单实例搜索防抖。
 *
 * <p>NSelect 的 @search 每敲一个字就触发一次，原先直接打接口，
 * 一次中文输入能打 3~5 次全表查询。300ms 防抖后只在停止输入时才请求。</p>
 */
let superFormSearchTimer: ReturnType<typeof setTimeout> | null = null;
function handleSuperFormSearch(keyword: string) {
  if (superFormSearchTimer) {
    clearTimeout(superFormSearchTimer);
  }
  superFormSearchTimer = setTimeout(() => {
    superFormSearchTimer = null;
    loadSuperFormInstances(keyword);
  }, 300);
}

/**
 * 取某个模式下已绑定的超级表单实例 id。
 * 数据源是 formListData（真实持久化源），不是本地 ref —— 与表单树选择器同一口径。
 */
function boundSuperFormInstanceId(source: 'custom' | 'one'): string | null {
  const item = formListData.value.find(
    f => Number(f.type) === Number(FORM_TYPE_SUPER_FORM) && (f.source || 'custom') === source
  );
  return item?.superFormInstanceId ? String(item.superFormInstanceId) : null;
}

/**
 * 绑定/解绑超级表单实例。
 *
 * <p>写入 formList 的一项（type=6），与普通表单走同一套 formList 机制，
 * 流程详情按 type 分支渲染。formId 用 `sf_<实例id>` 前缀，与 formDesign 的表单 id
 * 命名空间隔离，避免互相覆盖。</p>
 */
function bindSuperFormInstance(source: 'custom' | 'one', instanceId: string | null) {
  if (instanceId) {
    // 与表单树选择器同一套互斥规则：两个模式只能二选一
    if (!checkSourceExclusive(source)) {
      return;
    }
  }

  // 移除该模式下已有的超级表单项（同模式重复绑定 = 替换）
  formListData.value = formListData.value.filter(
    f => !(Number(f.type) === Number(FORM_TYPE_SUPER_FORM) && (f.source || 'custom') === source)
  );

  if (instanceId) {
    const meta = superFormInstanceMap.value[instanceId];
    // 20261109-chenweihua：先拿到刚 push 进去的这一项的引用，
    // 不要用 formListData[len-1] 反查 —— 后续若有人在 push 与取值之间
    // 改了数组，长度对不上就会拉到别人的表单项上，字段写错地方还不报错。
    const newItem: FormListItem = {
      formId: `sf_${instanceId}`,
      formName: meta?.title || `超级表单 ${instanceId}`,
      formVersion: '',
      type: Number(FORM_TYPE_SUPER_FORM),
      defaultForm: false,
      hide: false,
      shareStepId: '',
      shareStepName: '',
      fields: [],
      source,
      superFormInstanceId: instanceId,
      // 主表单ID：超级表单内层就是一张普通 formDesign 表单，字段列表按它去拉
      mainFormId: meta?.mainFormId || ''
    };
    formListData.value.push(newItem);
    // 重新绑定允许重新拉一次主表单字段（之前可能因主表单掉线等原因失败过）。
    // 【20261110-chenweihua】这里原本是 clear() 清空全部记录，会把「本模式之前绑过的其它超级表单」
    // 也一起标记为未尝试 —— 虽然它们已被下面 filter 移除，但少一次无谓的重查更稳；
    // 且同实例的 key 是 `sf_<实例id>:<主表单ID>`，只按本项的 formId 前缀删除即可精准命中。
    for (const key of superFormFieldsTried) {
      if (key.startsWith(`${newItem.formId}:`)) {
        superFormFieldsTried.delete(key);
      }
    }
    // 立刻拉一次主表单字段并展示，不必等父组件回灌 formConfig 触发的 deep watch
    loadSuperFormFields(newItem);
  }

  syncFormListToAllFlowNodeData(formListData.value);
  initDefaultForm();
  syncFormListToParent();
}

/**
 * 解析超级表单项对应的「主表单」ID。
 *
 * <p>超级表单只是把一张普通 formDesign 表单（主表单）包了一层，字段定义与常规表单完全一致，
 * 所以字段列表要按主表单ID 去 `/admin/formDesign/getFormFields` 拉取。<br>
 * 优先用绑定/持久化时记下的 `mainFormId`；老数据（功能改造前保存的步骤）没有这个字段，
 * 就用实例列表接口带回的 `mainFormId` 兜底并回填，避免重复解析。</p>
 */
function resolveSuperFormMainFormId(record: FormListItem): string {
  const fromRecord = String(record.mainFormId ?? '').trim();
  if (fromRecord) return fromRecord;
  const instanceId = String(record.superFormInstanceId ?? '').trim();
  if (!instanceId) return '';
  const fromMap = String(superFormInstanceMap.value[instanceId]?.mainFormId ?? '').trim();
  if (fromMap) {
    record.mainFormId = fromMap;
  }
  return fromMap;
}

/**
 * 解析超级表单项对应的「主表单」ID（异步，带老数据兜底）。
 *
 * <p>先走 {@link resolveSuperFormMainFormId} 的同步解析；<br>
 * 若老数据没有 mainFormId、实例又不在实例列表首屏 100 条里，就按实例标题回查一次列表接口，
 * 从命中的行里取 mainFormId 并回填到表单项上（只对老数据发生，命中一次后不再请求）。</p>
 */
async function resolveSuperFormMainFormIdAsync(record: FormListItem): Promise<string> {
  const direct = resolveSuperFormMainFormId(record);
  if (direct) return direct;
  const instanceId = String(record.superFormInstanceId ?? '').trim();
  const title = String(record.formName ?? '').trim();
  if (!instanceId || !title) return '';
  const { data, error } = await fetchSuperFormInstancePage({ pageNum: 1, pageSize: 50, title });
  if (error) return '';
  const rows = Array.isArray(data?.rows) ? (data.rows as any[]) : [];
  const hit = rows.find(row => String(row.id) === instanceId);
  const mainFormId = String(hit?.mainFormId ?? '').trim();
  if (!mainFormId) return '';
  record.mainFormId = mainFormId;
  superFormInstanceMap.value = {
    ...superFormInstanceMap.value,
    [instanceId]: { title, configName: String(hit?.configName ?? ''), mainFormId }
  };
  return mainFormId;
}

/**
 * 拉取超级表单绑定的主表单字段，并写回该超级表单项的 fields。
 *
 * <p>写回后由 syncDefaultFormFieldsToColumnData() 同步到字段表格；
 * 用 superFormFieldsTried 防止"主表单本来就没有字段"时被 deep watch 反复触发请求。</p>
 */
async function loadSuperFormFields(record: FormListItem): Promise<void> {
  // 【20261110-chenweihua 健壮性】本函数既被 deep watch / 默认表单同步等内部逻辑直接调用，
  // 也会被 bindSuperFormInstance 裸调用（不 await）。任何一步抛错都会变成 unhandled rejection，
  // 在控制台刷红且可能中断后续同步流程。这里统一兜住：失败只记 warn，
  // 字段表格保持上一次内容（与 getFormFieldData 的容错口径一致）。
  try {
    const mainFormId = await resolveSuperFormMainFormIdAsync(record);
    if (!mainFormId) return;
    const key = `${record.formId}:${mainFormId}`;
    if (superFormFieldsTried.has(key)) return;
    // 先记再请求：主表单确实没有字段时，deep watch 会再次进来，靠这条记录避免请求风暴。
    // 代价是「请求失败也不会自动重试」—— 需要重试时由用户重新绑定该超级表单（见 bindSuperFormInstance）。
    superFormFieldsTried.add(key);
    // targetFormId 传超级表单项的 formId，让 getFormFieldData 把字段写到超级表单项上
    await getFormFieldData(mainFormId, '', record.formId);
  } catch (err) {
    console.warn('[loadSuperFormFields] 加载超级表单主表单字段失败:', record?.formId, err);
  }
}

// ==================== 在线文档模板（20261109 新增） ====================

/** 在线文档模板选择弹窗的可见性与目标模式 */
const templatePickerVisible = ref(false);
const templatePickerTarget = ref<'custom' | 'one'>('custom');
/**
 * 20261111-chenweihua：文件选择器当前的业务用途。
 * <p>'online' = 在线文档模板（type=2 + documentType=5），'oaoffice' = oa-office 表单（type=7）。
 * 两个入口复用同一个 FileSelector 实例，靠这个标记把确认回调分派到不同绑定逻辑。</p>
 */
const templatePickerKind = ref<'online' | 'oaoffice'>('online');

/** 打开文件管理选择器（在线文档→选择模板） */
function openTemplatePicker(source: 'custom' | 'one') {
  templatePickerTarget.value = source;
  templatePickerKind.value = 'online';
  templatePickerVisible.value = true;
}

/**
 * 取某个模式下已绑定的在线文档模板。
 * 同样是 formListData 派生（type=2 且 documentType=在线文档 的那一项）。
 */
function boundOnlineDocTemplate(source: 'custom' | 'one'): FormListItem | undefined {
  return formListData.value.find(
    f =>
      Number(f.type) === Number(FORM_TYPE_DOCUMENT) &&
      f.documentType === DOCUMENT_TYPE_ONLINE &&
      (f.source || 'custom') === source
  );
}

/**
 * 绑定在线文档模板。
 *
 * <p>流程详情里这个文件就当作「表单」显示，因此它必须是 formList 的一项
 * （type=文档 + documentType=在线文档）。</p>
 *
 * <p><b>返回 boolean 是必须的</b>：调用方是先复制文件、再调本函数绑定。
 * 若这里因互斥校验失败而放弃绑定，复制出来的副本就成了没人引用的孤儿文件
 * （磁盘 + 数据库各一份），调用方需要据此把副本删掉。</p>
 */
function bindOnlineDocTemplate(
  source: 'custom' | 'one',
  payload: { fileId: string; fileName: string; originFileId: string }
): boolean {
  if (!checkSourceExclusive(source)) {
    return false;
  }

  // 同模式重复绑定 = 替换
  // 20261109-chenweihua：换绑时旧的模板副本要删掉 —— 副本是给模板专用的，
  // 换绑后它就没人引用了，留在文件管理里只会越堆越多（用户还分不清哪个是模板）。
  const previous = boundOnlineDocTemplate(source);
  formListData.value = formListData.value.filter(
    f =>
      !(
        Number(f.type) === Number(FORM_TYPE_DOCUMENT) &&
        f.documentType === DOCUMENT_TYPE_ONLINE &&
        (f.source || 'custom') === source
      )
  );
  // 换绑会替换掉上一份在线文档副本；若它已被共享给其他步骤，文件必须保留，
  // 否则那些步骤的快照会指向不存在的文件（safeDiscardTemplateCopy 内部判断）
  safeDiscardTemplateCopy(previous);

  formListData.value.push({
    formId: `doc_${payload.fileId}`,
    formName: payload.fileName,
    formVersion: '',
    type: Number(FORM_TYPE_DOCUMENT),
    documentType: DOCUMENT_TYPE_ONLINE,
    defaultForm: false,
    hide: false,
    shareStepId: '',
    shareStepName: '',
    fields: [],
    source,
    fileId: payload.fileId,
    fileName: payload.fileName,
    originFileId: payload.originFileId
  });

  syncFormListToAllFlowNodeData(formListData.value);
  initDefaultForm();
  syncFormListToParent();
  return true;
}

/**
 * 20261109-chenweihua：自定义表单模式 / 单表单模式互斥校验（只能二选一）。
 *
 * <p>两个模式共用同一套规则（沿用表单树选择器的既有约定）：
 * 对方模式下只要还有绑定项，就不允许在当前模式下再绑一个。</p>
 *
 * <p>抽成公共函数是因为同一段规则要在三个地方用到：
 * 绑定超级表单、绑定在线文档模板、以及**复制模板文件之前**的预检 ——
 * 少一处就少一个"某个入口忘了校验 ⇒ 绑出两个模式并存"的坑。</p>
 *
 * @returns true = 可以绑定；false = 已弹警告并中止
 */
function checkSourceExclusive(source: 'custom' | 'one'): boolean {
  const otherSource = source === 'custom' ? 'one' : 'custom';
  const otherLabel = otherSource === 'one' ? '单表单模式' : '自定义表单（多表单模式）';
  const currentLabel = source === 'one' ? '单表单模式' : '自定义表单（多表单模式）';
  if (formListData.value.some(f => (f.source || 'custom') === otherSource)) {
    window.$message?.warning(
      `【${currentLabel}】与【${otherLabel}】只能二选一，请先在【${otherLabel}】中移除已绑定的表单`
    );
    return false;
  }
  return true;
}

/**
 * 20261109-chenweihua：在线文档模板能否绑定（互斥预检）。
 *
 * <p>与 {@link bindOnlineDocTemplate} 里那段校验是同一套规则，抽出来是为了让
 * "复制之前"能先问一遍 —— 复制会真的在后端落一份文件，
 * 复制完才发现绑不了就只剩一个没人引用的孤儿文件了。</p>
 */
function canBindOnlineDocTemplate(source: 'custom' | 'one'): boolean {
  return checkSourceExclusive(source);
}

/**
 * 文件管理选择器确认回调。
 *
 * <p>模板文件必须**另存一份**：原文件以后在文件管理里被删除，模板仍然可用。
 * 因此这里调后端复制接口拿副本的 fileId，流程侧只存副本 id。</p>
 */
async function handleTemplatePicked(files: any[]) {
  const picked = files?.[0];
  if (!picked?.id) return;

  const target = templatePickerTarget.value;
  const originFileId = String(picked.id);

  // 20261111-chenweihua：同一个文件选择器承载两种用途，oa-office 走独立绑定链路
  if (templatePickerKind.value === 'oaoffice') {
    await handleOaOfficePicked(picked, target);
    return;
  }

  // 20261109-chenweihua：复制**之前**先做互斥预检。
  // 复制会真的在后端落一份文件（磁盘 + 数据库），如果复制完才发现绑定不了，
  // 副本就成了没人引用的孤儿文件 —— 用户在文件管理里看到一个多出来的文件，
  // 却不知道它是什么。所以先查再复制。
  if (!canBindOnlineDocTemplate(target)) {
    return;
  }

  try {
    const { data: copyId, error } = await fileCopy(Number(originFileId));
    if (error || !copyId) {
      window.$message?.error(error?.message || '模板文件复制失败，请重试');
      return;
    }

    const bound = bindOnlineDocTemplate(target, {
      fileId: String(copyId),
      fileName: picked.fileName || '在线文档模板',
      originFileId
    });

    if (!bound) {
      // 兜底：绑定没成功 ⇒ 副本没人引用，立即删除，避免留下孤儿文件
      await discardCopyTemplateFile(String(copyId));
      return;
    }

    window.$message?.success('模板已保存（原文件已另存副本，删除原文件不影响模板）');
  } catch (e: any) {
    console.error('[handleTemplatePicked] 复制模板文件失败', e);
    window.$message?.error(e?.message || '模板文件复制失败，请重试');
  }
}

/**
 * 20261109-chenweihua：删除在线文档模板的副本文件（解绑 / 换绑时）。
 *
 * <p>副本是"另存"出来、只服务于这一个模板绑定的。原文件被删不影响模板；
 * 反过来，模板被解绑后这份副本就没人引用了，继续留在文件管理里只会越堆越多，
 * 用户还分不清哪个才是模板（后端已给副本名加「(流程模板副本)」标记）。
 * 删除失败只记日志 —— 顶多多一个孤儿文件，不该因此把解绑操作卡住。</p>
 */
function discardTemplateCopy(item?: FormListItem) {
  if (!item) return;
  const fileId = String(item.fileId ?? '').trim();
  if (!fileId) return;
  discardCopyTemplateFile(fileId);
}

/**
 * 20261111-chenweihua：这个文件是否已被"共享表单"引用。
 *
 * <p>共享是把源步骤的表单整张快照到别的步骤，快照里保留同一个 fileId。
 * 删除/替换源表单项时如果直接把文件删掉，其他步骤的快照会指向一个不存在的文件。
 * 所以先查一遍：本地 formListData（还没保存的共享） + allFlowNodeData（已保存的其他步骤）。</p>
 */
function isFileSharedElsewhere(item: FormListItem): boolean {
  const fileId = String(item.fileId ?? '').trim();
  if (!fileId) return false;
  const localShared = formListData.value.some(f => Boolean(f.shareStepId) && String(f.fileId ?? '').trim() === fileId);
  if (localShared) return true;
  const allNodes = props.allFlowNodeData || {};
  return Object.values(allNodes).some((node: any) =>
    (node?.form?.formList || []).some((f: any) => Boolean(f?.shareStepId) && String(f?.fileId ?? '').trim() === fileId)
  );
}

/**
 * 20261111-chenweihua：安全删除模板副本。
 *
 * <p>共享快照不拥有文件（文件属于源步骤）；文件被共享出去时也不能删，
 * 否则会打断其他步骤的引用。两种情况都只移除配置、保留物理文件。</p>
 */
function safeDiscardTemplateCopy(item?: FormListItem) {
  if (!item || item.shareStepId) return;
  if (isFileSharedElsewhere(item)) return;
  discardTemplateCopy(item);
}

/**
 * 20261109-chenweihua：删除没人引用的模板副本（绑定失败时的补偿）。
 *
 * <p>副本是用当前用户身份复制出来的，当前用户就是它的 owner，所以有权限删。
 * 删除失败只记日志不打扰用户 —— 顶多多一个孤儿文件，比流程配置写坏要轻。</p>
 */
async function discardCopyTemplateFile(copyId: string) {
  try {
    const { error } = await permanentDelete([Number(copyId)]);
    if (error) {
      console.warn('[discardCopyTemplateFile] 清理模板副本失败', copyId, error);
    }
  } catch (e) {
    console.warn('[discardCopyTemplateFile] 清理模板副本异常', copyId, e);
  }
}

// ==================== oa-office 表单（20261111 新增） ====================

/**
 * 已尝试拉取过组件的 oa-office 表单项。
 *
 * <p>按「表单项对象」去重（WeakSet），不按 fileId：单表单模式会把同一张表单克隆给
 * 多个步骤，按 fileId 去重会让后面步骤的克隆以为"已经拉过"，永远显示空字段。
 * 文档确实没有组件时写回空数组会触发 formConfig 的 deep watch 再次进来，
 * 同一对象的第二次请求由这里挡住；请求失败会移除标记，允许用户重试。</p>
 */
const oaOfficeFieldsTried = new WeakSet<FormListItem>();

/** oa-office 绑定进行中：复制副本 + 读组件 + 发布 schema 是三次串行请求，按钮必须有反馈 */
const oaOfficeBinding = ref(false);

/** 文件选择器标题：两个用途共用一个实例，标题必须跟着用途走 */
const templatePickerTitle = computed(() =>
  templatePickerKind.value === 'oaoffice' ? '选择 oa-office 表单文档' : '选择在线文档模板'
);

/** 取某个模式下本步骤自己绑定的 oa-office 表单（type=7） */
function boundOaOfficeDoc(source: 'custom' | 'one'): FormListItem | undefined {
  return formListData.value.find(
    f =>
      Number(f.type) === Number(FORM_TYPE_OA_OFFICE) &&
      (f.source || 'custom') === source &&
      // 20261111-chenweihua：共享进来的快照（shareStepId 有值）属于源步骤的文件，
      // 不是本步骤"选择文档"绑的那一份，不能拿来填充输入框、更不能被本地换绑覆盖。
      !f.shareStepId
  );
}

/** 打开 oa-office 文档选择器 */
function openOaOfficePicker(source: 'custom' | 'one') {
  templatePickerTarget.value = source;
  templatePickerKind.value = 'oaoffice';
  templatePickerVisible.value = true;
}

/**
 * 把后端组件结构归一化成字段表格行。
 *
 * <p>FormFieldItem 的必填项是存量字段表格在用的，oa-office 组件没有这些配置，
 * 统一补中性默认值；行 key 用 componentId（同时是物理表列 component_id），
 * 中文名放 fieldName，表格按 label 展示。</p>
 */
function normalizeOaOfficeField(c: any): FormFieldItem {
  return {
    fieldId: c.componentId ?? '',
    fieldName: c.label ?? '',
    fieldType: c.type ?? 'oaText',
    parentId: '',
    attriSet: 'not',
    dataSource: { valType: 'not' },
    link: {},
    dataStorage: [],
    dicData: '',
    attach: { storageTag: { name: '' }, chooseTag: { name: '' } },
    abstract: false,
    headField: false,
    headColor: '',
    abstractColor: '',
    notColor: '',
    requiredColor: '',
    readOnlyColor: '',
    componentId: c.componentId ?? '',
    writable: true,
    visible: true,
    copyable: true,
    required: Boolean(c.required)
  } as FormFieldItem;
}

/**
 * 绑定 oa-office 文档（type=7）。
 *
 * <p>结构照抄 bindOnlineDocTemplate：同模式重复绑定视为替换，旧副本一并删除。
 * 不同点：formId 用 `oaq_<fileId>` 命名空间，额外存 fileId / fileName，
 * 字段直接由调用方传入（调用方已为校验"文档是否含组件"读过一次，不必再请求）。</p>
 */
function bindOaOfficeDoc(
  source: 'custom' | 'one',
  payload: { fileId: string; fileName: string; originFileId: string; fields: FormFieldItem[] }
): FormListItem {
  const previous = boundOaOfficeDoc(source);
  formListData.value = formListData.value.filter(
    f =>
      !(
        Number(f.type) === Number(FORM_TYPE_OA_OFFICE) &&
        (f.source || 'custom') === source &&
        // 只替换本步骤自己绑定的那份；共享快照来自别的步骤，不能被本地换绑顺手删掉
        !f.shareStepId
      )
  );
  // 旧副本只服务于这次绑定，换绑后没人引用，留着只会在文件管理里越堆越多；
  // 但若它已被共享给其他步骤，文件要保留（由 safeDiscardTemplateCopy 判断）
  safeDiscardTemplateCopy(previous);

  const newItem: FormListItem = {
    formId: `oaq_${payload.fileId}`,
    formName: payload.fileName,
    formVersion: '',
    type: Number(FORM_TYPE_OA_OFFICE),
    defaultForm: false,
    hide: false,
    shareStepId: '',
    shareStepName: '',
    fields: payload.fields,
    source,
    fileId: payload.fileId,
    fileName: payload.fileName,
    originFileId: payload.originFileId
  };
  formListData.value.push(newItem);
  // 刚绑定的文档就是用户此刻要看的：把字段表格直接切到它，
  // 满足"绑定后立即看到组件清单"的预期（否则会停留在上一张默认表单）。
  focusOaOfficeAfterBind(newItem);

  syncFormListToAllFlowNodeData(formListData.value);
  initDefaultForm();
  syncFormListToParent();
  return newItem;
}

/**
 * 复制文档副本并读取内容控件。
 *
 * <p>不含组件或读取失败时立即删除刚复制的副本并提示，返回 null ——
 * 调用方无需再关心清理，也保证不会产生"只有文件没有配置"的孤儿。</p>
 */
async function copyAndCheckOaOffice(originFileId: string): Promise<{ fileId: string; components: any[] } | null> {
  const { data: copyId, error } = await fileCopy(Number(originFileId));
  if (error || !copyId) {
    window.$message?.error(error?.message || '文档复制失败，请重试');
    return null;
  }
  const fileId = String(copyId);
  try {
    const res = await getOaQuireComponents(fileId);
    const components = Array.isArray(res?.components) ? res.components : [];
    if (components.length === 0) {
      await discardCopyTemplateFile(fileId);
      window.$message?.error('该文档不含表单组件');
      return null;
    }
    return { fileId, components };
  } catch (err) {
    console.error('[handleOaOfficePicked] 读取组件失败', fileId, err);
    await discardCopyTemplateFile(fileId);
    window.$message?.error('读取文档组件失败，请确认文档格式正确后重试');
    return null;
  }
}

/**
 * oa-office 文档选择确认：复制副本 → 必须有组件 → 发布结构 → 绑定。
 *
 * <p>先校验组件再绑定：不含内容控件的文档绑上去只会得到一条点不开的脏配置，
 * 所以直接删掉刚复制的副本并提示，不产生表单项。</p>
 */
async function handleOaOfficePicked(picked: any, source: 'custom' | 'one'): Promise<void> {
  // 连点会重复复制副本（每次都是一个新文件），直接挡掉
  if (oaOfficeBinding.value) return;
  oaOfficeBinding.value = true;
  try {
    // 内容控件只存在于 docx 的 word/document.xml；先拦掉别的格式，
    // 省掉一次"复制文件 + 解析失败"的无效往返。
    // 【20261112】不能用 /\.docx$/ 锚定：绑定产生的副本叫「xxx.docx (流程模板副本)」，
    // 结尾是括注不是 .docx，自家副本会被自己这条校验拒掉，提示还是"仅支持 .docx"，
    // 用户对着一个明明叫 .docx 的文件完全无从下手（实测复现）。只认扩展名本身。
    const fileName = String(picked.fileName || '');
    if (fileName && !/\.docx(\s|\(|（|$)/i.test(fileName)) {
      window.$message?.error('oa-office 表单仅支持 .docx 文档');
      return;
    }

    // 复制会真的在后端落一份文件，绑不了就会变成孤儿文件 —— 先做互斥预检再复制
    if (!checkSourceExclusive(source)) return;

    const checked = await copyAndCheckOaOffice(String(picked.id));
    if (!checked) return;

    // 发布 schema（后端解析文档建表/加列）。失败不阻断绑定：
    // 首次保存值时后端会按 400 自动补发布一次，这里只提示。
    try {
      await publishOaQuireSchema(checked.fileId);
    } catch (err) {
      console.warn('[handleOaOfficePicked] schema 发布失败', checked.fileId, err);
      window.$message?.warning('文档结构发布失败，首次填写时会自动重试');
    }

    bindOaOfficeDoc(source, {
      fileId: checked.fileId,
      fileName: picked.fileName || 'oa-office 表单',
      originFileId: String(picked.id),
      fields: checked.components.map(c => normalizeOaOfficeField(c))
    });
    window.$message?.success('oa-office 表单已绑定');
  } catch (e: any) {
    console.error('[handleOaOfficePicked] 绑定 oa-office 文档失败', e);
    window.$message?.error(e?.message || '绑定 oa-office 文档失败，请重试');
  } finally {
    oaOfficeBinding.value = false;
  }
}

// ==================== 表单类型选项 ====================

const customFormTypeOptions = [
  { label: '表单', value: FORM_TYPE_FORM },
  { label: '文档', value: FORM_TYPE_DOCUMENT },
  { label: '表格', value: '5' },
  { label: '超级表单', value: FORM_TYPE_SUPER_FORM },
  { label: 'oa-office', value: FORM_TYPE_OA_OFFICE }
];

const customDocumentTypeOptions = [
  { label: 'ck编辑器', value: '2' },
  { label: 'TinyMCE', value: '3' },
  { label: 'UEditor-plus', value: '4' },
  { label: '在线文档', value: DOCUMENT_TYPE_ONLINE }
];

const oneFormTypeOptions = [
  { label: '表单', value: FORM_TYPE_FORM },
  { label: '文档', value: FORM_TYPE_DOCUMENT },
  { label: '表格', value: FORM_TYPE_TABLE },
  { label: '超级表单', value: FORM_TYPE_SUPER_FORM },
  { label: 'oa-office', value: FORM_TYPE_OA_OFFICE }
];

/**
 * 20261109-chenweihua：四个「类型」下拉的统一变更入口。
 *
 * <p><b>为什么必须在这里 syncToParent()</b>：这四个下拉的值本身就是配置的一部分
 * （formConfig.formType / documentType / oneFormType / oneDocumentType），
 * 原来下拉只改本地 ref、没通知父组件 ⇒ 切到别的步骤再切回来时，
 * watch(formConfig) 拿<b>库里没更新过的旧值</b>把下拉覆盖回去，
 * 用户"选了超级表单"的选择凭空消失（注释里写的意图完全没实现）。</p>
 *
 * @param kind  'formType' | 'documentType' | 'oneFormType' | 'oneDocumentType'
 * @param val   用户选中的新值
 */
async function handleFormTypeChange(
  kind: 'formType' | 'documentType' | 'oneFormType' | 'oneDocumentType',
  val: string
) {
  // 单表单模式（one）只允许存在一个绑定项。
  // 原来两种模式是同一套绑定逻辑：单表单模式下先绑了超级表单，再把类型切回【表单】、
  // 又在树里绑一个 —— one 模式下就出现了 2 个 formList 项，"单表单"语义直接破掉，
  // 流程详情会多出一个页签。
  // 这里在类型切换时把 one 模式下的旧绑定清掉；自定义（多表单）模式不受影响。
  if (kind === 'oneFormType' && val !== oneFormType.value) {
    const oneItems = formListData.value.filter(f => (f.source || 'custom') === 'one');
    if (oneItems.length > 0) {
      const confirmed = await confirmOneModeClear(oneItems);
      if (!confirmed) {
        // 不改 oneFormType —— NSelect 是受控的（:value 绑定），值没变界面自动回到原选择
        return;
      }
      oneItems.forEach(item => {
        // 共享快照引用源步骤的文件，切模式时只能移除配置，不能删物理文件
        if (
          (Number(item.type) === Number(FORM_TYPE_DOCUMENT) && item.documentType === DOCUMENT_TYPE_ONLINE) ||
          Number(item.type) === Number(FORM_TYPE_OA_OFFICE)
        ) {
          safeDiscardTemplateCopy(item);
        }
      });
      formListData.value = formListData.value.filter(f => (f.source || 'custom') !== 'one');
      syncSelectedToFormList();
      syncFormListToAllFlowNodeData(formListData.value);
      initDefaultForm();
    }
  }

  if (kind === 'formType') {
    customFormType.value = val;
  } else if (kind === 'documentType') {
    customDocumentType.value = val;
  } else if (kind === 'oneFormType') {
    oneFormType.value = val;
  } else {
    oneDocumentType.value = val;
  }
  // 类型选择是配置的一部分，必须立刻回传父组件，否则切步骤回来就丢
  syncToParent();
}

/**
 * 20261109-chenweihua：单表单模式下切换类型时的确认框。
 *
 * @returns true = 用户同意清除旧绑定；false = 用户取消
 */
function confirmOneModeClear(items: FormListItem[]): Promise<boolean> {
  const names = items.map(item => item.formName || item.formId).join('、');
  const dialog = window.$dialog;
  if (!dialog) {
    // 没有 $dialog（组件未挂载 UI 基建）时按同意处理，避免功能卡死
    return Promise.resolve(true);
  }
  return new Promise(resolve => {
    dialog.warning({
      title: '切换表单类型',
      content: `单表单模式下只能绑定一个表单。当前已绑定「${names}」，切换类型将清除该绑定，是否继续？`,
      positiveText: '继续',
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
      onClose: () => resolve(false),
      onMaskClick: () => resolve(false)
    });
  });
}

// ==================== 数据源值类型 ====================

const dataSourceValueTypes = ref<any[]>([
  { value: 'not', label: '无' },
  { value: 'fixedVal', label: '固定值' },
  { value: 'cellVal', label: '指定单元格' },
  { value: 'formComponent', label: '指定表单组件' },
  { value: 'column', label: '指定列' },
  { value: 'database', label: '指定数据库' },
  { value: 'sql', label: 'sql值' },
  { value: 'Interface', label: '接口值' }
]);

const dynamicDataSourceValueTypes = ref<any[]>([
  { value: 'not', label: '无' },
  { value: 'database', label: '指定数据库' }
]);

const dataStorageValueTypes = ref<any[]>([
  { value: 'fixedVal', label: '固定值' },
  { value: 'cellVal', label: '指定单元格' },
  { value: 'formComponent', label: '指定表单组件' }
]);

const storageValTypeList = ref<any[]>([
  { value: 'text', label: '文本' },
  { value: 'date', label: '日期时间' },
  { value: 'int', label: '数字' }
]);

const operators = ref<any[]>([
  { value: 'GT', label: '大于' },
  { value: 'GE', label: '大于等于' },
  { value: 'LT', label: '小于' },
  { value: 'LE', label: '小于等于' },
  { value: 'EQ', label: '等于' },
  { value: 'NE', label: '不等于' },
  { value: 'BETWEEN', label: '介于' }
]);

// ==================== 响应式数据 ====================

const formColumnData = ref<FormFieldItem[]>([]);
const formVersionList = reactive<Record<string, any>>({});
const expandedRowDataStorageKeys = ref<any[]>([]);
const dynamicChildrens = ref<any[]>([]);
const allFormEditFlag = reactive<Record<string, boolean>>({});

/** 从 formListData 构建 NTreeSelect 需要的"已选项 key 列表"。
 *  key 形如 `${formId}.${formVersion}.${formName}`，与 addForm / addOneForm 解析规则一致。
 *  source 用于区分"自定义表单"与"单表单模式"，两者互斥（类似单选效果）：
 *  - source='custom' → 用于"自定义表单"（多表单模式）选择器
 *  - source='one' → 用于"单表单模式"选择器
 *  - 不传 source → 不区分，兼容旧调用
 */
function buildSelectedFromFormList(source?: 'custom' | 'one'): any[] {
  return (formListData.value || [])
    .filter((f: FormListItem) => {
      if (Number(f.type) !== 1) return false;
      // 兼容：未标 source 的历史数据视作 'custom'
      const fSource = (f.source || 'custom') as 'custom' | 'one';
      if (source && fSource !== source) return false;
      return true;
    })
    .map((f: FormListItem) => `${f.formId}.${f.formVersion}.${f.formName}`);
}

/** 把 NTreeSelect 视图状态同步到 formListData，外部再次渲染时不会"丢失"。
 *  - 用于 watch formConfig / addForm / addOneForm / removeForm / syncFormListToParent 等场景；
 *  - selectedfrmopts（自定义表单）和 selectedOnefrmopts（单表单模式）按 source 字段分别同步，
 *    保证两个选择器互斥显示对应表单。
 */
function syncSelectedToFormList() {
  selectedfrmopts.value = buildSelectedFromFormList('custom');
  selectedOnefrmopts.value = buildSelectedFromFormList('one');
}

const stepDefaultFormList = reactive<Record<string, any[]>>({});

/**

 * 遍历所有步骤，构建每个步骤的默认表单及其字段列表，供数据源/数据存储的步骤→表单→字段三级联动使用。
 */
function initStepDefaultFormList() {
  if (!props.stepList || !props.allFlowNodeData) return;

  for (const step of props.stepList) {
    const stepId = step.stepId;
    const nodeData = props.allFlowNodeData[stepId];
    if (!nodeData || !nodeData.form?.formList) continue;

    const formArr = nodeData.form.formList;
    const defaultFormArr: any[] = [];

    for (let i = 0; i < formArr.length; i++) {
      if (formArr[i].defaultForm) {
        const defaultFormObj: any = {};
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        defaultFormObj.key = key;
        defaultFormObj.label = formArr[i].formName;
        defaultFormObj.fields = [];
        const fields = formArr[i].fields;
        if (fields) {
          for (let j = 0; j < fields.length; j++) {
            defaultFormObj.fields.push({ label: fields[j].fieldName, value: fields[j].fieldId });
          }
        }
        defaultFormArr.push(defaultFormObj);
      }
    }

    if (defaultFormArr.length > 0) {
      stepDefaultFormList[stepId] = defaultFormArr;
    } else {
      stepDefaultFormList[stepId] = [{ value: '', label: '', fields: [] }];
    }
  }
}

const defaultType = ref<number>(1);

// 当前"组件属性设置"字段表格所对应的表单 formId。点哪个表单行就刷新哪个表单的字段。
const activeFormId = ref<string>('');

/**
 * 回读三开关。刷新页面后 fields 会重新从 docx 构造，若不回读独立权限表，
 * normalize 的默认全 true 会把用户配的只读/隐藏覆盖掉，下一次保存步骤配置还会写回数据库。
 * 没有配置记录或接口不可用时返回空 Map，按契约「无记录 = 全部可写」处理。
 */
async function readOaOfficeFieldPerms(
  fileId: string
): Promise<Map<string, { writable: boolean; visible: boolean; copyable: boolean }>> {
  const stepId = String(props.curStepId || '').trim();
  if (!stepId) return new Map();
  try {
    const res = await getOaQuireFieldPermissions(fileId, {
      definitionId: String(props.modelid || ''),
      procVersion: Number(props.procVersion) || 1,
      stepId
    });
    const fields = Array.isArray(res?.fields) ? res.fields : [];
    const perms = new Map<string, { writable: boolean; visible: boolean; copyable: boolean }>();
    fields.forEach(f => {
      if (f?.componentId) perms.set(String(f.componentId), f);
    });
    return perms;
  } catch (err) {
    console.warn('[oaq] 字段权限回读失败，按全部可写处理', fileId, err);
    return new Map();
  }
}

/**
 * 读取 oa-office 文档里的内容控件，写入该项的 fields 并刷新字段表格。
 *
 * <p>组件来自 docx 的内容控件（GET /{fileId}/components），三开关来自独立权限表，
 * 两者互不依赖所以并行取；都不经过 formDesign 接口。
 * 失败只提示一次并保留上次字段，避免打断用户；请求去重见 oaOfficeFieldsTried。</p>
 *
 * <p>放在 activeFormId / formColumnData 声明之后：本函数要用到这两个 ref，
 * 提前声明会触发 ESLint no-use-before-define。</p>
 */
async function loadOaOfficeFields(item: FormListItem): Promise<void> {
  const fileId = String(item.fileId ?? '').trim();
  if (!fileId) return;
  if (oaOfficeFieldsTried.has(item)) return;
  // 先记再请求：文档确实没有组件时，deep watch 会再次进来，靠这条记录避免请求风暴
  oaOfficeFieldsTried.add(item);
  try {
    const [res, perms] = await Promise.all([getOaQuireComponents(fileId), readOaOfficeFieldPerms(fileId)]);
    const components = Array.isArray(res?.components) ? res.components : [];
    item.fields = components.map(c => {
      const field = normalizeOaOfficeField(c);
      const p = perms.get(String(c.componentId));
      if (p) {
        field.writable = p.writable !== false;
        field.visible = p.visible !== false;
        field.copyable = p.copyable !== false;
      }
      return field;
    });
    if (!activeFormId.value || activeFormId.value === item.formId) {
      formColumnData.value = item.fields;
      defaultType.value = Number(item.type);
    }
  } catch (err) {
    // 失败后撤销标记：网络抖动时用户再点一次该行仍然能重试
    oaOfficeFieldsTried.delete(item);
    console.error('[loadOaOfficeFields]', fileId, err);
    window.$message?.error('读取 oa-office 文档组件失败，请确认文档已保存且包含表单组件');
  }
}

/** 绑定成功后把"当前聚焦表单"切到这条 oa-office 配置，字段表格随即可见 */
function focusOaOfficeAfterBind(item: FormListItem) {
  activeFormId.value = item.formId;
  formColumnData.value = item.fields ?? [];
}

// naive-ui 的 row-props 期望 Vue 3 渲染函数写法 onClick（驼峰），
// 用 Vue 2 的 { on: { click } } 会被当成普通属性输出 <tr on="[object Object]">，事件不会注册。
function formRowClick(record: FormListItem) {
  return {
    onClick: (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.nodeName === 'INPUT') {
        const inputEl = target as HTMLInputElement;
        if (inputEl.name === 'defaultForm') {
          setDefaultForm(record.formId, record.defaultForm, record.type);
        } else if (inputEl.name === 'hideForm') {
          setHideForm(record.formId, record.hide);
        } else if (inputEl.name === 'hideFormBorder') {
          setHideFormBorder(record.formId, record.hideFormBorder);
        }
      } else if (target.nodeName === 'A') {
        const anchorEl = target as HTMLAnchorElement;
        if (anchorEl.name === 'deleteForm') {
          removeForm(record.formId);
        } else if (anchorEl.name === 'editForm') {
          window.open(`/avue/dataForm?formId=${record.formId}`);
        } else if (anchorEl.name === 'viewForm') {
          window.open(`/avue/savePreview?formId=${record.formId}&preview=true&version=${record.formVersion}`);
        } else if (anchorEl.name === 'reLoadFomrFields') {
          reloadFormFields(record);
        }
      } else {
        // 点行空白处：切换 activeFormId 并刷新下方"组件属性设置"字段
        defaultType.value = Number(record.type) || record.type;
        activeFormId.value = record.formId;
        // 【20261109-chenweihua】超级表单（type=6）字段完全来自它绑定的主表单：
        // 主表单就是一张普通 formDesign 表单，所以这里和常规表单一样展示字段列表，
        // 只是要用「主表单ID」去请求、把结果写回超级表单项（formId 是 sf_<实例id>）。
        if (Number(record.type) === Number(FORM_TYPE_SUPER_FORM)) {
          const superTarget = formListData.value.find(f => f.formId === record.formId);
          if (superTarget && Array.isArray(superTarget.fields) && superTarget.fields.length > 0) {
            formColumnData.value = superTarget.fields;
          } else {
            formColumnData.value = [];
            loadSuperFormFields(record);
          }
          return;
        }
        // 在线文档模板等其它类型没有 formDesign 字段，
        // 不能去拉 /admin/formDesign/getFormFields（会拿到空数组并报错刷屏），直接清空字段视图。
        // 20261111-chenweihua：oa-office（type=7）同样没有 formDesign 字段，
        // 但它有"文档内容控件"字段，按 fileId 单独拉一次。
        if (Number(record.type) !== 1) {
          focusNonFormDesignForm(record);
          return;
        }
        // 【关键修复 - 切换不同行时保留用户已做的字段配置】
        // 之前无条件 getFormFieldData() → 后端原始数据覆盖本地编辑。
        // 现在：如果目标表单的 fields 已经有内容（已加载过），直接复用，
        // 字段配置（attriSet / dataSource 等）就不会被清空。
        // 只有 fields 为空（或没这个表单）时才请求后端。
        const target = formListData.value.find(f => f.formId === record.formId);
        if (target && Array.isArray(target.fields) && target.fields.length > 0) {
          // 命中本地缓存：直接把 target.fields 引用同步到 formColumnData，
          // 让下方表格展示该表单的字段（用户配置全部保留）
          formColumnData.value = target.fields;
        } else {
          // 未命中：清空后异步拉后端
          formColumnData.value = [];
          getFormFieldData(record.formId, record.formVersion);
        }
      }
    }
  };
}

// 给"当前激活"行加高亮样式，与下方"组件属性设置"表格联动。
function formRowClassName(row: FormListItem) {
  if (row.formId === activeFormId.value) return 'form-row-active';
  return '';
}

/**
 * 点击"非 formDesign 表单"行时刷新下方字段视图。
 *
 * <p>文档/表格类表单没有字段，直接清空；oa-office（type=7）例外 ——
 * 字段来自文档内容控件，已加载过就复用（保留用户改过的权限开关），否则按 fileId 拉一次。</p>
 */
function focusNonFormDesignForm(record: FormListItem) {
  if (Number(record.type) !== Number(FORM_TYPE_OA_OFFICE)) {
    formColumnData.value = [];
    return;
  }
  const oaTarget = formListData.value.find(f => f.formId === record.formId);
  if (oaTarget && Array.isArray(oaTarget.fields) && oaTarget.fields.length > 0) {
    formColumnData.value = oaTarget.fields;
    return;
  }
  formColumnData.value = [];
  if (oaTarget) {
    loadOaOfficeFields(oaTarget);
  }
}

const stepFormFieldDataSourceList = reactive<{ stepList: any[]; formList: any[]; formFieldList: any[] }>({
  stepList: [],
  formList: [],
  formFieldList: []
});

// 字段联动弹窗引用
const formFieldAttriLinkModal = ref<any>(null);

const spliceStepFormModal = ref<any>(null);

const setUploadFileStorageModal = ref<any>(null);

const setDataSourceDatabaseModal = ref<any>(null);

const processSetExcelModal = ref<any>(null);

// 2026-10-16：LinkExpression 弹窗在本面板从未被打开——全组件没有任何
// linkExpressionModal.value.initData(...) 调用，下方模板节点与 @ok 绑定均为不可达代码。
// 组件本身是完整的，且在 FormFieldAttriLink（字段联动筛选值）与 dataOperation（存储条件）
// 两处已正常接入；本面板没通是因为数据模型里没有承载 linkExpression 的字段。
// 待产品确认「表达式挂在哪个字段的哪一格」后再接通，本次暂不处理。
const linkExpressionModal = ref<any>(null);

const databaseConnectionModal = ref<any>(null);

// 当前正在编辑的数据存储配置（用于展开行渲染）
const currentEditingRecord = ref<FormFieldItem | null>(null);

// 当前正在编辑数据库连接的字段索引（用于handleDatabaseConnectionConfirm回调）
const formColumnIndex = ref<number>(-1);

// ==================== 数据存储表格列定义 ====================

/**
 * 获取数据存储列定义

 */
function getDataStorageColumns(parentRecord: FormFieldItem) {
  const isDynamic = parentRecord.fieldType === 'dynamic';
  return [
    {
      title: '#',
      width: 50,
      key: 'serial',
      render: (_rowData: any, _rowIndex: number) => _rowIndex + 1
    },
    {
      title: '存储条件',
      key: 'operator',
      width: 850,
      render: (rowData: DataStorageItem, rowIndex: number) => {
        return renderStorageOperator(rowData, rowIndex, parentRecord);
      }
    },
    {
      title: '存储类型',
      key: 'storageValType',
      width: 100,
      render: (rowData: DataStorageItem, rowIndex: number) => {
        return renderStorageType(rowData, rowIndex, parentRecord);
      }
    },
    {
      title: '重写值',
      key: 'rewrite',
      width: 100,
      render: (rowData: DataStorageItem) => {
        return h(NCheckbox, {
          checked: rowData.rewrite,
          onUpdateChecked: (val: boolean) => {
            rowData.rewrite = val;
          }
        });
      }
    },

    {
      key: 'saveTableTitle',
      width: 100,
      render: (rowData: DataStorageItem) => {
        if (!isDynamic) return null;
        return h(NCheckbox, {
          checked: rowData.saveTableTitle,
          onUpdateChecked: (val: boolean) => {
            rowData.saveTableTitle = val;
          }
        });
      }
    },
    {
      title: '存储地址',
      key: 'storageAddress',
      width: 380,
      render: (rowData: DataStorageItem, rowIndex: number) => {
        return renderStorageAddress(rowData, rowIndex, parentRecord);
      }
    }
  ];
}

// ==================== 展开行渲染 ====================

/** 展开行渲染函数 */
/**
 * 展开行渲染 - 显示数据存储子表格

 * naive-ui NDataTable expandable.expandedRowRender 签名: (data: { key, row }) => VNode
 * 注意：不能返回函数，必须直接返回 VNode，否则子表格为空。
 */
function expandedRowRender({ row: record }: { key: any; row: FormFieldItem }) {
  // 初始化数据存储（确保有默认值）
  if (!record.dataStorage || !(record.dataStorage instanceof Array)) {
    record.dataStorage = [createEmptyDataStorage()];
  }

  return h(NDataTable, {
    columns: getDataStorageColumns(record),
    data: record.dataStorage,
    pagination: false,
    size: 'small',
    border: true,
    rowKey: (_row: any, index: number) => index,
    style: { margin: '0' }
  });
}

/** 创建空的数据存储配置 */
function createEmptyDataStorage(): DataStorageItem {
  return {
    stepId: '',
    stepFormId: '',
    stepFormFieldId: '',
    formList: [],
    formFieldList: [],
    operator: '',
    valType: '',
    fixedValOne: '',
    fixedValTwo: '',
    cellValOne: '',
    cellValTwo: '',
    storageValType: 'text',
    rewrite: false,
    storageAddress: '',
    saveTableTitle: false,
    fieldColumns: [{ fieldId: undefined, column: '', storageValType: 'text' }]
  };
}

// ==================== 表单列表表格列定义 ====================

const formColumnList = [
  {
    title: '#',
    width: 60,
    key: 'serial',
    render: (_rowData: any, rowIndex: number) => rowIndex + 1
  },
  {
    title: '表单名称',
    key: 'formName',
    width: 150,
    render: (rowData: FormListItem) => {
      return h(NInput, {
        value: rowData.formName,
        onUpdateValue: (val: string) => {
          rowData.formName = val;
          syncFormListToParent();
        }
      });
    }
  },
  {
    title: '版本',
    key: 'formVersion',
    width: 100,
    render: (rowData: FormListItem) => {
      if (Number(rowData.type) === 1) {
        const versionOptions = formVersionList[rowData.formId] || [];
        return h(NSelect, {
          style: { width: '65%' },
          size: 'small',
          options: versionOptions,
          value: rowData.formVersion,
          onUpdateValue: (val: string) => changeFormVersion(rowData.formId, val)
        });
      }
      return rowData.formVersion || '-';
    }
  },
  {
    title: '共享步骤',
    key: 'shareStepName',
    width: 120
  },
  {
    title: '默认表单',
    key: 'defaultForm',
    width: 400,

    className: 'col-default-form',
    render: (rowData: FormListItem) => {
      return h(
        'div',
        {
          style: {
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            whiteSpace: 'normal',
            gap: '4px'
          }
        },
        [
          h(
            NCheckbox,
            {
              checked: rowData.defaultForm,
              name: 'defaultForm',
              onUpdateChecked: (val: boolean) => setDefaultForm(rowData.formId, val, rowData.type)
            },
            { default: () => '默认表单 ' }
          ),
          h(
            NCheckbox,
            {
              checked: rowData.hide,
              name: 'hideForm',
              onUpdateChecked: (val: boolean) => setHideForm(rowData.formId, val)
            },
            { default: () => '不显示表单 ' }
          ),
          h(
            NCheckbox,
            {
              checked: rowData.hideFormBorder,
              name: 'hideFormBorder',
              onUpdateChecked: (val: boolean) => setHideFormBorder(rowData.formId, val)
            },
            { default: () => '已办查看表单，无边框' }
          )
        ]
      );
    }
  },
  {
    title: '操作',
    key: 'action',
    width: 250,
    render: (rowData: FormListItem) => {
      const actions = [];

      actions.push(
        h(
          'a',
          {
            name: 'deleteForm',
            style: { marginRight: '8px', cursor: 'pointer' },
            onClick: () => removeForm(rowData.formId)
          },
          '移除'
        )
      );

      // 【根治】不再依赖本地 allFormEditFlag（reloadPage 后会重置为 {}）
      // 只要有 formId 就允许编辑，避免保存后按钮消失。
      // 后端权限拦截由 openFormDesigner 自己处理。
      // 【20261109-chenweihua】只有 type=1（普通业务表单）才有"编辑/预览/重新加载"：
      // 超级表单（type=6）与在线文档模板（type=2+documentType）不是 formDesign 的表单，
      // 点"编辑"跳表单设计器必然打不开，属于误导入口。
      if (rowData.formId && Number(rowData.type) === 1) {
        actions.push(
          h(
            'a',
            {
              name: 'editForm',
              style: { marginRight: '8px', cursor: 'pointer' },
              onClick: () => editForm(rowData)
            },
            '编辑'
          )
        );
      }

      // 【20261109-chenweihua】超级表单给一个"查看实例"入口（打开超级表单详情页），
      // 免得用户想确认绑的是哪个实例时无处可看。
      if (Number(rowData.type) === Number(FORM_TYPE_SUPER_FORM) && rowData.superFormInstanceId) {
        actions.push(
          h(
            'a',
            {
              name: 'viewSuperForm',
              style: { marginRight: '8px', cursor: 'pointer' },
              onClick: () => {
                window.open(`/super-form-instance/detail?id=${rowData.superFormInstanceId}`, '_blank');
              }
            },
            '查看实例'
          )
        );
      }

      // 【根治】用 Number() 兼容 type 字段（后端可能反序列化为 number/string）
      if (Number(rowData.type) === 1) {
        actions.push(
          h(
            'a',
            {
              name: 'viewForm',
              style: { marginRight: '8px', cursor: 'pointer' },
              onClick: () => previewForm(rowData)
            },
            '预览'
          )
        );

        actions.push(
          h(
            'a',
            {
              name: 'reLoadFomrFields',
              style: { cursor: 'pointer' },
              // 行上的 row-props 也挂了 A 分支，不拦住冒泡这里会触发两次（type=7 表现为两次请求）
              onClick: (e: MouseEvent) => {
                e.stopPropagation();
                reloadFormFields(rowData);
              }
            },
            '重新加载表单组件'
          )
        );
      }

      // 【20261112】oa-office（type=7）的组件也来自文档本身：docx 里增删了内容控件后，
      // 配置页必须能重新拉一次组件清单，否则字段权限表会一直停在旧的那几项。
      // 之前只在 type===1 时渲染这个入口，oa-office 行连点都点不到。
      if (Number(rowData.type) === Number(FORM_TYPE_OA_OFFICE)) {
        actions.push(
          h(
            'a',
            {
              name: 'reLoadFomrFields',
              style: { cursor: 'pointer' },
              onClick: (e: MouseEvent) => {
                e.stopPropagation();
                reloadFormFields(rowData);
              }
            },
            '重新加载表单组件'
          )
        );
      }

      return h('span', {}, actions);
    }
  }
];

// ==================== 表单字段列表表格列定义 ====================

/**
 * 20261111-chenweihua：当前字段表格是否展示 oa-office（type=7）的字段权限。
 *
 * <p>oa-office 的字段来自文档内容控件，没有"必填/只读/保密/隐藏"这些 formDesign 属性，
 * 只保留业务真正需要的 可写/可见/可复制 三列；用 defaultType 判断是因为它跟随
 * 当前聚焦的表单项（formRowClick / syncDefaultFormFieldsToColumnData 都会维护）。</p>
 */
const isOaOfficeFieldTable = computed(() => Number(defaultType.value) === Number(FORM_TYPE_OA_OFFICE));

/** oa-office 字段权限的三种开关（顺序即表格列顺序） */
const OA_OFFICE_FLAGS: { key: 'writable' | 'visible' | 'copyable'; label: string }[] = [
  { key: 'writable', label: '可写' },
  { key: 'visible', label: '可见' },
  { key: 'copyable', label: '可复制' }
];

/** 权限开关取值：未配置（老数据）按 true 处理，和运行时桥接层"无配置 = 全开"一致 */
function isOaOfficeFlagOn(record: FormFieldItem, key: 'writable' | 'visible' | 'copyable'): boolean {
  return record[key] !== false;
}

/** 渲染一个 oa-office 权限开关；修改后主动通知父组件，否则保存时拿到旧值 */
function renderOaOfficeFlag(record: FormFieldItem, key: 'writable' | 'visible' | 'copyable') {
  return h(NCheckbox, {
    checked: isOaOfficeFlagOn(record, key),
    'onUpdate:checked': (val: boolean) => {
      record[key] = val;
      syncFormListToParent();
      // 三开关只在本地改是不够的：运行时桥接层读的是 oa_quire_field_perm，不落库等于没配
      schedulePersistOaOfficeFieldPerms();
    }
  });
}

/** 权限落库去抖句柄：勾选是高频操作，逐次请求会把后端打满 */
let oaOfficePermTimer: ReturnType<typeof setTimeout> | null = null;

/** 字段表格此刻正在展示的那条 oa-office 表单项 */
function focusedOaOfficeItem(): FormListItem | undefined {
  const list = formListData.value.filter(f => Number(f.type) === Number(FORM_TYPE_OA_OFFICE));
  if (!list.length) return undefined;
  // 多张 oa-office 表单时不能退到 list[0]，否则三开关会写到别人的文档上；只有一张时无歧义
  return list.find(f => f.formId === activeFormId.value) || (list.length === 1 ? list[0] : undefined);
}

/**
 * 把三开关写进 oa_quire_field_perm。
 *
 * <p>运行时桥接层 `GET /{fileId}/field-permissions` 只读这张表，且后端按
 * (file_id, definition_id, proc_version, step_id) 精确匹配、没有回退分支。
 * 设计器里勾得再仔细，不落库的话流程详情里也全是可写——"看起来配了、其实没生效"
 * 是最难被发现的一类缺陷，所以开关一改就落库，而不是等步骤保存。</p>
 */
async function persistOaOfficeFieldPerms(): Promise<void> {
  const item = focusedOaOfficeItem();
  const fileId = String(item?.fileId ?? '').trim();
  const stepId = String(props.curStepId || '').trim();
  // 没绑文档 / 没选步骤时没有可落库的键；拿空 stepId 写进去只会变成没人读的孤儿行
  if (!item || !fileId || !stepId) return;
  const fields = (item.fields || [])
    .filter(f => f.componentId)
    .map(f => ({
      componentId: String(f.componentId),
      label: f.fieldName,
      writable: isOaOfficeFlagOn(f, 'writable'),
      visible: isOaOfficeFlagOn(f, 'visible'),
      copyable: isOaOfficeFlagOn(f, 'copyable')
    }));
  if (!fields.length) return;
  try {
    await saveOaQuireFieldPermissions(fileId, {
      // 运行时 detail 页传的 definitionId 就是 modelId（fe_wf_process_definition.definition_id 是空串），
      // 两边必须同一个键，否则写进去的行永远匹配不上
      definitionId: String(props.modelid || ''),
      procVersion: Number(props.procVersion) || 1,
      modelKey: '',
      stepId,
      fields
    });
  } catch (err) {
    // 权限落库失败不能拦住配置：表单本身的绑定与字段仍以步骤配置为准
    console.warn('[oaq] 字段权限落库失败，本次仅在本地生效', fileId, stepId, err);
  }
}

/** 去抖落库：连续勾选只发最后一次，避免每点一下打一次接口 */
function schedulePersistOaOfficeFieldPerms(): void {
  if (!isOaOfficeFieldTable.value) return;
  if (oaOfficePermTimer) clearTimeout(oaOfficePermTimer);
  oaOfficePermTimer = setTimeout(() => {
    oaOfficePermTimer = null;
    persistOaOfficeFieldPerms().catch(() => undefined);
  }, 600);
}

/** oa-office 专属列：只展示字段名 + 三个权限开关 */
const oaOfficeFieldListColumns = [
  {
    title: '#',
    key: 'serial',
    width: 50,
    render: (_rowData: any, rowIndex: number) => rowIndex + 1
  },
  {
    title: '字段名称',
    key: 'fieldName',
    width: 320
  },
  ...OA_OFFICE_FLAGS.map(({ key, label }) => ({
    title: label,
    key,
    width: 100,
    render: (rowData: FormFieldItem) => renderOaOfficeFlag(rowData, key)
  }))
];

const normalFieldListColumns = [
  {
    title: '#',
    key: 'serial',
    width: 50,
    render: (_rowData: any, rowIndex: number) => rowIndex + 1
  },
  {
    title: '字段名称',
    key: 'fieldName',
    width: 120
  },
  {
    title: '属性设置',
    key: 'attriSet',
    width: 700,
    render: (rowData: FormFieldItem) => {
      return renderAttriSet(rowData);
    }
  },
  {
    title: '设置链接',
    key: 'link',
    width: 100,
    render: (rowData: FormFieldItem) => {
      if (rowData.fieldType !== 'dynamic') {
        return h('div', {}, [
          h(
            'a',
            {
              style: { marginRight: '8px', cursor: 'pointer' },
              onClick: () => setAttriLink(rowData.fieldId, rowData.link)
            },
            '设置'
          ),
          h(
            'a',
            {
              style: { marginLeft: '5px', cursor: 'pointer' },
              onClick: () => clearAttriLink(rowData.fieldId)
            },
            '清除'
          )
        ]);
      }
      return null;
    }
  },
  {
    title: '初始数据来源',
    key: 'initDataSource',
    width: 680,
    render: (rowData: FormFieldItem, rowIndex: number) => {
      return renderInitDataSource(rowData, rowIndex);
    }
  },
  {
    title: '数据存储',
    key: 'dataStorage',
    width: 100,
    render: (rowData: FormFieldItem) => {
      return h(
        'span',
        {
          style: { cursor: 'pointer', color: '#18a058' },
          onClick: () => dataStorageChild(rowData)
        },
        '设置'
      );
    }
  },

  // naive-ui 的 NDataTable 需要一个 type:'expand' 列才会渲染 "+" 按钮并触发 expandable.expandedRowRender
  {
    type: 'expand',
    width: 40,
    renderExpand: () => null,
    expandable: () => true
  }
];

// ==================== 渲染函数 ====================

/**
 * 字段表格列：oa-office 走三开关列，其余表单沿用存量属性列。
 * 用 computed 而不是在每列里判断，保证 oa-office 行不会出现"设置链接/数据来源"等无关入口。
 * 显式标 any[]：两套列结构的 render 签名不同，交给 NDataTable 的 TableColumns 收口。
 */
const formFieldListColumns = computed<any[]>(() =>
  isOaOfficeFieldTable.value ? oaOfficeFieldListColumns : normalFieldListColumns
);

/**
 * 顶部"全选"三开关的状态：全选 / 半选 / 未选。
 * 行数据可能来自老配置（没有这三项），统一按 true 处理，与 isOaOfficeFlagOn 保持一致。
 */
const oaOfficeAllFlags = computed(() => {
  const rows = formColumnData.value ?? [];
  return OA_OFFICE_FLAGS.map(({ key, label }) => {
    const onCount = rows.filter(r => isOaOfficeFlagOn(r, key)).length;
    return {
      key,
      label,
      checked: rows.length > 0 && onCount === rows.length,
      indeterminate: onCount > 0 && onCount < rows.length
    };
  });
});

/** 顶部全选：把某个开关一次性写到当前文档的所有组件上 */
function toggleAllOaOfficeFlag(key: 'writable' | 'visible' | 'copyable', val: boolean) {
  formColumnData.value.forEach(record => {
    record[key] = val;
  });
  syncFormListToParent();
  // 全选是一次性改一批，同样要落库，否则"全选只读"在运行时毫无作用
  schedulePersistOaOfficeFieldPerms();
}

/** 渲染属性设置列 */
function renderAttriSet(record: FormFieldItem) {
  const elements: any[] = [];

  if (record.fieldType !== 'dynamic') {
    const radioValue = `${record.fieldId}#${record.attriSet}`;

    elements.push(
      h(
        NRadioGroup,
        {
          value: radioValue,
          size: 'small',
          onUpdateValue: (val: string) => {
            const [fieldId, attri] = val.split('#');
            setFormFieldAttri(fieldId, attri);
          }
        },
        {
          default: () => [
            h(NRadio, { value: `${record.fieldId}#not` }, { default: () => '无' }),
            h('span', { class: 'form-mgmt-color-cell' }, [
              h(NColorPicker, {
                size: 'small',
                value: record.notColor,
                showAlpha: true,
                presets: predefineColors,
                renderLabel: () => '',
                onUpdateValue: (color: string) => {
                  record.notColor = color;
                }
              })
            ]),
            h(NRadio, { value: `${record.fieldId}#required` }, { default: () => '必填' }),
            h('span', { class: 'form-mgmt-color-cell' }, [
              h(NColorPicker, {
                size: 'small',
                value: record.requiredColor,
                showAlpha: true,
                presets: predefineColors,
                renderLabel: () => '',
                onUpdateValue: (color: string) => {
                  record.requiredColor = color;
                }
              })
            ]),
            h(NRadio, { value: `${record.fieldId}#readOnly` }, { default: () => '只读' }),
            h('span', { class: 'form-mgmt-color-cell' }, [
              h(NColorPicker, {
                size: 'small',
                value: record.readOnlyColor,
                showAlpha: true,
                presets: predefineColors,
                renderLabel: () => '',
                onUpdateValue: (color: string) => {
                  record.readOnlyColor = color;
                }
              })
            ]),
            h(NRadio, { value: `${record.fieldId}#secret` }, { default: () => '保密' }),
            h(NRadio, { value: `${record.fieldId}#hidden` }, { default: () => '隐藏' })
          ]
        }
      )
    );

    // 头部字段颜色选择器：紧跟在「列内容标记」后面
    elements.push(
      h('span', { class: 'form-mgmt-color-cell' }, [
        h(NColorPicker, {
          size: 'small',
          value: record.headColor,
          showAlpha: true,
          presets: predefineColors,
          renderLabel: () => '',
          onUpdateValue: (color: string) => {
            record.headColor = color;
          }
        })
      ])
    );

    // 字段摘要 checkbox
    elements.push(
      h(
        NCheckbox,
        {
          checked: record.abstract,
          onUpdateChecked: (val: boolean) => {
            record.abstract = val;
          }
        },
        { default: () => '字段摘要' }
      )
    );

    // 字段摘要颜色选择器
    elements.push(
      h('span', { class: 'form-mgmt-color-cell' }, [
        h(NColorPicker, {
          size: 'small',
          value: record.abstractColor,
          showAlpha: true,
          presets: predefineColors,
          renderLabel: () => '',
          onUpdateValue: (color: string) => {
            record.abstractColor = color;
          }
        })
      ])
    );
  } else {
    const radioValue = `${record.fieldId}#${record.attriSet}`;

    elements.push(
      h(
        NRadioGroup,
        {
          value: radioValue,
          size: 'small',
          onUpdateValue: (val: string) => {
            const [fieldId, attri] = val.split('#');
            setFormFieldAttri(fieldId, attri);
          }
        },
        {
          default: () => [
            h(NRadio, { value: `${record.fieldId}#addDelRow` }, { default: () => '可增删任意行' }),
            h(NRadio, { value: `${record.fieldId}#delSelfRow` }, { default: () => '仅可增删本人行' }),
            h(NRadio, { value: `${record.fieldId}#readOnlyRow` }, { default: () => '仅只读' })
          ]
        }
      )
    );
  }

  return h('div', { class: 'form-mgmt-attri-row' }, elements);
}

/** 渲染初始数据来源列 */
function renderInitDataSource(record: FormFieldItem, index: number) {
  if (record.fieldType === 'upload') {
    return renderUploadDataSource(record, index);
  }
  return renderNormalDataSource(record, index);
}

/** 渲染普通字段数据来源 */
function renderNormalDataSource(record: FormFieldItem, index: number) {
  const elements: any[] = [];
  const dataSource = record.dataSource || {};

  elements.push(h('span', { style: { marginRight: '8px' } }, '默认值：'));

  elements.push(
    h(NSelect, {
      style: { width: '120px', marginRight: '8px' },
      size: 'small',
      placeholder: '选择值类型',
      clearable: true,
      options: record.fieldType === 'dynamic' ? dynamicDataSourceValueTypes.value : dataSourceValueTypes.value,
      value: dataSource.valType,
      onUpdateValue: (val: string) => changeFormDataSourceValueTypes(record.fieldId, val, index)
    })
  );

  if (dataSource.valType === 'fixedVal') {
    elements.push(
      h(NInput, {
        style: { width: '340px', marginRight: '8px' },
        size: 'small',
        placeholder: '输入固定值',
        value: dataSource.fixedVal || '',
        onUpdateValue: (val: string) => {
          if (!record.dataSource) record.dataSource = {};
          record.dataSource.fixedVal = val;
        }
      })
    );
    elements.push(
      h(
        NPopover,
        { trigger: 'hover' },
        {
          trigger: () => h(NIcon, { component: HelpCircleOutline, style: { color: '#08c', cursor: 'pointer' } }),
          default: () => [
            h('p', {}, '时间范围示例：["12:00:00","18:00:00"]'),
            h('p', {}, '日期范围示例：["1999/01/01","1999/08/01"]'),
            h('p', {}, '日期时间范围示例：["1999/01/01 12:00:00","1999/08/0118:00:00"]')
          ]
        }
      )
    );
  }

  if (dataSource.valType === 'cellVal') {
    elements.push(
      h(NInput, {
        style: { width: '340px', marginRight: '8px' },
        size: 'small',
        placeholder: '表格ID+sheet名称+单元格',
        value: dataSource.cellVal || '',
        onUpdateValue: (val: string) => {
          if (!record.dataSource) record.dataSource = {};
          record.dataSource.cellVal = val;
        },
        onKeyup: (e: KeyboardEvent) => getFieldExcelName(e, 'cellVal', dataSource.cellVal || '', index)
      })
    );
    elements.push(
      h(
        NPopover,
        { trigger: 'hover' },
        {
          trigger: () => h(NIcon, { component: HelpCircleOutline, style: { color: '#08c', cursor: 'pointer' } }),
          default: () => [
            h('p', {}, '示例：考勤统计表.xlsx.F000020!软件部员工考勤!C2'),
            h('p', {}, '格式：[表格名称].[表格ID]![sheet名称]![单元格]'),
            h('p', {}, '备注：写入表格ID加!，系统自动获取表格ID对应的表格名称')
          ]
        }
      )
    );
  }

  if (dataSource.valType === 'database') {
    elements.push(
      h(NInput, {
        style: { width: '340px', marginRight: '8px' },
        size: 'small',
        readonly: true,
        placeholder: '选择业务及步骤',
        value: dataSource.database?.name || '',
        onClick: () => showDataBase(index, record, 'defaultValue')
      })
    );
  }

  if (dataSource.valType === 'column') {
    elements.push(
      h(NInput, {
        style: { width: '340px', marginRight: '8px' },
        size: 'small',
        readonly: true,
        placeholder: '表格ID+sheet名称+列名',
        value: dataSource.column || '',
        onClick: () => showPocssModal(index, record, 'column')
      })
    );

    elements.push(
      h(
        NPopover,
        { trigger: 'hover' },
        {
          trigger: () =>
            h(NIcon, { component: HelpCircleOutline, style: { marginLeft: '5px', fontSize: '14px', color: '#08c' } }),
          default: () => [
            h('p', {}, '无筛选条件示例：考勤统计表.xlsx.F000020!软件部员工考勤!C2:E5'),
            h('p', {}, '有筛选条件示例：考勤统计表.xlsx.F000020!软件部员工考勤!C2:E5!C#in[11,13]:E#nin[333]'),
            h(
              'p',
              {},
              '格式：[表格名称].[表格ID]![sheet名称]![开始列号:结束列号]![数据列]#[运算符][运算值1,运算值2,...]:[数据列]#[运算符][运算值1,运算值2,...]'
            ),
            h('p', {}, '备注：1、写入表格ID加!，系统自动获取表格ID对应的表格名称'),
            h('p', {}, '2、运算符：in(包含),nin(不包含)'),
            h('p', {}, '3、多个筛选条件用英文冒号隔开'),
            h('p', {}, '4、多个运算值用英文逗号隔开')
          ]
        }
      )
    );

    elements.push(
      h('span', { style: { display: 'inline', cursor: 'pointer' } }, [
        h(NIcon, {
          component: CheckmarkCircleOutline,
          style: { marginLeft: '5px', color: '#18a058' },
          onClick: () => validateColumnVal(dataSource.column)
        })
      ])
    );
  }

  if (dataSource.valType === 'formComponent') {
    elements.push(
      h(NSelect, {
        style: { width: '120px', marginRight: '8px' },
        size: 'small',
        placeholder: '选择步骤',
        clearable: true,
        options: stepFormFieldDataSourceList.stepList,
        value: dataSource.stepId,
        onUpdateValue: (val: string) => changeDataSourceStep(val, index, false)
      })
    );
    elements.push(
      h(NSelect, {
        style: { width: '120px', marginRight: '8px' },
        size: 'small',
        placeholder: '选择表单',
        clearable: true,
        options: stepFormFieldDataSourceList.formList,
        value: dataSource.formId,
        onUpdateValue: (val: string) => {
          if (!record.dataSource) record.dataSource = {};
          record.dataSource.formId = val;
        }
      })
    );
    elements.push(
      h(NSelect, {
        style: { width: '100px', marginRight: '8px' },
        size: 'small',
        placeholder: '选择组件',
        clearable: true,
        options: stepFormFieldDataSourceList.formFieldList,
        value: dataSource.formFieldId,
        onUpdateValue: (val: string) => {
          if (!record.dataSource) record.dataSource = {};
          record.dataSource.formFieldId = val;
        }
      })
    );
  }

  if (dataSource.valType === 'sql') {
    elements.push(h('span', { style: { marginRight: '8px' } }, '设置连接：'));
    elements.push(
      h(NInput, {
        style: { width: '200px', marginRight: '8px' },
        size: 'small',
        readonly: true,
        placeholder: '点击设置',
        value: dataSource.databaseConnectionConfig?.database || '',
        onClick: () => showConfigModal(index, record)
      })
    );
    elements.push(
      h(NInput, {
        style: { width: '340px', marginRight: '8px' },
        size: 'small',
        placeholder: '输入sql语句',
        value: dataSource.sql || '',
        onUpdateValue: (val: string) => {
          if (!record.dataSource) record.dataSource = {};
          record.dataSource.sql = val;
        }
      })
    );
  }

  if (dataSource.valType === 'Interface') {
    elements.push(
      h(NInput, {
        style: { width: '340px', marginRight: '8px' },
        size: 'small',
        placeholder: '输入接口值',
        value: dataSource.Interface || '',
        onUpdateValue: (val: string) => {
          if (!record.dataSource) record.dataSource = {};
          record.dataSource.Interface = val;
        }
      })
    );
  }

  if (dataSource.valType && dataSource.valType !== 'not') {
    elements.push(
      h(
        NPopconfirm,
        {
          onPositiveClick: () => changeFormDataSourceValueTypes(record.fieldId, 'not', index)
        },
        {
          trigger: () =>
            h(NIcon, {
              component: RemoveCircleOutline,
              style: { color: 'red', cursor: 'pointer', marginLeft: '5px' }
            }),
          default: () => '确认要清空表达式吗？'
        }
      )
    );
  }

  elements.push(h('br'));

  if (['radio', 'checkbox', 'select', 'cascader', 'tree'].includes(record.fieldType)) {
    // 只有「数据项」存在时才需要换行；br 会自然把"数据项"放到下一行
  } else {
    // 没有数据项时，把上面的 br 弹出（不要多余空行）
    elements.pop();
  }

  if (['radio', 'checkbox', 'select', 'cascader', 'tree'].includes(record.fieldType)) {
    elements.push(h('span', { style: { marginRight: '8px', marginTop: '5px', display: 'inline-block' } }, '数据项：'));
    elements.push(
      h(NInput, {
        style: { width: '340px', marginTop: '5px' },
        size: 'small',
        readonly: true,
        placeholder: '选择数据项',
        value: record.dicData || '',
        onClick: () => showPocssModal(index, record, 'dicData')
      })
    );

    elements.push(
      h(
        NPopover,
        { trigger: 'hover' },
        {
          trigger: () =>
            h(NIcon, { component: HelpCircleOutline, style: { marginLeft: '5px', fontSize: '14px', color: '#08c' } }),
          default: () => [
            h('p', {}, '无筛选条件示例：考勤统计表.xlsx.F000020!软件部员工考勤!C2:E5'),
            h('p', {}, '有筛选条件示例：考勤统计表.xlsx.F000020!软件部员工考勤!C2:E5!C#in[11,13]:E#nin[333]'),
            h(
              'p',
              {},
              '格式：[表格名称].[表格ID]![sheet名称]![开始列号:结束列号]![数据列]#[运算符][运算值1,运算值2,...]:[数据列]#[运算符][运算值1,运算值2,...]'
            ),
            h('p', {}, '备注：1、写入表格ID加!，系统自动获取表格ID对应的表格名称'),
            h('p', {}, '2、运算符：in(包含),nin(不包含)'),
            h('p', {}, '3、多个筛选条件用英文冒号隔开'),
            h('p', {}, '4、多个运算值用英文逗号隔开')
          ]
        }
      )
    );

    elements.push(
      h('span', { style: { display: 'inline', cursor: 'pointer' } }, [
        h(NIcon, {
          component: CheckmarkCircleOutline,
          style: { marginLeft: '5px', color: '#18a058' },
          onClick: () => validateColumnVal(record.dicData)
        })
      ])
    );

    elements.push(
      h(
        NPopconfirm,
        {
          onPositiveClick: () => clearFormFieldDicData(index, record)
        },
        {
          trigger: () =>
            h(NIcon, {
              component: RemoveCircleOutline,
              style: { marginLeft: '5px', color: 'red', cursor: 'pointer' }
            }),
          default: () => '确认要清空表达式吗？'
        }
      )
    );
  }

  return h('div', { class: 'form-mgmt-init-data-source' }, elements);
}

/** 渲染上传字段数据来源 */
function renderUploadDataSource(record: FormFieldItem, index: number) {
  const attach = record.attach || { storageTag: { name: '' }, chooseTag: { name: '' } };

  return h('div', { style: { lineHeight: '28px' } }, [
    h('span', { style: { marginRight: '8px' } }, '存储标签：'),
    h(NInput, {
      style: { width: '340px', marginRight: '8px' },
      size: 'small',
      readonly: true,
      placeholder: '设置附件的存储标签',
      value: attach.storageTag?.name || '',
      onClick: () => showAttachStorageTag(index, record, 'storageTag')
    }),
    h('br'),
    h('span', { style: { marginRight: '8px', marginTop: '5px', display: 'inline-block' } }, '默认值标签：'),
    h(NInput, {
      style: { width: '340px', marginTop: '5px' },
      size: 'small',
      readonly: true,
      placeholder: '设置附件的默认值标签',
      value: attach.chooseTag?.name || '',
      onClick: () => showAttachStorageTag(index, record, 'chooseTag')
    })
  ]);
}

/** 渲染存储条件列 */
function renderStorageOperator(record: DataStorageItem, rowIndex: number, parentRecord: FormFieldItem) {
  const elements: any[] = [];

  elements.push(h('span', {}, '当 '));

  elements.push(
    h(NSelect, {
      placeholder: '选择业务步骤',
      style: { width: '100px', marginLeft: '10px' },
      size: 'small',
      options: stepFormFieldDataSourceList.stepList,
      value: record.stepId,
      clearable: true,
      onUpdateValue: (val: string) => changeDataStorageStep(val, parentRecord, rowIndex, 1)
    })
  );

  elements.push(h('span', {}, ' 的 '));

  elements.push(
    h(NSelect, {
      placeholder: '选择表单',
      style: { width: '120px', marginLeft: '10px' },
      size: 'small',
      options: record.formList || [],
      value: record.stepFormId,
      clearable: true,
      onUpdateValue: (val: string) => changeDataStorageStepForm(record.stepId, val, parentRecord, rowIndex, 1)
    })
  );

  elements.push(h('span', {}, ' 的 '));

  elements.push(
    h(NSelect, {
      placeholder: '选择组件',
      style: { width: '100px', marginLeft: '10px' },
      size: 'small',
      options: record.formFieldList || [],
      value: record.stepFormFieldId,
      clearable: true,
      onUpdateValue: (val: string) => {
        record.stepFormFieldId = val;
      }
    })
  );

  elements.push(h('span', {}, ' 的值 '));

  elements.push(
    h(NSelect, {
      placeholder: '选择运算符',
      style: { width: '100px', marginLeft: '10px' },
      size: 'small',
      options: operators.value,
      value: record.operator,
      clearable: true,
      onUpdateValue: (val: string) => {
        record.operator = val;
      }
    })
  );

  elements.push(
    h(NSelect, {
      placeholder: '选择值类型',
      style: { width: '120px' },
      size: 'small',
      options: dataStorageValueTypes.value,
      value: record.valType,
      clearable: true,
      onUpdateValue: (val: string) => {
        record.valType = val;
      }
    })
  );

  if (record.operator === 'BETWEEN' && record.valType) {
    elements.push(h('span', { style: { marginLeft: '10px' } }, ' 值1：'));

    if (record.valType === 'fixedVal') {
      elements.push(
        h(NInput, {
          placeholder: '输入固定值',
          style: { width: '220px' },
          size: 'small',
          value: record.fixedValOne || '',
          onUpdateValue: (val: string) => {
            record.fixedValOne = val;
          }
        })
      );

      elements.push(
        h(
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () => h(NIcon, { component: HelpCircleOutline, style: { fontSize: '14px', color: '#08c' } }),
            default: () => [
              h('p', {}, '日期格式：yyyy-MM-dd（2020-05-20）'),
              h('p', {}, '日期时间格式(时)：yyyy-MM-dd HH（2020-05-20 14）'),
              h('p', {}, '日期时间格式(时分)：yyyy-MM-dd HH:mm（2020-05-20 14:05）'),
              h('p', {}, '日期时间格式(时分秒)：yyyy-MM-dd HH:mm:ss（2020-05-20 14:05:25）')
            ]
          }
        )
      );
    }

    if (record.valType === 'cellVal') {
      elements.push(
        h(NInput, {
          placeholder: '表格ID+sheet名称+单元格',
          style: { width: '220px' },
          size: 'small',
          value: record.cellValOne || '',
          onUpdateValue: (val: string) => {
            record.cellValOne = val;
          },
          onKeyup: (e: KeyboardEvent) =>
            getFieldDataStorageExcelName(e, record.cellValOne || '', parentRecord, rowIndex, 'cellValOne')
        })
      );

      elements.push(
        h('span', { style: { display: 'inline' } }, [
          h(NIcon, {
            component: CheckmarkCircleOutline,
            style: { marginLeft: '5px', cursor: 'pointer', color: '#18a058' },
            onClick: () => validateCellVal(record.cellValOne)
          })
        ])
      );
    }

    if (record.valType === 'formComponent') {
      elements.push(
        h(NSelect, {
          placeholder: '选择步骤',
          style: { width: '120px' },
          size: 'small',
          options: stepFormFieldDataSourceList.stepList,
          value: record.stepIdOne || '',
          clearable: true,
          onUpdateValue: (val: string) => changeDataStorageStep(val, parentRecord, rowIndex, 2)
        })
      );
      elements.push(
        h(NSelect, {
          placeholder: '选择表单',
          style: { width: '120px' },
          size: 'small',
          options: record.formOneList || [],
          value: record.formIdOne || '',
          clearable: true,
          onUpdateValue: (val: string) => changeDataStorageStepForm(record.stepIdOne, val, parentRecord, rowIndex, 2)
        })
      );
      elements.push(
        h(NSelect, {
          placeholder: '选择组件',
          style: { width: '100px' },
          size: 'small',
          options: record.formFieldOneList || [],
          value: record.formFieldIdOne || '',
          clearable: true,
          onUpdateValue: (val: string) => {
            record.formFieldIdOne = val;
          }
        })
      );
    }

    elements.push(h('br'));
    elements.push(h('span', { style: { marginLeft: '60px' } }, ' 与 值2：'));

    if (record.valType === 'fixedVal') {
      elements.push(
        h(NInput, {
          placeholder: '输入固定值',
          style: { width: '220px', marginTop: '5px' },
          size: 'small',
          value: record.fixedValTwo || '',
          onUpdateValue: (val: string) => {
            record.fixedValTwo = val;
          }
        })
      );

      elements.push(
        h(
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () => h(NIcon, { component: HelpCircleOutline, style: { fontSize: '14px', color: '#08c' } }),
            default: () => [
              h('p', {}, '日期格式：yyyy-MM-dd（2020-05-20）'),
              h('p', {}, '日期时间格式(时)：yyyy-MM-dd HH（2020-05-20 14）'),
              h('p', {}, '日期时间格式(时分)：yyyy-MM-dd HH:mm（2020-05-20 14:05）'),
              h('p', {}, '日期时间格式(时分秒)：yyyy-MM-dd HH:mm:ss（2020-05-20 14:05:25）')
            ]
          }
        )
      );
    }

    if (record.valType === 'cellVal') {
      elements.push(
        h(NInput, {
          placeholder: '表格ID+sheet名称+单元格',
          style: { width: '220px', marginTop: '5px' },
          size: 'small',
          value: record.cellValTwo || '',
          onUpdateValue: (val: string) => {
            record.cellValTwo = val;
          },
          onKeyup: (e: KeyboardEvent) =>
            getFieldDataStorageExcelName(e, record.cellValTwo || '', parentRecord, rowIndex, 'cellValTwo')
        })
      );

      elements.push(
        h('span', { style: { display: 'inline' } }, [
          h(NIcon, {
            component: CheckmarkCircleOutline,
            style: { marginLeft: '5px', cursor: 'pointer', color: '#18a058' },
            onClick: () => validateCellVal(record.cellValTwo)
          })
        ])
      );
    }

    if (record.valType === 'formComponent') {
      elements.push(
        h(NSelect, {
          placeholder: '选择步骤',
          style: { width: '120px', marginTop: '3px' },
          size: 'small',
          options: stepFormFieldDataSourceList.stepList,
          value: record.stepIdTwo || '',
          clearable: true,
          onUpdateValue: (val: string) => changeDataStorageStep(val, parentRecord, rowIndex, 3)
        })
      );
      elements.push(
        h(NSelect, {
          placeholder: '选择表单',
          style: { width: '120px' },
          size: 'small',
          options: record.formTwoList || [],
          value: record.formIdTwo || '',
          clearable: true,
          onUpdateValue: (val: string) => changeDataStorageStepForm(record.stepIdTwo, val, parentRecord, rowIndex, 3)
        })
      );
      elements.push(
        h(NSelect, {
          placeholder: '选择组件',
          style: { width: '100px' },
          size: 'small',
          options: record.formFieldTwoList || [],
          value: record.formFieldIdTwo || '',
          clearable: true,
          onUpdateValue: (val: string) => {
            record.formFieldIdTwo = val;
          }
        })
      );
    }

    elements.push(h('span', { style: { marginLeft: '5px' } }, ' 之间 '));
  } else if (record.valType) {
    if (record.valType === 'fixedVal') {
      elements.push(
        h(NInput, {
          placeholder: '输入固定值',
          style: { width: '220px', marginLeft: '10px' },
          size: 'small',
          value: record.fixedValOne || '',
          onUpdateValue: (val: string) => {
            record.fixedValOne = val;
          }
        })
      );

      elements.push(
        h(
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () => h(NIcon, { component: HelpCircleOutline, style: { fontSize: '14px', color: '#08c' } }),
            default: () => [
              h('p', {}, '日期格式：yyyy-MM-dd（2020-05-20）'),
              h('p', {}, '日期时间格式(时)：yyyy-MM-dd HH（2020-05-20 14）'),
              h('p', {}, '日期时间格式(时分)：yyyy-MM-dd HH:mm（2020-05-20 14:05）'),
              h('p', {}, '日期时间格式(时分秒)：yyyy-MM-dd HH:mm:ss（2020-05-20 14:05:25）')
            ]
          }
        )
      );
    }

    if (record.valType === 'cellVal') {
      elements.push(
        h(NInput, {
          placeholder: '表格ID+sheet名称+单元格',
          style: { width: '220px', marginLeft: '10px' },
          size: 'small',
          value: record.cellValOne || '',
          onUpdateValue: (val: string) => {
            record.cellValOne = val;
          },
          onKeyup: (e: KeyboardEvent) =>
            getFieldDataStorageExcelName(e, record.cellValOne || '', parentRecord, rowIndex, 'cellValOne')
        })
      );

      elements.push(
        h('span', { style: { display: 'inline' } }, [
          h(NIcon, {
            component: CheckmarkCircleOutline,
            style: { marginLeft: '5px', cursor: 'pointer', color: '#18a058' },
            onClick: () => validateCellVal(record.cellValOne)
          })
        ])
      );
    }

    if (record.valType === 'formComponent') {
      elements.push(
        h(NSelect, {
          placeholder: '选择步骤',
          style: { width: '120px', marginLeft: '10px' },
          size: 'small',
          options: stepFormFieldDataSourceList.stepList,
          value: record.stepIdOne || '',
          clearable: true,
          onUpdateValue: (val: string) => changeDataStorageStep(val, parentRecord, rowIndex, 2)
        })
      );
      elements.push(
        h(NSelect, {
          placeholder: '选择表单',
          style: { width: '120px' },
          size: 'small',
          options: record.formOneList || [],
          value: record.formIdOne || '',
          clearable: true,
          onUpdateValue: (val: string) => changeDataStorageStepForm(record.stepIdOne, val, parentRecord, rowIndex, 2)
        })
      );
      elements.push(
        h(NSelect, {
          placeholder: '选择组件',
          style: { width: '100px' },
          size: 'small',
          options: record.formFieldOneList || [],
          value: record.formFieldIdOne || '',
          clearable: true,
          onUpdateValue: (val: string) => {
            record.formFieldIdOne = val;
          }
        })
      );
    }
  }

  if (parentRecord.fieldType === 'dynamic') {
    elements.push(h('br'));
    elements.push(h('span', { style: { marginTop: '10px', display: 'inline-block' } }, '设置子表单组件与列的关系'));
    elements.push(h('br'));

    record.fieldColumns.forEach((col, colIdx) => {
      elements.push(h('span', {}, ' 将 '));

      elements.push(
        h(NSelect, {
          placeholder: '选择子表单组件',
          style: { width: '200px', paddingTop: '5px' },
          size: 'small',
          options: dynamicChildrens.value,
          value: col.fieldId,
          clearable: true,
          onUpdateValue: (val: string) => {
            col.fieldId = val;
            changeDynamicCol();
          }
        })
      );

      elements.push(h('span', {}, ' 的数据存储到 '));

      elements.push(
        h(NInput, {
          placeholder: '列名',
          style: { width: '50px', paddingTop: '5px' },
          size: 'small',
          value: col.column,
          onUpdateValue: (val: string) => {
            col.column = val;
            changeDynamicCol();
          }
        })
      );

      elements.push(h('span', {}, ' 列 '));

      elements.push(
        h(
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () => h(NIcon, { component: HelpCircleOutline, style: { fontSize: '14px', color: '#08c' } }),
            default: () => h('p', {}, '列名是指excel文件中的具体列名，如：A、B、C等')
          }
        )
      );

      elements.push(
        h(
          'span',
          {
            style: { marginLeft: '5px', cursor: 'pointer', color: '#1890ff' },
            onClick: () => copyChangeDynamicCol(record.fieldColumns, colIdx)
          },
          '+'
        )
      );

      if (record.fieldColumns.length > 1) {
        elements.push(
          h(
            'span',
            {
              style: { marginLeft: '5px', cursor: 'pointer', color: 'red' },
              onClick: () => deleteChangeDynamicCol(record.fieldColumns, colIdx)
            },
            '-'
          )
        );
      }

      elements.push(h('br'));
    });
  }

  return h('div', { style: { lineHeight: '28px' } }, elements);
}

/** 渲染存储类型列 */
function renderStorageType(record: DataStorageItem, rowIndex: number, parentRecord: FormFieldItem) {
  if (parentRecord.fieldType === 'dynamic') {
    return h('div', { style: { paddingTop: '12px' } }, [
      h('br'),
      ...record.fieldColumns.map((col, colIndex) => [
        h(NSelect, {
          key: `${rowIndex}-${colIndex}`,
          placeholder: '选择存储类型',
          style: { width: '100px', marginTop: '5px' },
          size: 'small',
          options: storageValTypeList.value,
          value: col.storageValType,
          onUpdateValue: (val: string) => {
            col.storageValType = val;
          }
        }),
        h('br', { key: `br-${rowIndex}-${colIndex}` })
      ])
    ]);
  }

  return h(NSelect, {
    placeholder: '选择存储类型',
    style: { width: '100px' },
    size: 'small',
    options: storageValTypeList.value,
    value: record.storageValType,
    onUpdateValue: (val: string) => {
      record.storageValType = val;
    }
  });
}

/** 渲染存储地址列 */
function renderStorageAddress(record: DataStorageItem, rowIndex: number, parentRecord: FormFieldItem) {
  const elements: any[] = [];

  const placeholder =
    parentRecord.fieldType === 'dynamic' ? '表格ID+sheet名称+开始行号' : '表格ID+sheet名称+列名+开始行号';

  const parentIndex = formColumnData.value.findIndex(f => f.fieldId === parentRecord.fieldId);

  elements.push(
    h(NInput, {
      placeholder,
      style: { width: '270px' },
      size: 'small',
      value: record.storageAddress || '',
      onUpdateValue: (val: string) => {
        record.storageAddress = val;
      },
      onKeyup: (e: KeyboardEvent) =>
        getFieldDataStorageExcelName(e, record.storageAddress || '', parentRecord, rowIndex, 'storageAddress')
    })
  );

  elements.push(
    h(
      NPopover,
      { trigger: 'hover' },
      {
        trigger: () => h(NIcon, { component: HelpCircleOutline, style: { color: '#08c', cursor: 'pointer' } }),
        default: () => {
          if (parentRecord.fieldType === 'dynamic') {
            return [
              h('p', {}, '示例：考勤统计表.xlsx.F000020!软件部员工考勤!2'),
              h('p', {}, '格式：[文件名].[文件ID]![sheet]![开始行]')
            ];
          }
          return [
            h('p', {}, '示例：考勤统计表.xlsx.F000020!软件部员工考勤!C!2'),
            h('p', {}, '格式：[文件名].[文件ID]![sheet]![指定列]![开始行]')
          ];
        }
      }
    )
  );

  elements.push(
    h(NIcon, {
      component: AddCircleOutline,
      style: { marginLeft: '5px', cursor: 'pointer' },
      onClick: () => copyFormDataStorage(parentIndex)
    })
  );

  if (parentRecord.dataStorage && parentRecord.dataStorage.length > 1) {
    elements.push(
      h(NIcon, {
        component: RemoveCircleOutline,
        style: { marginLeft: '5px', color: 'red', cursor: 'pointer' },
        onClick: () => deleteFormDataStorage(parentIndex, rowIndex)
      })
    );
  }

  return h('div', {}, elements);
}

// ==================== 方法定义 ====================

// 【修复】Vue 3 <script setup> 编译器会把模板里 setup 暴露的 ref 静态 unwrap，
// 因此事件回调中写 `shareStepObj.value = val` 会被错误地编译为
// `shareStepObj.value.value = val`（先 unwrap 一次再 .value），运行时
// shareStepObj.value 是 null 时就会抛 "Cannot set properties of null"。
// 改用具名函数后，编译器只在模板里访问一次 ref，函数体内是纯 JS。
function onShareStepUpdate(val: any) {
  shareStepObj.value = val;
  selectShareFormStep();
}

function selectShareFormStep() {
  // ============================================================================
  // 【共享步骤下拉的处理函数】
  //
  // 产品语义（与 ProductOwner 2026-07-15 ）：
  //   "共享其他步骤的表单"是把源步骤的每张表单**整张快照**成本步骤的新表单，
  //   追加到本步骤现有的表单集合里；表单与表单之间是独立个体，不做字段去重 / 合并。
  //   共有四种情形：
  //     · N=0, M=0 ：本步骤和源步骤都没表单 → 共享前后都是 0 张，no-op；
  //     · N>0, M=0 ：源步骤没表单 → 共享 0 张，本步骤维持 N 张，no-op；
  //     · N=0, M>0 ：本步骤原本空 → 共享源 M 张进来，本步骤变 M 张；
  //     · N>0, M>0 ：本步骤原 defaultForm 保持不变，源 M 张全部 defaultForm=false
  //                    追加到本步骤表单集合末尾，本步骤变 N+M 张。
  //
  //   默认表单"只能有一个"规则 + 优先级（按用户描述重排）：
  //     ① 本步骤当前已经有 defaultForm=true 的表单 → 共享后的默认表单依然是它（源表单一律 false）；
  //     ② 本步骤当前没有默认，但源步骤有 defaultForm=true 的表单 → 沿用源那张的 defaultForm=true；
  //     ③ 本步骤当前没有默认，源步骤也没有 defaultForm=true 的表单 → 把**第一张**源表单
  //        设为 defaultForm=true（约定俗成的兜底）。
  //   以上优先级链保证"默认表单只能有一个"严格成立 —— 不论走哪一档，结果里都恰好
  //   出现一张 defaultForm=true 的表单（或全 0 张即双方都没表单）。
  //
  //   共享的是"配置快照"不是运行时数据引用 —— 源步骤后续修改不会回灌。
  //   源步骤的 formList / form 配置 / fields 不会被修改（不改原步骤的配置）。
  //   本步骤用户在下方"组件属性设置"里的任何编辑只影响本步骤自己的字段副本
  //   （"单独的设置以本地为准"）。
  //
  // 实现策略：
  //   ① 取源表单列表 shareFormList；M=0 → no-op 直接 return（共享 0 张）；
  //   ② 决定本步骤原表单里有没有 defaultForm=true 的，区分走 ①/②/③ 哪一档；
  //   ③ 对源步骤的每一张表单做"整张深拷贝"（formId 改名加 shareStepId 前缀以避免
  //      与本步骤原 formId 撞车；fields 整体复制，字段内的 dicData / dataSource.column
  //      这些引用源步骤上下文的属性置空）；
  //   ④ 按 ② 算出的目标 defaultForm 表单，给每张克隆决定 defaultForm；
  //   ⑤ push 到 formListData；
  //   ⑥ "组件属性设置"切到本次新出现的默认表单（若新增了默认），让用户立即看到；
  //   ⑦ 同步给父组件。
  //
  // 【关于 __share_ref_*】selectShareFormStep 不再写入这种引用记录；但 syncFormListToParent
  //   里的【保存契约】注释明确：已持久化的历史 __share_ref_* 记录必须保留 / 不被剥离。
  // ============================================================================
  if (!shareStepObj.value) return;

  // 由于 NSelect 上加了 labelInValue，update:value 收到的是 {value, label} 对象（或兜底字符串）。
  const obj = shareStepObj.value;
  const shareStepId = typeof obj === 'string' ? obj : obj?.value || obj?.key;
  // 优先用 labelInValue 自带的 label，缺失时反查 shareFormStepList
  const shareStepName =
    obj?.label || (props.shareFormStepList || []).find((s: any) => (s.value || s.key) === shareStepId)?.label;

  // ============================================================================
  // 【Bug A 修复 2026-07-15】拦截"自己共享给自己"。
  // 父组件 ProcessDefSet.setShareFormStepList 已经在当前步骤的 option 上加了
  // disabled=true（UI 拦截点击），但 Naive UI 的 disabled 仅渲染层拦截，
  // 不会阻止 update:value 回调触发 —— 键盘导航、命令式赋值、屏幕阅读器等
  // 路径仍可绕过 disabled 选中"自己"。
  // 若发生，会把本步骤的表单克隆成自己的克隆副本，formId 变成
  // `share_<curStepId>_<origFormId>`，触发以下两类后果：
  //   1. 数据自循环：克隆后的 formId 在切换步骤 → 切回 时被 watch formConfig 识别
  //      为 formList 里的新条目，但 shareStepId === curStepId，会让"组件属性设置"
  //      显示快照字段，UI 上看起来像"步骤自我复制了表单"，极难排查；
  //   2. 后续保存路径里 shareStepId 自引用导致 ProcessDefSet 序列化时
  //      形成 step → form → shareStepId → step 的环，潜在 NPE。
  // 这里加防御性早 return：shareStepId 与 curStepId 相等 → 直接拒绝。
  // ============================================================================
  if (shareStepId && props.curStepId && shareStepId === props.curStepId) {
    console.warn(
      `[FormManagementPanel] 拒绝"自己共享给自己": shareStepId=${shareStepId} === curStepId=${props.curStepId}`
    );
    // 清掉下拉选中，避免给用户视觉误导；下拉回到 placeholder
    shareStepObj.value = null;
    return;
  }

  const shareStepData = props.allFlowNodeData?.[shareStepId];
  if (!shareStepData) {
    console.warn('[FormManagementPanel] 共享步骤数据不存在:', shareStepId);
    return;
  }

  const shareFormList = shareStepData.form?.formList || [];

  // ① 边界 M=0：源步骤没表单 → 按用户要求"共享 0 好了，最后是 N 个表单"。
  //    本步骤维持 N 张不变，整段函数等于 no-op。
  if (shareFormList.length === 0) {
    console.warn(`[FormManagementPanel] 步骤 ${shareStepName} 尚未配置表单，共享 0 张；本步骤表单数量不变`);
    return;
  }

  // ② 默认表单决策 —— 关键是"本步骤是否已有 defaultForm=true"，
  //    不再是"本步骤 N 是否为 0"。即使 N=0 但本步骤里碰巧有 defaultForm=true，
  //    也走 ① 档；即使 N>0 但本步骤都没设 defaultForm，也走 ②/③ 档。
  const localHasDefault = formListData.value.some(f => Boolean(f.defaultForm));

  // 把源步骤的 defaultForm 标记捋一遍（可能多张 true，按产品要求取**第一张**当作本步骤默认）
  const sourceDefaultFormId = shareFormList.find(f => Boolean(f.defaultForm))?.formId;

  // 算出来：本轮被 push 的表单里哪张应该 defaultForm=true
  //   ① 档（localHasDefault）→ 全 false（默认还是本步骤原那张）
  //   ② 档（无本地默认 + 源有默认）→ sourceDefaultFormId 那张 true
  //   ③ 档（无本地默认 + 源也无默认）→ 源第一张 true
  let targetDefaultFormIdInShare: string | null = null;
  if (!localHasDefault) {
    targetDefaultFormIdInShare = sourceDefaultFormId || shareFormList[0]?.formId || null;
  }

  // ③/④/⑤ 把源步骤的每一张表单整张快照成本步骤的新表单，逐张 push 到 formListData。
  //    幂等约束（2026-07-15 新增）：同一源步骤下同一张源表单，**不能**被重复共享。
  //    之前 sharedRef 已写入过同 (shareStepId, origFormId) 的话直接跳过本轮 push。
  //    - 历史快照 / 新快照都按 (shareStepId, origFormId) 唯一键识别；本步骤原表单
  //      不是从源 share 进来的（没有 shareStepId 标记），天然不会被命中。
  //    - 这样默认表单决策对"全部已共享"的极端情形也有兜底：
  //      本轮 0 新增 → 不会触发 defaultForm 切换，保留本步骤原本/上一次的默认。
  const existingShareKeys = new Set<string>();
  for (const f of formListData.value) {
    if (f && f.shareStepId != null && f.shareStepId === shareStepId && f.shareOnlyRef !== true) {
      // 只用 formId 中的"原源 formId"（去掉 share_<sourceStepId>_ 前缀）作 key 后缀
      const originFormId = String(f.formId || '').replace(`share_${shareStepId}_`, '');
      if (originFormId && originFormId !== String(f.formId || '')) {
        existingShareKeys.add(originFormId);
      }
    }
  }

  const addedForms: any[] = [];
  let newDefaultForm: any = null;
  // ============================================================================
  // 【Bug E 修复 2026-07-15】本轮内部源 formList 重名防御。
  //
  // 背景：上面 existingShareKeys 只拦截"已经存在于 formListData 的同 (源步骤, 源 formId)"，
  // 但**本轮源 shareFormList 内部**如果有两张以上表单的 formId 撞车（数据脏、源步骤
  // 历史遗留），下面这串赋值会出问题：
  //   1. cloned.formId 都被拼成同一个 `share_<stepId>_<origFormId>`，push 进 formListData
  //      后 formId 重复 → NTreeSelect / 表格用 formId 作 key 会渲染错位；
  //   2. targetDefaultFormIdInShare 只命中第一张 → 第二张本应是默认也被吞掉；
  //   3. fields 整张深拷贝各走各的还好，但 formListData 里的"两条同 formId"会让
  //      syncFormListToParent emit 后父组件 watch 进来按 formId 去重时丢一张。
  //
  // 这里在循环体顶部加一层"本轮已分配的 origFormId"集合，遇到重复直接跳过 + 警告，
  // 不让其污染 formListData。同时把 existingShareKeys 合并进来作为同一闸门：
  // 一旦本轮处理过，下一张即便源数据再 dirty 也不会重复入列。
  // ============================================================================
  for (const shareForm of shareFormList) {
    if (!shareForm) continue;
    const origFormId = String(shareForm.formId ?? '');
    if (!origFormId) continue;

    // 闸门（合并"历史已共享 + 本轮已分配"）：任一命中即跳过
    if (existingShareKeys.has(origFormId)) {
      // 区分两种情况给不同日志：本轮内重名 vs 与历史冲突
      const isRoundDuplicate = addedForms.some(f => f.formId === `share_${shareStepId}_${origFormId}`);
      console.warn(
        `[FormManagementPanel] 跳过源步骤 ${shareStepName} 的表单 formId=${origFormId}：${
          isRoundDuplicate ? '本轮源 formList 内部 formId 重复，按幂等处理' : '该 (源步骤, formId) 已共享过'
        }`
      );
      continue;
    }

    // 深拷贝整张表单：fields 内部会指向源 fields 对象，必须完全独立才能"本步骤编辑不回写源"。
    const cloned: any = JSON.parse(JSON.stringify(shareForm));

    // formId 改名加 shareStepId 前缀，避免和本步骤已有 formId 撞车导致去重/覆盖
    cloned.formId = `share_${shareStepId}_${shareForm.formId}`;
    cloned.shareStepId = shareStepId;
    cloned.shareStepName = shareStepName;
    cloned.shareOnlyRef = false;

    // 默认表单处理（按上述 ①/②/③ 档决定）：
    //   ① 档 → 一律 false；
    //   ②/③ 档 → 仅 targetDefaultFormIdInShare 那张为 true（对应源 defaultForm / 源第一张）。
    cloned.defaultForm =
      targetDefaultFormIdInShare != null && cloned.formId === `share_${shareStepId}_${targetDefaultFormIdInShare}`;

    // 清掉 fields 里引用源步骤上下文的属性
    if (Array.isArray(cloned.fields)) {
      for (const field of cloned.fields) {
        if (!field) continue;
        field.dicData = '';
        if (field.dataSource?.valType === 'column') {
          field.dataSource = { ...field.dataSource, valType: 'not', column: '' };
        }
      }
    }

    formListData.value.push(cloned);
    addedForms.push(cloned);
    if (cloned.defaultForm) newDefaultForm = cloned;
    // 锁住：同一 shareStepId 下即便后续本轮内部重名（理论不会）也按幂等处理
    existingShareKeys.add(origFormId);
  }

  // ⑥ "组件属性设置"切到本次新出现的默认表单（若有），让用户立刻看到。
  //    若是 ① 档（localHasDefault=true），没有 newDefaultForm，保留原本视图不动。
  //    全部已共享过（addedForms 为空）也不切换视图，保留上一次的默认。
  if (newDefaultForm) {
    activeFormId.value = newDefaultForm.formId;
    formColumnData.value = newDefaultForm.fields || [];
    defaultType.value = Number(newDefaultForm.type) || 1;
  } else if (addedForms.length > 0) {
    // 新增了非默认表单：切到最后一张新增，给用户可见反馈
    const last = addedForms[addedForms.length - 1];
    activeFormId.value = last.formId;
    formColumnData.value = last.fields || [];
    defaultType.value = Number(last.type) || 1;
  }

  // 20261022-chenweihua-这里必须与上面的 if/else 链分开写。
  // 上一轮删 console.log 时把「全部已共享过 → 静默 no-op」那个 else if 分支整段删掉了，
  // 却把结尾的 `else` 留了下来，语法上它会吃掉下面这个独立 if，
  // 于是条件完全相同的第三分支变成死代码 —— 新共享的表单再也同步不到父组件。
  if (addedForms.length > 0) {
    syncFormListToParent();
  }
}

/**
 * 把 NTreeSelect 的当前 selected keys 同步到 formListData 中 source=current 的子集。
 * 适用于"删除某项""新增某项"场景：values 是 NTreeSelect 当前的 selected 列表。
 *  - 保留 formListData 中所有 source≠current 的项（互斥对方）不动；
 *  - 对 source=current 的项，重建为 values 中包含的项：
 *    · values 中的 formId 已存在于 formListData：保留（只刷 source 标记）
 *    · values 中的 formId 不存在：新增（仅当非"删除/清空"操作）
 *    · formListData 中 source=current 但 values 中没有：删除
 *
 * 注意：删除（values 减少）和清空（values 为空）都要走这条路，
 * 因此不能"values 为空就 return"——否则删除最后一项目后 formListData 还在，UI 看似"没删"。
 */
async function syncFormListFromSelected(values: any[], currentSource: 'custom' | 'one', otherSource: 'custom' | 'one') {
  // 互斥检查：values 非空且 formListData 中已有 source=otherSource 的项，提示并拒绝。
  // 注意：source 缺省时按 'custom' 处理（兼容历史数据）。
  if (Array.isArray(values) && values.length > 0) {
    const otherLen = formListData.value.filter(
      f => ((f.source || 'custom') as 'custom' | 'one') === otherSource
    ).length;
    if (otherLen > 0) {
      const currentLabel = currentSource === 'one' ? '单表单模式' : '自定义表单（多表单模式）';
      const otherLabel = otherSource === 'one' ? '单表单模式' : '自定义表单（多表单模式）';
      console.warn(
        `[FormMgmt][syncFormListFromSelected] 互斥冲突: 已在【${otherLabel}】中绑定 ${otherLen} 个表单，无法在【${currentLabel}】中再绑定，请先移除对方表单`
      );
      window.$message?.warning(
        `【${currentLabel}】与【${otherLabel}】只能二选一，请先在【${otherLabel}】中移除已绑定的表单`
      );
      // 把 NTreeSelect 的 selected 重置回去（基于当前 formListData 中 source=current 的项）
      // 父组件 :value 重新计算后，NTreeSelect 会取消刚才的"勾选"。
      // 用 nextTick 包一下，确保 NTreeSelect 在下一个 tick 重新渲染时按新 :value 显示，
      // 避免它内部残留用户刚才的勾选状态造成"看似绑上了"的错觉。
      syncSelectedToFormList();
      await nextTick();
      syncSelectedToFormList();
      return;
    }
  }

  // 解析 values 中所有 formId
  const newFormIds = new Set<string>();
  const newFormInfoMap: Record<string, { formVersion: string; formName: string }> = {};
  if (Array.isArray(values)) {
    for (const frm of values) {
      const fprops = String(frm).split('.');
      if (fprops.length >= 3) {
        const formId = fprops[0];
        newFormIds.add(formId);
        newFormInfoMap[formId] = {
          formVersion: fprops[1],
          formName: fprops[2]
        };
      }
    }
  }

  // 1) 保留 source≠current 的项；source=current 的项重过滤
  // 【20261109-chenweihua】这里必须按「类型」而不是「source」来分拣：
  //   表单树选择器（NTreeSelect）只管理 type=1 的表单项。超级表单（type=6）、
  //   在线文档模板（type=2 + documentType）不是树选择器的东西，
  //   若按 source 一刀切重建 formListData，用户绑完超级表单再去动一下表单树，
  //   超级表单项就会被静默冲掉（formId 不在树选中值里 ⇒ 判定为"删除"）。
  //   所以：type≠1 的项一律原样保留，只对 type=1 的项做「按 source 互斥」重建。
  const nonTreeItems = formListData.value.filter(f => Number(f.type) !== 1);
  const treeItems = formListData.value.filter(f => Number(f.type) === 1);
  const others = treeItems.filter(f => ((f.source || 'custom') as 'custom' | 'one') !== currentSource);

  // 2) 从 formListData 中保留 source=current 且在 newFormIds 中的项；其他删
  const keptCurrent = treeItems.filter(f => {
    const fSource = (f.source || 'custom') as 'custom' | 'one';
    return fSource === currentSource && newFormIds.has(f.formId);
  });
  const keptCurrentFormIds = new Set(keptCurrent.map(f => f.formId));

  // 3) 把 keptCurrent 中所有项的 source 字段刷成 currentSource（修复历史未标 source 的）
  for (const f of keptCurrent) {
    f.source = currentSource;
  }

  // 4) values 中新增的 formId（即不在 keptCurrentFormIds 中）：push 到 formListData
  const newlyAdded: FormListItem[] = [];
  for (const formId of newFormIds) {
    if (keptCurrentFormIds.has(formId)) continue;
    const info = newFormInfoMap[formId];
    if (!info) continue;
    const formInfo: FormListItem = {
      formId,
      formVersion: info.formVersion,
      formName: info.formName,
      type: 1,
      defaultForm: false,
      hide: false,
      shareStepId: '',
      shareStepName: '',
      fields: [],
      source: currentSource
    };
    newlyAdded.push(formInfo);
  }

  formListData.value = [...others, ...keptCurrent, ...nonTreeItems, ...newlyAdded];

  // 【关键修复】立刻同步 NTreeSelect :value（selectedfrmopts/selectedOnefrmopts）。
  // 否则在 await getFormFieldData() 完成前，NTreeSelect 内部状态已是新 values，
  // 但 :value 还是旧的，naive-ui 会按 :value 回退显示，造成"绑定多个只显示一个"的假象。
  syncSelectedToFormList();

  // 5) 异步加载新加项的字段
  for (const f of newlyAdded) {
    allFormEditFlag[`${f.formId}-${f.formVersion}`] = true;
    await getFormFieldData(f.formId, f.formVersion);
  }

  // 6) 字段加载后再次同步视图（防止 getFormFieldData 过程触发的 watch 覆盖视图状态）
  syncSelectedToFormList();

  // 7) 同步到父组件
  initDefaultForm();
  syncFormListToParent();
}

/** 自定义表单（多表单模式）选择器的变更处理函数。 */
async function addForm(values: any[]) {
  await syncFormListFromSelected(values || [], 'custom', 'one');
}

/** 单表单模式选择器的变更处理函数。 */
async function addOneForm(values: any[]) {
  await syncFormListFromSelected(values || [], 'one', 'custom');
}

/**
 * 把当前 formListData 同步到 allFlowNodeData 当前步骤的 form.formList 中。
 * 这样 ProcessDefSet.handleSave 在序列化 nodeData.form 时能拿到最新的表单列表，
 * 同时切换步骤时 setShareFormStepList 也能正确判断"该步骤是否有表单"。
 *
 * ============================================================================
 * 【Bug F 修复 2026-07-15】懒更新 + 引用短路。
 *
 * 修复前：
 *   nodeData.form.formList = JSON.parse(JSON.stringify(list));
 * 每次调用都走全量深拷贝 —— 共享流程里 selectShareFormStep 会拉源步骤的全部表单
 * （type=1 PC 表单的 fields 数组动辄 30-100 项，且每个 field 含 dicData/options
 * 等嵌套对象），一次 JSON 深拷贝在 V8 里大约 1-3ms / 100 项，10 张表单规模下
 * 单次切换就 10-30ms；用户频繁切换步骤 / 频繁保存时累计可观。
 *
 * 更糟的是：因为父组件 ProcessDefSet.updateFormManagementConfigs 在拿到子组件
 * emit 的 formConfig 后会 Object.assign 到 curFlowNodeData.form / nodeData.form，
 * 这本身又是一次深拷贝。也就是说子组件 → 父组件这一条路径上会跑**两次**深拷贝：
 *   ① syncFormListToAllFlowNodeData（子组件内）
 *   ② Object.assign(nodeData.form, JSON.parse(JSON.stringify(config)))（父组件）
 * 等于无谓的 2 倍成本。
 *
 * 修复策略：
 *   1. 内容指纹（轻量）：把每条 formList 项的 formId + formVersion + fields.length
 *      拼成一个稳定字符串，作为"本次同步的快照指纹"。
 *   2. 缓存上次写入指纹（闭包变量），相同指纹直接 return，不写、不触发下游。
 *   3. 引用短路：如果 nodeData.form.formList 已经是同一份引用（极端情况），也直接 return。
 *   4. 写时仍做深拷贝 —— 父组件后续会在 curFlowNodeData 上做 Object.assign，
 *      不深拷贝会让子组件本地 formListData 与父组件视图共享引用，改一处动两处。
 *
 * 失败兜底：指纹碰撞（极低概率）的代价是父组件少拿到一次新数据，watch 会发现
 * 引用变化做下一次的浅对比兜底 —— 不会破坏功能正确性，仅可能多一次深拷贝。
 * ============================================================================
 */
let _lastSyncFingerprint: string | null = null;
function syncFormListToAllFlowNodeData(list: FormListItem[]) {
  if (!props.curStepId || !props.allFlowNodeData) return;
  const nodeData = props.allFlowNodeData[props.curStepId];
  if (!nodeData) return;
  if (!nodeData.form) nodeData.form = {};

  // ① 计算轻量指纹：避免对大 fields 数组逐项 stringify，仅用 formId/formVersion/fields.length 三元组
  const fingerprint = Array.isArray(list)
    ? list
        .map(f => `${f?.formId ?? ''}|${f?.formVersion ?? ''}|${Array.isArray(f?.fields) ? f.fields.length : -1}`)
        .join('#')
    : '';
  if (fingerprint === _lastSyncFingerprint && nodeData.form.formList) {
    // 指纹一致 + 目标已存在 → 整次同步 no-op
    return;
  }
  _lastSyncFingerprint = fingerprint;

  // ② 引用短路：极端情况（同一引用对象）也跳过深拷贝
  if (nodeData.form.formList === list) {
    return;
  }

  // ③ 写时深拷贝：保留子/父组件独立引用
  nodeData.form.formList = JSON.parse(JSON.stringify(list));
}

function formOpen(type: number) {
  emit('openFormSelector', type);
}

function addDocument() {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

/**

 * 调用后端 /admin/formDesign/getFormFields 接口，
 * 把字段信息写入当前表单的 fields 数组，并刷新 formColumnData 用于字段列表渲染。
 *
 * 字段兼容处理：后端字段使用 camelCase 命名（fieldId/fieldName/fieldType/...），
 * 这里做最低限度的字段归一化，确保字段表格能正常显示。
 *
 * @param formId       真正去后端拉字段的表单ID（超级表单传它绑定的主表单ID）
 * @param formVersion  表单版本（仅用于日志/兼容，后端按 formId 取最新版本）
 * @param targetFormId 字段写回 formListData 中的哪一项；默认就是 formId。
 *                     超级表单项的 formId 是 `sf_<实例id>`，与主表单ID 不同，必须显式指定。
 */
async function getFormFieldData(formId: string, formVersion: string, targetFormId?: string) {
  try {
    const res: any = await getFormFields(formId);
    // 20260706-陈伟华-修复：axios-retry 在多次重试失败后会 resolve 一个伪对象
    //   { data: null, error: { message: 'Request failed with status code 500' }, response: {...} }
    //   而不是 reject。这里必须识别并把它当成错误抛回，否则会把"接口 500"误判成"成功但字段为 0"，
    //   表里整个字段表被覆盖为空。
    if (res && typeof res === 'object' && !Array.isArray(res) && res.error && (res.error.message || res.error.code)) {
      throw new Error(`[axios-resolved-error] ${res.error.message || JSON.stringify(res.error)}`);
    }

    // request 包装层可能直接返回 data 或保留 code/data 包装，兼容多种响应结构
    const root = res?.data ?? res;
    let rawList: any[] = [];
    if (Array.isArray(root)) {
      rawList = root;
    } else if (Array.isArray(root?.data)) {
      rawList = root.data;
    } else if (root && typeof root === 'object') {
      // 兼容 res.data = { rows: [...] } / { records: [...] } / { list: [...] } / { items: [...] } / { fields: [...] } 等
      const list = root.rows ?? root.records ?? root.list ?? root.items ?? root.fields ?? null;
      if (Array.isArray(list)) {
        rawList = list;
      } else if (Array.isArray(root.data)) {
        rawList = root.data;
      }
    }

    // 归一化字段结构
    const normalized: FormFieldItem[] = rawList.map((f: any) => normalizeFormField(f));

    // 将字段写入对应的 formList 条目（超级表单：targetFormId 是 sf_xxx，formId 是主表单ID）
    const target = formListData.value.find(item => item.formId === (targetFormId || formId));
    if (target) {
      target.fields = normalized;
    }

    // 【修复 bug】无论 defaultForm 状态如何，都先写入 target.fields，
    // 然后总是把字段同步到 formColumnData.value。
    // 【关键修复】之前仅在 target.defaultForm=true 时才同步到 formColumnData，
    // 导致点非默认表单行时下方"组件属性设置"字段表格不刷新（用户体感：点击无效）。
    //
    // 【修复】之前还限制 type===1 才同步，导致点 type=5（表格）等行也被忽略。
    // 现在只要表单在 formListData 里，就同步到 formColumnData —— 字段为空也照样切。
    //
    // 【关键修复 - 切换表单时保留用户已做的字段配置】
    // 之前 `formColumnData.value = normalized` 创建了一个新数组，与 target.fields 指向不同引用，
    // 后续编辑 formColumnData 上的字段属性（如 attriSet、dataSource 等）不会反映到 target.fields，
    // 切到别的表单再切回来时会被后端原始数据覆盖，导致"切换不同行时前面配置丢失"。
    // 现在改为始终复用 target.fields 引用，所有修改天然双向同步。
    //
    // 【注意】activeFormId 不在这里赋值 —— 仅由 formRowClick（点击行）/ setDefaultForm（切默认表单）
    // 显式设置，避免 syncFormListFromSelected 循环加载多个新加项时被覆盖成"最后加的那个"。
    // 【20261110-chenweihua 修复异步抢占】
    // 这个请求是异步的，返回时用户可能已经点了另一行表单。若此时无条件把 target.fields
    // 写进 formColumnData，下方字段表格就会被「上一张表单」的字段覆盖（用户体感：点 A 再点 B，
    // 表格最后显示 A 的字段，且编辑会写到 A 上）。
    // 规则：只有「字段表格当前聚焦的就是这张表单」或「还没有任何聚焦项（首次加载）」时才同步视图。
    // 注意 target.fields 本身一定要写（上面已写），缓存的字段数据与「当前看哪张」是两件事。
    if (target && (!activeFormId.value || activeFormId.value === target.formId)) {
      formColumnData.value = target.fields;
      defaultType.value = Number(target.type) || 1;
    }
  } catch (err) {
    // 静默：字段加载失败时下方表格保持上一次的内容即可，不打断用户操作
    console.error('[getFormFieldData] formId=', formId, 'err=', err);
  }
}

/**
 * 将后端返回的字段数据归一化为 FormFieldItem
 */
function normalizeFormField(f: any): FormFieldItem {
  return {
    fieldId: f.fieldId ?? f.id ?? f.key ?? '',
    fieldName: f.fieldName ?? f.label ?? f.name ?? '',
    fieldType: f.fieldType ?? f.type ?? 'input',
    parentId: f.parentId ?? f.pid ?? '',
    attriSet: f.attriSet ?? 'not',
    dataSource: f.dataSource ?? { valType: 'not' },
    link: f.link ?? {},
    dataStorage: Array.isArray(f.dataStorage) ? f.dataStorage : [],
    dicData: f.dicData ?? '',
    attach: f.attach ?? { storageTag: { name: '' }, chooseTag: { name: '' } },
    abstract: Boolean(f.abstract),
    headField: Boolean(f.headField),
    headColor: f.headColor ?? '',
    abstractColor: f.abstractColor ?? '',
    notColor: f.notColor ?? '',
    requiredColor: f.requiredColor ?? '',
    readOnlyColor: f.readOnlyColor ?? '',
    ...f
  } as FormFieldItem;
}

function initDefaultForm() {
  const hasDefault = formListData.value.some(f => f.defaultForm);

  if (!hasDefault && formListData.value.length > 0) {
    // 【关键修复】优先选第一个 type=1（表单）的表单作为默认表单。
    // 之前直接选 formListData[0]，如果第一个是 type=5（表格）则 syncDefaultFormFieldsToColumnData
    // 会找不到 defaultForm && type===1 的项，下方"组件属性设置"区域拿不到字段。
    // 【20261109-chenweihua】超级表单（type=6）也是可用的默认表单，
    // 优先于表格/文档这类「无字段」的表单 —— 绑了超级表单就应当默认显示它。
    // 20261111-chenweihua：oa-office（type=7）同样有字段（来自文档内容控件），一并纳入兜底。
    const defaultTarget = pickFieldForm(formListData.value) || formListData.value[0];
    defaultTarget.defaultForm = true;
  }

  // 【修复 bug】字段表格（formColumnData）需要根据 defaultForm 重新刷新：
  //   getFormFieldData 在添加表单时只是写入 target.fields，不会自动提升为 formColumnData
  //   （因为添加那一刻 defaultForm 还没被设为 true），所以需要在 defaultForm 状态稳定后
  //   主动把 defaultForm 对应的 fields 加载到 formColumnData 中。
  syncDefaultFormFieldsToColumnData();

  syncFormListToParent();
}

/**
 * 给"字段表格没内容可展示"的场景挑一张兜底表单。
 *
 * <p>优先级：常规表单（type=1）→ 超级表单（type=6，字段来自主表单）→
 * oa-office（type=7，字段来自文档内容控件）。都没有则返回 undefined，由调用方退回第一项。</p>
 */
function pickFieldForm(list: FormListItem[]): FormListItem | undefined {
  return (
    list.find(f => Number(f.type) === 1) ||
    list.find(f => Number(f.type) === Number(FORM_TYPE_SUPER_FORM)) ||
    list.find(f => Number(f.type) === Number(FORM_TYPE_OA_OFFICE))
  );
}

/**
 * 为"字段不在 formDesign 里"的表单补拉字段：超级表单（主表单）与 oa-office（文档内容控件）。
 *
 * <p>两个 loader 内部都有去重标记，主表单/文档确实没有字段时不会被 deep watch 反复触发。</p>
 */
function maybeLoadExtraFields(focusForm: FormListItem | undefined) {
  if (!focusForm) return;
  const hasFields = Array.isArray(focusForm.fields) && focusForm.fields.length > 0;
  if (hasFields) return;
  if (Number(focusForm.type) === Number(FORM_TYPE_SUPER_FORM)) {
    loadSuperFormFields(focusForm);
  } else if (Number(focusForm.type) === Number(FORM_TYPE_OA_OFFICE)) {
    loadOaOfficeFields(focusForm);
  }
}

/**
 * 把当前 defaultForm 的字段同步到 formColumnData，并保证视图刷新。
 * 触发时机：新增/移除表单、切换默认表单、切换步骤等。
 *
 * 【关键修复】只在以下两种情况下覆盖 formColumnData：
 *  1. 用户没主动选中其他表单（activeFormId 为空）
 *  2. 用户选中的就是 defaultForm（即切默认表单到当前选中行 —— 字段一致，无需变）
 * 避免覆盖用户点击"非默认表单"行时所看到的字段。
 */
function syncDefaultFormFieldsToColumnData() {
  // 【20261109-chenweihua】超级表单（type=6）也要参与默认表单的字段展示：
  // 它内层就是一张普通 formDesign 表单（主表单），字段定义与常规表单完全一致。
  const def = formListData.value.find(
    f =>
      f.defaultForm &&
      (Number(f.type) === 1 ||
        Number(f.type) === Number(FORM_TYPE_SUPER_FORM) ||
        Number(f.type) === Number(FORM_TYPE_OA_OFFICE))
  );
  // 当前字段表格将要展示的那一项：用户点中的那一行优先（非默认表单），否则用默认表单。
  // 注意不能用 def 优先 —— 否则会给用户没在看的那张超表拉字段，还会把 formColumnData 抢过去。
  const activeFormForFocus = activeFormId.value
    ? formListData.value.find(f => f.formId === activeFormId.value)
    : undefined;
  const focusForm = activeFormForFocus || def;
  // 超级表单 / oa-office 的字段不在 formDesign 里，需要各自补拉（内部有去重）
  maybeLoadExtraFields(focusForm);
  const activeMatchesDefault = activeFormId.value && def && activeFormId.value === def.formId;
  const activeNoLongerExists = activeFormId.value && !formListData.value.some(f => f.formId === activeFormId.value);

  if (!activeFormId.value || activeMatchesDefault || activeNoLongerExists) {
    // 用户没主动选其他表单 / 选中的就是默认表单 / 选中的表单已不存在 → 同步到 defaultForm
    if (def) {
      formColumnData.value = def.fields || [];
      defaultType.value = Number(def.type) || 1;
      activeFormId.value = def.formId;
    } else {
      formColumnData.value = [];
      // 用户之前选中的表单已删除或没默认表单 → 清空 activeFormId
      activeFormId.value = '';
    }
  } else {
    // 用户选中的是"非默认表单"行 —— 保留它的字段视图
    // 但要把 activeFormId 对应的表单 fields 同步进来（防止 selectedFormId 切换 defaultForm 后字段未刷新）
    const activeForm = formListData.value.find(f => f.formId === activeFormId.value);
    if (activeForm) {
      formColumnData.value = activeForm.fields || [];
      defaultType.value = Number(activeForm.type) || 1;
    }
  }
}

function removeForm(formId: string) {
  const index = formListData.value.findIndex(f => f.formId === formId);
  if (index > -1) {
    const removed = formListData.value[index];
    formListData.value.splice(index, 1);
    // 20261109-chenweihua：删掉的是在线文档模板绑定时，把它那份副本文件一并删掉，
    // 否则文件管理里会留下一堆没人引用的"流程表单模板副本"。
    // 20261111-chenweihua：oa-office（type=7）同样是复制出来的副本，删除时一并清理。
    // 共享快照 / 已被共享出去的源文件，由 safeDiscardTemplateCopy 兜住，不会误删。
    if (
      removed &&
      ((Number(removed.type) === Number(FORM_TYPE_DOCUMENT) && removed.documentType === DOCUMENT_TYPE_ONLINE) ||
        Number(removed.type) === Number(FORM_TYPE_OA_OFFICE))
    ) {
      safeDiscardTemplateCopy(removed);
    }
    // 同步 NTreeSelect 视图状态，否则界面上的"已选"和 formListData 不一致，会再次渲染后"消失"
    syncSelectedToFormList();
    // 同步到 allFlowNodeData，避免切换步骤后再切回来时丢数据
    syncFormListToAllFlowNodeData(formListData.value);
    // 【关键修复】如果删除的是用户当前选中的表单，清空 activeFormId 让 syncDefaultFormFieldsToColumnData 重新选择默认表单
    if (activeFormId.value === formId) {
      activeFormId.value = '';
    }
    initDefaultForm();
    syncFormListToParent();
  }
}

function editForm(form: FormListItem) {
  emit('openFormDesigner', form.formId);
}

function previewForm(form: FormListItem) {
  emit('previewForm', form);
}

function reloadFormFields(form: FormListItem) {
  // 【20261112】oa-office 表单（type=7）的字段来自 docx 内容控件，不走 formDesign：
  // 父组件的 handleReloadFormFields 只调 getFormFields(formId)，对 type=7 无对应记录、
  // 且 activeStepKey 为空时直接 return，点了等于空转。这里就地重载并跳过 emit。
  if (Number(form.type) === Number(FORM_TYPE_OA_OFFICE)) {
    // 点的是行内链接，formRowClick 不会切 activeFormId；不切的话刷新结果落在别处看不见
    activeFormId.value = form.formId;
    oaOfficeFieldsTried.delete(form);
    loadOaOfficeFields(form).catch(() => undefined);
    return;
  }
  emit('reloadFormFields', form.formId, form.formVersion);
}

function changeFormVersion(formId: string, formVersion: string) {
  const form = formListData.value.find(f => f.formId === formId);
  if (form) {
    form.formVersion = formVersion;
    getFormFieldData(formId, formVersion).then(() => {
      // 如果当前表单就是默认表单，字段列表需要同步刷新
      if (form.defaultForm && Number(form.type) === 1) {
        syncDefaultFormFieldsToColumnData();
      }
    });
    syncFormListToParent();
  }
}

function setDefaultForm(formId: string, checked: boolean, type: number) {
  if (!checked) {
    const form = formListData.value.find(f => f.formId === formId);
    if (form) {
      form.defaultForm = true;
    }
    return;
  }

  formListData.value.forEach(f => {
    f.defaultForm = f.formId === formId;
  });

  defaultType.value = type;
  // 【修复 bug】切换默认表单时需要把新默认表单的字段刷到字段表格
  // 【关键修复】同时把 activeFormId 同步为新默认表单，否则 syncDefaultFormFieldsToColumnData
  // 会保留用户之前点的"非默认表单"行的字段视图，与"切换默认表单"的语义冲突。
  activeFormId.value = formId;
  syncDefaultFormFieldsToColumnData();
  syncFormListToParent();
}

function setHideForm(formId: string, checked: boolean) {
  const form = formListData.value.find(f => f.formId === formId);
  if (form) {
    form.hide = checked;
    syncFormListToParent();
  }
}

function setHideFormBorder(formId: string, checked: boolean) {
  const form = formListData.value.find(f => f.formId === formId);
  if (form) {
    form.hideFormBorder = checked;
    syncFormListToParent();
  }
}

function setFormDisplay() {
  syncToParent();
}

function setPublicMode() {
  syncToParent();
}

function setFormTitleDisplay() {
  syncToParent();
}

function setTabPosition() {
  syncToParent();
}

function setMoreFormPosition() {
  syncToParent();
}

function setFormSplice() {
  // 获取步骤列表的深拷贝
  const stepListCopy = JSON.parse(JSON.stringify(props.stepList || []));
  // 获取所有步骤数据的深拷贝
  const allStepDataCopy = JSON.parse(JSON.stringify(props.allFlowNodeData || {}));
  // 获取当前的拼接步骤列表（深拷贝：弹窗编辑的是副本，点"取消"才不会把半成品留在 formConfig 里）
  const spliceStepList = JSON.parse(JSON.stringify(props.formConfig.spliceStepList || []));

  // 调用spliceStepFormModal的add方法打开弹窗
  spliceStepFormModal.value?.add(stepListCopy, allStepDataCopy, props.curStepId || '', spliceStepList);
}

function getCurFlowStepInfoList() {
  const stepInfoList: any[] = [];
  const currentStepId = props.curStepId;

  if (props.allFlowNodeData && props.allFlowNodeData[currentStepId]) {
    const stepData = props.allFlowNodeData[currentStepId];
    if (stepData.formList) {
      for (const form of stepData.formList) {
        stepInfoList.push({
          stepId: currentStepId,
          stepName: stepData.stepName || '',
          formList: stepData.formList || []
        });
        break; // 只添加当前步骤一次
      }
    }
  }

  return stepInfoList;
}

function getDynamicColumns(record: FormFieldItem) {
  const columns: any[] = [];

  if (record.fieldType === 'dynamic' && record.storageAddress) {
    // 从存储地址中提取子表单的列信息
    // 格式通常是：parentId.columnName
    if (record.storageAddress.columns) {
      for (const col of record.storageAddress.columns) {
        columns.push({ value: col.fieldId, label: col.fieldName });
      }
    }
  }

  return columns;
}

function setSpliceStepList(val: any[]) {
  props.formConfig.spliceStepList = val;
  syncToParent();
}

/**
 * 拼接步骤配置回写（SpliceStepForm @ok）
 * 2026-10-16 审计 N8：弹窗一直 emit('ok')，但父组件从未绑定监听，
 * 拼接步骤连同 splicingList[] → formList[] / formFieldList[] 子级配完点确定即丢失。
 */
function spliceStepFormOk(val: any[]) {
  setSpliceStepList(Array.isArray(val) ? val : []);
}

/**
 * Excel 列参数筛选条件回写（ProcessSetExcel @ok）
 * 同样因未绑定监听而整组丢失。configKey 直接采用弹窗回传值，
 * 保证与 ProcessSetExcel.show() 内回显所用的 key 完全一致。
 */
function processSetExcelOk(
  _conditionName: string,
  index: number,
  configKey: string,
  processDeSet: any,
  _dataGroup: string
) {
  const field = formColumnData.value[index] as any;
  if (!field) return;
  const dataSource = field.dataSource || {};
  // Vue 3 需按数组下标整体替换才能触发深层响应式
  formColumnData.value[index] = {
    ...field,
    dataSource: {
      ...dataSource,
      dataSourceColumnParamList: {
        ...(dataSource.dataSourceColumnParamList || {}),
        [configKey]: processDeSet
      }
    }
  };
  syncToParent();
}

/**
 * 附件存储标签回写（SetUploadFileStorageName @ok）
 * 弹窗回传结构为 {name, config[]}，与 record.attachStorageTagConfig[dataGroup] 一致。
 */
function attachStorageTagOk(dataJson: any, index: number, dataGroup: string) {
  const field = formColumnData.value[index] as any;
  if (!field) return;
  formColumnData.value[index] = {
    ...field,
    attachStorageTagConfig: {
      ...(field.attachStorageTagConfig || {}),
      [dataGroup]: dataJson
    }
  };
  syncToParent();
}

function syncToParent() {
  // 【修复】同步 formList 时使用深拷贝，避免父组件 Object.assign 时覆盖后导致子组件引用被替换。
  // 永远以本地 formListData 为准同步给父组件：
  //  - reloadPage 场景：父组件 fetchData 后会主动更新 formManagementConfigs，
  //    触发 watch formConfig 把 formListData 覆盖为最新值，不需要 syncToParent 介入。
  //  - 用户操作场景（addForm/addOneForm/removeForm）：本地 formListData 是最新的，
  //    必须以此为准，否则会出现"绑定了多个只保存 1 个"或"删除不生效"等问题。
  const mergedFormList = JSON.parse(JSON.stringify(formListData.value || []));
  // 2026-10-16 审计 N5：FullFormConfig 声明 12 个根字段，原 emit 只回传 7 个，
  // tableConfig / showRange / editRange / sheet / documentMode 被整体丢弃；
  // 而父组件是 `formManagementConfigs[stepKey] = config` 整体替换，
  // 于是"加表单 / 删表单 / 切公共模式"任一操作都会把这 5 项抹掉。
  // 先展开 props.formConfig 整体保留，再覆盖下面 7 个需要规范化的 key。
  // 【20261109-chenweihua】formType / documentType / oneFormType / oneDocumentType：
  // 表单类型下拉的选择本身也是配置的一部分（用户选了"超级表单"但还没绑定实例时，
  // 切到别的步骤再回来，下拉必须还停在"超级表单"上，否则用户不知道刚才在配什么）。
  // 与 formSource 同理：整块 formConfig 由前端 JSON.stringify 落库，后端零改动。
  emit('update:formConfig', {
    ...props.formConfig,
    formDisplay: props.formConfig.formDisplay,
    publicMode: props.formConfig.publicMode || [],
    formTitleDisplay: props.formConfig.formTitleDisplay || [],
    tabPosition: props.formConfig.tabPosition,
    moreFormPosition: props.formConfig.moreFormPosition,
    formList: mergedFormList,
    spliceStepList: props.formConfig.spliceStepList || [],
    formType: customFormType.value,
    documentType: customDocumentType.value,
    oneFormType: oneFormType.value,
    oneDocumentType: oneDocumentType.value
  });
}

function syncFormListToParent() {
  // 同步一份到 allFlowNodeData，使 ProcessDefSet 的 save 与 shareFormStepList 可读到最新数据
  syncFormListToAllFlowNodeData(formListData.value);
  // 同步 NTreeSelect 视图状态，避免"已选项"和真实数据脱节
  syncSelectedToFormList();
  // 通过 update:form-config 通知父组件（父组件只监听 @update:form-config，
  // emit('update:formList', ...) 没有父组件接收，已删除避免误以为有效）。
  // 这里直接调 syncToParent() 让父组件 props.formConfig.formList 同步成最新的 formListData。
  syncToParent();

  // ============================================================================
  // 【保存契约 / 不要剥离的前端标记】
  //
  // formListData 中允许出现 type=-1 / shareOnlyRef=true / formId 以 "__share_ref_"
  // 开头的引用记录，用于表达"本步骤共享自 XXX 步骤"这一前端语义：
  //   - 这类条目**会被原样持久化到后端**，不要在保存/反序列化路径里把它们当成脏数据剔除；
  //   - 渲染层（ProcessDefSet 表格 / form 表单选择器）按 type / shareOnlyRef 识别后，
  //     应只渲染为顶部"已共享自：xxx 步骤"提示，不可当成真正的可编辑业务表单处理；
  //   - 后端读取时把这条记录原样塞回 formListData，前端 selectShareFormStep 当前已经
  //     不再生成这种记录（边界 no-op），但**已持久化的历史记录必须保留**——它们代表
  //     用户当初建立共享关系时留下的标记，删除就等于丢失"共享自 X"的溯源信息。
  // ============================================================================
}

function setFormFieldAttri(fieldId: string, attriSet: string) {
  const field = formColumnData.value.find(f => f.fieldId === fieldId);
  if (field) {
    field.attriSet = attriSet;
    // formColumnData 复用 target.fields 引用，修改天然同步到 formListData[].fields，
    // 但还需要主动通知父组件（props.formConfig.formList），否则保存时取到的还是旧值
    syncFormListToParent();
  }
}

function setFormFieldAttriAll(attriSet: string) {
  formColumnData.value.forEach(field => {
    field.attriSet = attriSet;
  });
  syncFormListToParent();
}

function setAttriLink(fieldId: string, link: any) {
  const fieldArr = formColumnData.value.map(f => ({
    label: f.fieldName,
    value: f.fieldId
  }));

  formFieldAttriLinkModal.value?.add(props.modelid || '', fieldId, link, fieldArr, props.procVersion || 1);
}

function clearAttriLink(fieldId: string) {
  const field = formColumnData.value.find(f => f.fieldId === fieldId);
  if (field) {
    field.link = {};
  }
}

function attriLinkOk(values: { fieldId: string; link: any }) {
  const field = formColumnData.value.find(f => f.fieldId === values.fieldId);
  if (field) {
    field.link = values.link;
  }
}

function changeDataSourceStep(stepId: string, index: number, initFlag: boolean) {
  const dataSource = formColumnData.value[index]?.dataSource;
  if (!dataSource) return;

  if (!initFlag) {
    dataSource.formId = '';
    dataSource.formFieldId = '';
  }

  const defaultFormArr = stepDefaultFormList[stepId];
  const formList: any[] = [];
  let formFieldList: any[] = [];

  if (defaultFormArr && defaultFormArr.length > 0) {
    for (let i = 0; i < defaultFormArr.length; i++) {
      const formObj = defaultFormArr[i];
      if (formObj.value) {
        formList.push({ value: formObj.value, label: formObj.label });
        if (formObj.fields && formObj.fields.length > 0) {
          formFieldList = [...formObj.fields];
          if (initFlag && !dataSource.formFieldId) {
            dataSource.formFieldId = formObj.fields[0].value;
          }
        }
        break; // 只取第一个默认表单
      }
    }
    if (initFlag && formList.length > 0) {
      dataSource.formId = formList[0].value;
    }
  }

  stepFormFieldDataSourceList.formList = formList;
  stepFormFieldDataSourceList.formFieldList = formFieldList;
}

/**
 * 切换初始数据来源值类型

 * 每次切换值类型时重新构建 dataSource 对象，通过替换引用触发 Vue 响应式，
 * 从而驱动 renderNormalDataSource 中的条件渲染（v-if）正确更新二级控件。
 */
function changeFormDataSourceValueTypes(fieldId: string, valType: string, index: number) {
  if (index < 0 || index >= formColumnData.value.length) return;

  // 清空步骤表单字段联动列表
  stepFormFieldDataSourceList.formList = [];
  stepFormFieldDataSourceList.formFieldList = [];

  // 构建新 dataSource（替换引用以触发响应式）
  const newDataSource: Record<string, any> = { valType };

  switch (valType) {
    case undefined:
    case 'not':
    case 'fixedVal':
      newDataSource.fixedVal = '';
      break;
    case 'cellVal':
      newDataSource.cellVal = '';
      break;
    case 'formComponent':
      newDataSource.stepId = '';
      newDataSource.formId = '';
      newDataSource.formFieldId = '';
      break;
    case 'column':
      newDataSource.column = '';
      break;
    case 'database':
      newDataSource.database = { name: '', config: {} };
      break;
    case 'sql':
      newDataSource.databaseConnectionConfig = newDataSource.databaseConnectionConfig || {};
      break;
    case 'Interface':
      newDataSource.Interface = '';
      break;
  }

  // 替换 formColumnData 中的 dataSource（Vue 3 需要通过数组索引替换触发响应式）
  formColumnData.value[index] = {
    ...formColumnData.value[index],
    dataSource: newDataSource
  };
}

function showDataBase(index: number, record: FormFieldItem, dataGroup: string) {
  const parentId = record.parentId || '';
  const fieldType = record.fieldType || '';
  let dynamicColumns: any[] | null = null;

  // 构建当前流程的步骤信息列表
  const curFlowStepList: any[] = [];
  for (const step of props.stepList || []) {
    const nodeData = props.allFlowNodeData?.[step.stepId];
    if (!nodeData) continue;
    const curStepFormList = nodeData.form?.formList || [];
    curFlowStepList.push({
      stepId: step.stepId,
      stepName: step.stepName || step.label || '',
      formList: curStepFormList
    });

    // 如果是动态子表类型，收集该子表的子字段作为动态列
    if (fieldType === 'dynamic' && props.curStepId === step.stepId) {
      curStepFormList.forEach((f: any) => {
        if (f.defaultForm && f.fields) {
          const cols: any[] = [];
          f.fields.forEach((field: any) => {
            if (field.parentId === record.fieldId) {
              cols.push({ value: field.fieldId, label: field.fieldName });
            }
          });
          if (cols.length > 0) {
            dynamicColumns = cols;
          }
        }
      });
    }
  }

  const dataSourceJson = formColumnData.value[index]?.dataSource;
  if (!dataSourceJson) return;

  const dataBaseJsonObj = dataSourceJson.database?.config || {};

  // 调用 setDataSourceDataBase 组件
  if (setDataSourceDatabaseModal.value) {
    setDataSourceDatabaseModal.value.add(
      dataBaseJsonObj,
      index,
      dataGroup,
      curFlowStepList,
      props.curStepId || '',
      fieldType,
      dynamicColumns
    );
  }
}

function showPocssModal(index: number, record: FormFieldItem, dataGroup: string) {
  if (processSetExcelModal.value) {
    // 获取步骤列表
    const stepList = getStepList();
    // 获取所有步骤数据
    const allFlowNodeData = props.allFlowNodeData || {};
    // 获取当前步骤信息
    const stepId = props.curStepId || '';
    const stepData = allFlowNodeData[stepId] || {};
    const formList = stepData.formList || [];

    if (formList.length > 0) {
      const defaultForm = formList.find((f: any) => f.defaultForm) || formList[0];
      const stepFormId = defaultForm.formId || '';
      const stepFormVersion = defaultForm.formVersion || '';

      // 获取数据源配置
      const dataSourceColumnParamList = record.dataSource?.dataSourceColumnParamList || {};

      processSetExcelModal.value.show(
        props.modelId || '',
        index,
        stepList,
        allFlowNodeData,
        stepId,
        stepFormId,
        stepFormVersion,
        record.fieldId || '',
        dataSourceColumnParamList,
        dataGroup
      );
    }
  }
}

function getStepList() {
  const steps: any[] = [];
  if (props.stepList) {
    for (const step of props.stepList) {
      // 【修复】父组件 ProcessDefSet 传入的 steps 形状是 { key, value, label }，
      // 这里原来只读 stepId / stepName，取到的都是 undefined ——
      // 结果是"选择业务数据所在步骤"下拉整列选项值为空，选中后仍回显成最后一项。
      // 同时兼容旧的 { stepId, stepName } 形状。
      steps.push({ value: step.value ?? step.stepId ?? step.key, label: step.label ?? step.stepName });
    }
  }
  return steps;
}

function showConfigModal(index: number, record: FormFieldItem) {
  if (!record.dataSource) {
    record.dataSource = {};
  }
  if (!record.dataSource.databaseConnectionConfig) {
    record.dataSource.databaseConnectionConfig = {};
  }

  // 记录当前字段索引，供 handleDatabaseConnectionConfirm 使用
  formColumnIndex.value = index;

  if (databaseConnectionModal.value) {
    databaseConnectionModal.value.visible = true;
    databaseConnectionModal.value.$ &&
      databaseConnectionModal.value.$.exposed &&
      (databaseConnectionModal.value.$.exposed.setData || databaseConnectionModal.value.setData)?.(
        record.dataSource.databaseConnectionConfig
      );
  }
}

function showAttachStorageTag(index: number, record: FormFieldItem, dataGroup: string) {
  if (setUploadFileStorageModal.value) {
    // 获取当前步骤的表单列表信息
    const curFlowStepInfoList = getCurFlowStepInfoList();
    const dataList = record.attachStorageTagConfig?.[dataGroup]?.config || [];
    const selectChildTableFlag = record.fieldType === 'dynamic';
    const stepFormKey = `${record.parentId || ''}`;

    setUploadFileStorageModal.value.add(
      curFlowStepInfoList,
      dataList,
      index,
      dataGroup,
      selectChildTableFlag,
      stepFormKey
    );
  }
}

function dataStorageChild(record: FormFieldItem) {
  const index = formColumnData.value.findIndex(f => f.fieldId === record.fieldId);
  if (index === -1) return;

  const isExpanded = expandedRowDataStorageKeys.value.includes(record.fieldId);

  if (!isExpanded) {
    expandedRowDataStorageKeys.value.push(record.fieldId);

    // 确保 dataStorage 是数组格式
    if (!record.dataStorage || !(record.dataStorage instanceof Array)) {
      record.dataStorage = [createEmptyDataStorage()];
    }

    initStepDefaultFormList();

    // 为每个存储配置填充步骤→表单→字段的联动列表
    for (let j = 0; j < record.dataStorage.length; j++) {
      const storageRec = record.dataStorage[j];

      if (record.fieldType === 'dynamic') {
        if (!storageRec.fieldColumns) {
          storageRec.fieldColumns = [{ fieldId: undefined, column: '', storageValType: 'text' }];
        }
        if (storageRec.saveTableTitle === undefined) {
          storageRec.saveTableTitle = false;
        }
      } else {
        storageRec.fieldColumns = [];
        storageRec.saveTableTitle = false;
      }

      // 初始化条件值1的步骤→表单→字段列表
      if (storageRec.stepId) {
        changeDataStorageStep(storageRec.stepId, record, j, 1);
        changeDataStorageStepForm(storageRec.stepId, storageRec.stepFormId, record, j, 1);
      }
      // 如果值类型是表单组件，还要初始化值2的步骤→表单→字段列表
      if (storageRec.valType === 'formComponent') {
        if (storageRec.stepIdOne) {
          changeDataStorageStep(storageRec.stepIdOne, record, j, 2);
          changeDataStorageStepForm(storageRec.stepIdOne, storageRec.formIdOne, record, j, 2);
        }
        if (storageRec.stepIdTwo) {
          changeDataStorageStep(storageRec.stepIdTwo, record, j, 3);
          changeDataStorageStepForm(storageRec.stepIdTwo, storageRec.formIdTwo, record, j, 3);
        }
      }
    }

    // 构建动态子表组件列表
    dynamicChildrens.value = [];
    if (record.fieldType === 'dynamic') {
      for (let i = 0; i < formColumnData.value.length; i++) {
        if (formColumnData.value[i].parentId === record.fieldId) {
          dynamicChildrens.value.push({
            key: formColumnData.value[i].fieldId,
            label: formColumnData.value[i].fieldName
          });
        }
      }
    }
  } else {
    expandedRowDataStorageKeys.value = expandedRowDataStorageKeys.value.filter(id => id !== record.fieldId);
  }
}

function changeDataStorageStep(stepId: string, parentRecord: FormFieldItem, dataIdx: number, type: number) {
  const storageRecord = parentRecord.dataStorage?.[dataIdx];
  if (!storageRecord) return;

  if (type === 1) {
    storageRecord.stepFormId = '';
    storageRecord.stepFormFieldId = '';
    storageRecord.formList = [];
    storageRecord.formFieldList = [];
  } else if (type === 2) {
    storageRecord.formIdOne = '';
    storageRecord.formFieldIdOne = '';
    storageRecord.formOneList = [];
    storageRecord.formFieldOneList = [];
  } else if (type === 3) {
    storageRecord.formIdTwo = '';
    storageRecord.formFieldIdTwo = '';
    storageRecord.formTwoList = [];
    storageRecord.formFieldTwoList = [];
  }

  const defaultFormArr = stepDefaultFormList[stepId];
  if (!defaultFormArr || defaultFormArr.length === 0) return;

  const formList: any[] = [];
  let formFieldList: any[] = [];

  for (let i = 0; i < defaultFormArr.length; i++) {
    const formObj = defaultFormArr[i];
    if (formObj.value) {
      formList.push({ value: formObj.value, label: formObj.label, fields: [...(formObj.fields || [])] });
      if (formObj.fields && formObj.fields.length > 0) {
        formFieldList = [...formObj.fields];
      }
      break; // 只取第一个默认表单
    }
  }

  if (type === 1) {
    storageRecord.formList = formList;
    storageRecord.formFieldList = formFieldList;
  } else if (type === 2) {
    storageRecord.formOneList = formList;
    storageRecord.formFieldOneList = formFieldList;
  } else if (type === 3) {
    storageRecord.formTwoList = formList;
    storageRecord.formFieldTwoList = formFieldList;
  }
}

function changeDataStorageStepForm(
  stepId: string,
  stepFormId: string,
  parentRecord: FormFieldItem,
  dataIdx: number,
  type: number
) {
  const storageRecord = parentRecord.dataStorage?.[dataIdx];
  if (!storageRecord) return;

  const defaultFormArr = stepDefaultFormList[stepId];
  if (!defaultFormArr || defaultFormArr.length === 0) return;

  for (let i = 0; i < defaultFormArr.length; i++) {
    const formObj = defaultFormArr[i];
    if (formObj.value === stepFormId && formObj.fields) {
      const formFieldList = [...formObj.fields];
      if (type === 1) {
        storageRecord.stepFormId = stepFormId;
        storageRecord.formFieldList = formFieldList;
      } else if (type === 2) {
        storageRecord.formIdOne = stepFormId;
        storageRecord.formFieldOneList = formFieldList;
      } else if (type === 3) {
        storageRecord.formIdTwo = stepFormId;
        storageRecord.formFieldTwoList = formFieldList;
      }
      break;
    }
  }
}

function copyChangeDynamicCol(fieldColumns: any[], index: number) {
  const newCol = { ...fieldColumns[index], fieldId: undefined, column: '' };
  fieldColumns.splice(index + 1, 0, newCol);
}

function deleteChangeDynamicCol(fieldColumns: any[], index: number) {
  if (fieldColumns.length > 1) {
    fieldColumns.splice(index, 1);
  }
}

function changeDynamicCol() {
  // 触发响应式更新
}

function copyFormDataStorage(index: number) {
  const record = formColumnData.value[index];
  if (!record || !record.dataStorage) return;

  const newStorage = JSON.parse(JSON.stringify(record.dataStorage[record.dataStorage.length - 1]));
  newStorage.storageAddress = '';
  record.dataStorage.push(newStorage);
}

function deleteFormDataStorage(parentIndex: number, dataIdx: number) {
  const record = formColumnData.value[parentIndex];
  if (!record || !record.dataStorage || record.dataStorage.length <= 1) return;

  record.dataStorage.splice(dataIdx, 1);
}

function clearFormFieldDicData(index: number, record: FormFieldItem) {
  record.dicData = '';
}

async function validateCellVal(cellVal: string) {
  if (!cellVal) {
    window.$message?.warning('表达式不能为空');
    return;
  }
  try {
    const res = await getFileSystemExcelName(cellVal);
    if (res?.code === '0' || res?.code === 0) {
      window.$message?.success(res.data ? `数据获取成功: ${res.data}` : '值为空');
    } else {
      window.$message?.error(`${res?.message || '获取指定单元格数据失败'}。请检查表达式是否正确`);
    }
  } catch {
    window.$message?.error('获取指定单元格数据失败');
  }
}

async function validateColumnVal(columnVal: string) {
  if (!columnVal) {
    window.$message?.warning('表达式不能为空');
    return;
  }
  try {
    const res = await getFileSystemExcelName(columnVal);
    if (res?.code === '0' || res?.code === 0) {
      const data = res.data;
      if (data && data.length > 0) {
        window.$message?.success(`数据获取成功: ${JSON.stringify(data)}`);
      } else {
        window.$message?.info('值为空');
      }
    } else {
      window.$message?.error(`${res?.message || '获取指定列数据失败'}。请检查表达式是否正确`);
    }
  } catch {
    window.$message?.error('获取指定列数据失败');
  }
}

/**

 * 用户输入Excel单元格表达式时，自动将ID替换为实际文件名
 * 触发时机：cellVal/column 类型的input onKeyUp
 */
function getFieldExcelName(e: KeyboardEvent, valType: string, val: string, index: number) {
  if (e.keyCode === 16) return; // 忽略Shift键

  const excelId = getExcelId(val);
  if (!excelId) return;

  getFileSystemExcelName(excelId).then((rst: any) => {
    if (rst?.code === '0' || rst?.code === 0) {
      const dataSource = formColumnData.value[index]?.dataSource;
      if (!dataSource) return;
      if (valType === 'cellVal') {
        dataSource.cellVal = `${rst.data}.${val}`;
      } else if (valType === 'column') {
        dataSource.column = `${rst.data}.${val}`;
      }
    }
  });
}

/**

 * 数据存储的存储地址/单元格值输入时，自动将ID替换为实际文件名
 */
function getFieldDataStorageExcelName(
  e: KeyboardEvent,
  val: string,
  parentRecord: FormFieldItem,
  dataIdx: number,
  fieldName: string
) {
  if (e.keyCode === 16) return;

  const excelId = getExcelId(val);
  if (!excelId) return;

  getFileSystemExcelName(excelId).then((rst: any) => {
    if (rst?.code === '0' || rst?.code === 0) {
      const storageRecord = parentRecord.dataStorage?.[dataIdx];
      if (!storageRecord) return;
      storageRecord[fieldName] = `${rst.data}.${val}`;
    }
  });
}

/**
 * LinkExpression 弹窗回写。
 * <p>
 * 2026-10-16：当前为不可达实现，暂不处理。LinkExpression 组件在别处（FormFieldAttriLink 的
 * filters[index].expression、dataOperation 的存储条件）是正常工作的，回填语义即"把表达式写进
 * 某一行的筛选值"。本面板没有对应的数据结构，接通需要产品先确定表达式挂载到哪个字段，
 * 在此之前保持原样，避免凭空造交互。
 *
 * @param values 弹窗回传：行下标 + 表达式串
 */
function handleLinkExpressionOk(values: { index: number; linkExpression: string }) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // TODO: 将表达式设置到对应的字段（待确认挂载字段后再实现）
}

/**

 * 接收弹窗返回的数据库配置数据，保存到字段的 dataSource.database 中
 */
function databaseOk(values: any, index: number, dataGroup: string, name: string) {
  delete values.formList;
  delete values.formFields;
  delete values.formList1;
  delete values.formFields1;
  delete values.formList2;
  delete values.formFields2;

  const dataSource = formColumnData.value[index]?.dataSource;
  if (!dataSource) return;

  if (dataGroup === 'defaultValue') {
    // 默认值类型的数据库配置
    if (!dataSource.database) {
      dataSource.database = { name: '', config: {} };
    }
    dataSource.database.config = values;
    dataSource.database.name = name;
  }
}

function handleDatabaseConnectionConfirm(config: any) {
  if (formColumnIndex.value >= 0 && formColumnIndex.value < formColumnData.value.length) {
    formColumnData.value[formColumnIndex.value].dataSource.databaseConnectionConfig = config;
  }
}

// ==================== 监听器 ====================

// 记录上一次的 curStepId, 用于判断 props.formConfig 的变化是"切步骤"还是"同步骤重赋"
let lastStepId: string | null = null;

watch(
  () => props.formConfig,
  (newVal, oldVal) => {
    const oldLen = oldVal?.formList?.length ?? 'undef';
    const newLen = newVal?.formList?.length ?? 'undef';
    if (newVal) {
      // 【关键修复 2026-07-28】仅在"同一个步骤内"防御性保留本地数据；切换步骤时必须强制覆盖。
      // 历史 bug：当用户在 A 步骤绑定了表单，切到 B 步骤时（props.formConfig 变为 {} 或 formList: []），
      // 由于 isEmptyIncoming && hadData 的兜底逻辑，formListData 仍保留 A 的数据 → 表现为
      // "A 步骤设置的表单管理，B 步骤也同时给设置了"，违反"tab 设置按步骤隔离"的设计。
      // 修复策略：以 curStepId 变化作为"是否真的切步骤了"的依据。
      //   - curStepId 变了 → 切换步骤 → 必须覆盖
      //   - curStepId 没变，但父组件异步重发 formList=[] → 可能是竞态，保留本地
      const incoming = newVal.formList || [];
      const isEmptyIncoming = Array.isArray(incoming) && incoming.length === 0;
      const hadData = Array.isArray(formListData.value) && formListData.value.length > 0;
      const stepChanged = lastStepId !== null && lastStepId !== props.curStepId;
      if (isEmptyIncoming && hadData && !stepChanged) {
        console.warn(
          '[FormMgmt][watch formConfig] 防御性保留: 父组件下发 formList=[] 但本地已有数据，保留本地',
          'localLen=',
          formListData.value.length,
          'incomingLen=',
          0,
          'stepId=',
          props.curStepId
        );
        // 不覆盖本地 formListData，避免数据被清空
      } else {
        formListData.value = incoming;
      }
      lastStepId = props.curStepId;

      // 【20261109-chenweihua】回填表单类型下拉的当前选择。
      // 这四个值由 syncToParent 写进 formConfig（随 formConfig JSON 一起落库），
      // 不回填的话：切到别的步骤再切回来，类型下拉会退回默认的"表单"，
      // 用户看不到自己刚才在配"超级表单"/"在线文档"，只能重新点一遍。
      //
      // 【20261109-chenweihua 修跨步骤泄漏】原来写成 `if (newVal.formType) ...`，
      // 意思是"库里有这个键才回填，没有就保持本地值"。但本地值此时是**上一个步骤**的选择：
      //   步骤 A 配过 formType='6' → 切到步骤 B（B 是老数据，库里没有 formType 键）
      //   → B 的下拉仍显示【超级表单】→ B 的表单树选择器被隐藏（v-if="customFormType==='1'"），
      //     用户看不见 B 实际绑着的普通表单，还可能以为 B 没绑表单。
      // 所以正确口径是：**有键回填、无键重置为默认值**。
      // （有键时不会误重置：syncToParent 每次都会把这四个键写进 formConfig。）
      customFormType.value = newVal.formType ? String(newVal.formType) : DEFAULT_FORM_TYPE;
      customDocumentType.value = newVal.documentType ? String(newVal.documentType) : DEFAULT_DOCUMENT_TYPE;
      oneFormType.value = newVal.oneFormType ? String(newVal.oneFormType) : DEFAULT_FORM_TYPE;
      oneDocumentType.value = newVal.oneDocumentType ? String(newVal.oneDocumentType) : DEFAULT_DOCUMENT_TYPE;

      // 【关键修复】NTreeSelect 视图状态跟随 formListData 自动重算，
      // 这样切换步骤、刷新页面、再次保存后 NTreeSelect 仍能正确显示"已绑定的表单"。
      syncSelectedToFormList();

      // 【关键修复】reloadPage() 会导致 FormManagementPanel 重新挂载，
      // allFormEditFlag 是本地 reactive，会重置为空对象。
      // 这里基于 formListData 自动回填，让"编辑"/"预览"/"重新加载"按钮在保存后依然可用。
      for (const f of formListData.value) {
        if (!f.formId) continue;
        // 自动回填编辑标志
        allFormEditFlag[`${f.formId}-${f.formVersion}`] = true;
        // ============================================================================
        // 【Bug B 修复 2026-07-15】type 归一化的范围收窄。
        //
        // 修复前：
        //   if (Number(f.type) !== 1) { f.type = Number(f.type) || 1; }
        // 把所有 type !== 1 的表单都强写为 1。这条逻辑的本意是兼容后端把"数字/字符串/null"
        // 混着存，但阈值定成"等于 1"过窄 —— 文档型表单（type=2）、移动端表单（type=3）
        // 等合法业务类型会被静默改成 PC 表单。
        //
        // 共享快照路径里这条尤其致命：selectShareFormStep 会**保留源表单的 type 原值**
        // 推入 formListData（包括 type=2 的文档型），下一次切换步骤回来时，本段逻辑会把
        // 文档型快照误改为 PC 表单，用户再打开时类型已丢失。
        //
        // 修复策略：只把"空 / NaN / undefined"这种**真正的脏值**归一化为 1，
        // 已有的合法非 1 值（2/3 等）保留不动。Number(undefined)=NaN，
        // Number(null)=0，Number('')=0 —— 这三类都会被判定为"空值"而改写。
        // ============================================================================
        const typeNum = Number(f.type);
        const isTypeEmpty = !Number.isFinite(typeNum) || typeNum <= 0;
        if (isTypeEmpty) {
          f.type = 1;
        }
      }

      initStepDefaultFormList();

      // 20260706-陈伟华-修复字段表格不显示：
      //   当 props.formConfig 整体被外部重置（例如切换步骤、父组件重新加载流程数据），
      //   formListData.value 会被覆盖为 newVal.formList。
      //   如果新的 formList 里 defaultForm 的条目 fields=[]（因为还没有调用
      //   getFormFieldData 后端加载），syncDefaultFormFieldsToColumnData() 就会
      //   把空数组赋给 formColumnData.value，导致字段表格显示"暂无数据"。
      //   这里在切换后主动为默认表单重新调用 getFormFieldData，保证字段被异步加载。
      //
      // 【Bug C 修复 2026-07-15】def 的判定从"defaultForm && type===1"放宽为"任意 type 的 defaultForm"。
      //
      // 修复前：
      //   const def = formListData.value.find(f => f.defaultForm && Number(f.type) === 1);
      // 这条只看 type=1 的默认表单。共享流程里 selectShareFormStep 的 ②/③ 档会
      // 把源表单（可能 type=2 文档型）克隆过来并标 defaultForm=true —— 这张 def 找不到，
      // 紧接着下面的兜底：
      //   if (!def) { fallbackTarget.defaultForm = true; }
      // 会把"第一个 type=1 的本步骤原表单"再标成 defaultForm=true，**抢占共享默认**。
      // 后果：用户从源步骤共享过来的默认表单被本步骤原表单顶替，共享的 ②/③ 档决策
      //       在持久化（保存→再编辑）场景下完全失效。
      //
      // 修复策略：
      //   1. def 改为"任意 type 的 defaultForm=true"，让共享的默认表单也被识别；
      //   2. 兜底"没默认就标第一个 type=1"只在**真的没有任何 defaultForm=true**时触发，
      //      且只对 type=1 的兜底目标生效（避免把 type=2 的文档型错误标默认）。
      //   3. 默认表单"只能有一个"由共享决策层保证，watch 这里只负责兜底补缺，不主动改写
      //      已有的默认归属（这是上次的根因）。
      const def = formListData.value.find(f => f.defaultForm);
      const hasAnyDefault = Boolean(def);

      // 【关键修复 - 用户没点任何一行时默认显示第一个表单的字段】
      // 之前只有 def（默认表单 && type===1）存在时才会主动拉字段。
      // 但用户场景下后端保存的 formList 数据中 defaultForm 经常未被设置（默认都 false），
      // 导致下方"组件属性设置"始终空白，必须先点行才会刷新。
      // 这里增加兜底：formListData 有数据 且 activeFormId 为空（未选中任何行） 且 当前字段表格为空，
      // 就主动把 activeFormId 指向第一个 type===1 的表单（没有就第一个），并加载它的字段。
      // 20261111-chenweihua：常规表单 → 超级表单 → oa-office，谁先有字段就兜底显示谁
      const firstFieldForm = pickFieldForm(formListData.value);
      const fallbackTarget = def || firstFieldForm || formListData.value[0];

      if (!activeFormId.value && fallbackTarget) {
        // 把第一个表单设置为"当前选中行"，这样无需用户点击就能直接看到字段
        activeFormId.value = fallbackTarget.formId;
        // 仅在确实没有任何默认表单时，把第一个有字段的表单标成默认，避免下方分支跳过同步。
        // 注意：必须用 hasAnyDefault 而非 def——def 可能是 type≠1 的共享默认，
        //       这种情况下绝不能再标第二张默认（违反"只能有一个"契约）。
        if (!hasAnyDefault && firstFieldForm) {
          firstFieldForm.defaultForm = true;
        }
      }

      const needLoadFields =
        Boolean(fallbackTarget) &&
        (!Array.isArray(fallbackTarget.fields) || fallbackTarget.fields.length === 0) &&
        fallbackTarget.formId &&
        fallbackTarget.formVersion;

      if (needLoadFields && fallbackTarget) {
        // 异步重新拉取字段，会通过 getFormFieldData 回调里写入 target.fields，
        // 然后下一行 syncDefaultFormFieldsToColumnData() 把字段同步到 formColumnData.value
        getFormFieldData(fallbackTarget.formId, fallbackTarget.formVersion).then(() => {
          syncDefaultFormFieldsToColumnData();
        });
      }

      // 切换步骤/外部更新 config 时，把当前默认表单的字段刷到字段表格
      syncDefaultFormFieldsToColumnData();
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => props.curStepId,
  (newStepId, oldStepId) => {
    // ============================================================================
    // 【Bug D 修复 2026-07-15】切换步骤时清掉"共享步骤下拉"的选中值。
    //
    // 修复前：shareStepObj 仅在 onShareStepUpdate 里被赋值，没有任何 watch 重置它。
    // 切到别的步骤再切回，模板上 NSelect 的 :value 还是上一个步骤里选中的源步骤。
    // 后果：
    //   1. UI 上看到的"已共享自 X"在切回步骤时与新步骤的语义不符，误导用户；
    //   2. 如果用户在切回的瞬间手动点一下下拉（甚至不动它就保存），onShareStepUpdate
    //      会被 NSelect 内部因 :value 与 options 重新计算而触发，导致 selectShareFormStep
    //      在新步骤里再次跑（虽然会被现有 existingShareKeys 拦截，但 console 会刷 warn）。
    //
    // 修复策略：watch curStepId 变化时把 shareStepObj 设为 null，模板上下拉回到 placeholder。
    // 这样切回旧步骤时也是干净状态，用户重新选源。
    // ============================================================================
    if (newStepId !== oldStepId) {
      shareStepObj.value = null;
    }
  }
);

watch(
  () => props.stepList,
  newVal => {
    stepFormFieldDataSourceList.stepList = newVal || [];

    initStepDefaultFormList();
  },
  { immediate: true, deep: true }
);

/**
 * 20261109-chenweihua：预加载超级表单实例列表。
 *
 * <p>NSelect 是 remote 模式，不预加载的话用户第一次点开只能看到空列表；
 * 而且已绑定的实例若不在首屏 100 条里，回显会退化成雪花号。</p>
 */
onMounted(() => {
  loadSuperFormInstances();
});

// 【20261110-chenweihua 性能优化】这里原来有一个
//   watch(() => props.formopts, () => { countTop / countChildren / isFlat ... }, { deep, immediate })
// 回调里算出的三个变量没有任何使用点，等于每次表单树变化都做一次全场 deep 遍历（表单配置较大时
// 是纯白开销）。表单树的消费方都直接读 props.formopts（模板 / initStepDefaultFormList），
// 不依赖该 watch，故整体删除，行为零变化。

// ==================== 计算属性 ====================

const showMoreFormSetting = computed(() => formListData.value.length > 1);

// 【关键修复】只要 formListData 里有表单，就显示"组件属性设置"区域。
// 之前只有 defaultForm=true 时才显示，导致点非默认表单行时下方区域不出现。
// 现在 formColumnData 总是同步用户点击的表单（或默认表单）的字段，无论哪个都应可见。
const showFormFieldSetting = computed(() => {
  // 常规表单（type=1）、超级表单（type=6，字段来自其主表单）、
  // oa-office（type=7，字段来自文档内容控件）都要显示字段配置区
  return formListData.value.some(
    f =>
      Number(f.type) === 1 ||
      Number(f.type) === Number(FORM_TYPE_SUPER_FORM) ||
      Number(f.type) === Number(FORM_TYPE_OA_OFFICE)
  );
});

/**
 * 兜底 formDisplay 默认值：父组件 `formManagementConfigs[activeStepKey]` 在初始化时是 `{}`，
 * 此时 `withDefaults` 不会再补默认值（withDefaults 只在 prop 为 undefined 时才补），
 * 所以 `formConfig.formDisplay` 默认为 undefined。
 * 这里通过 computed 兜底成 'splice'，保证模板中所有形如 `formConfig.formDisplay === 'splice'`
 * 的判断（公共模式显隐、单选回显）都能正常工作。
 *
 * 20260706 修复 runtime 报错：
 *   在 script setup 最外层使用 `formConfig.xxx` 会报 ReferenceError，
 *   因为编译器只为模板自动补充 `props.` 前缀，computed / ref 等 JS 上下文里
 *   必须显式写 `props.formConfig.xxx`。
 */
const effectiveFormDisplay = computed(() => props.formConfig.formDisplay || 'splice');
const effectivePublicMode = computed(() => props.formConfig.publicMode || []);
const effectiveFormTitleDisplay = computed(() => props.formConfig.formTitleDisplay || []);
const effectiveTabPosition = computed(() => props.formConfig.tabPosition || 'top');
const effectiveMoreFormPosition = computed(() => props.formConfig.moreFormPosition || 'formRight');

/**
 * 表单模式互斥单选的当前值：'custom' = 自定义表单，'one' = 单表单模式。
 *
 * 为什么必须兜底：父组件初始化传进来的 formConfig 可能是 `{}`，
 * withDefaults 只在 prop 为 undefined 时补默认值，补不了对象内部缺失的键
 * （与上面 effectiveFormDisplay 同因）。
 * 兜底顺序：显式 formSource > 按已绑定表单的 source 推断 > 'custom'
 * 这样旧数据（从没写过 formSource）打开后仍显示成它当初实际在用的那一套模式。
 *
 * 注意：script setup 的 JS 上下文必须写 props.formConfig.xxx（模板才自动补 props. 前缀）。
 */
const effectiveFormSource = computed<'custom' | 'one'>(() => {
  const declared = props.formConfig.formSource;
  if (declared === 'custom' || declared === 'one') return declared;
  const list = (formListData.value && formListData.value.length ? formListData.value : props.formConfig.formList) || [];
  return list.some((f: FormListItem) => (f.source || 'custom') === 'one') ? 'one' : 'custom';
});

/**
 * 切换表单模式后回写父组件持久化。
 * syncToParent() 内部以 `...props.formConfig` 展开构造新对象，
 * 因此 formConfig 里新增的 formSource 键会自动随保存链路上报，后端零改动
 * （整块 formConfig 由前端 JSON.stringify 写入 form_config text 列，后端原样存取）。
 */
function setFormSource() {
  syncToParent();
}
</script>

<template>
  <div class="form-management-panel">
    <NScrollbar style="max-height: 85vh">
      <!--
        外层用单个 NRadioGroup 纵向排列三块（共享表单块内无单选项，不受影响）。
        20261115-chenweihua：共享表单独占一行；【自定义表单】与【单表单模式】并排一行，
        窄屏时整块自动换行，既节省纵向空间又不会把控件挤成一团。
        两个 NRadio 同属这一个 NRadioGroup，天然互斥：选中一个，另一个自动取消。
        模式值持久化在 formConfig.formSource，同步链路由 syncToParent 的 ...props.formConfig 展开自动带上。
      -->
      <NRadioGroup
        :value="effectiveFormSource"
        @update:value="
          (val: string) => {
            formConfig.formSource = val;
            setFormSource();
          }
        "
      >
        <!--
          20261109 修复「三块挤在同一行」：纵向布局的 display / flex-direction 不能写在
          NRadioGroup 上 —— 那要依赖组件把 attrs 透传到根节点才生效，一旦外层样式
          （例如父级 .radio-group 的 `flex-direction: row !important`）或透传链路有变化，
          三块就回落到 naive-ui 默认的 inline-flex 横向排列。
          这里改用普通 div 承载纵向布局（普通元素的内联样式一定生效），
          NRadioGroup 只负责单选互斥，两者职责分开。
        -->
        <div style="margin-top: 15px; display: flex; flex-direction: column; align-items: flex-start; gap: 12px">
          <!-- 共享表单 -->
          <div style="display: flex; align-items: center; gap: 8px">
            <span>共享表单</span>
            <NSelect
              label-in-value
              style="width: 200px"
              placeholder="请选择共享步骤"
              clearable
              filterable
              :value="shareStepObj"
              :options="shareFormStepList"
              @update:value="onShareStepUpdate"
            />
          </div>

          <!-- 20261115-chenweihua：自定义表单与单表单模式并排一行，减少纵向占用（子块内仍可换行） -->
          <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 12px 24px">
            <!-- 自定义表单：与【单表单模式】二选一；未被单选框选中时整块置灰并屏蔽交互（不删数据、不改 formList） -->
            <div
              :class="{ 'form-mode-off': effectiveFormSource !== 'custom' }"
              style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap"
            >
              <NRadio value="custom">自定义表单</NRadio>
              <NSelect
                placeholder="选择表类型"
                style="width: 100px"
                filterable
                :value="customFormType"
                :options="customFormTypeOptions"
                @update:value="(val: string) => handleFormTypeChange('formType', val)"
              />

              <template v-if="customFormType === '2'">
                <NSelect
                  placeholder="文档类型"
                  style="width: 100px"
                  filterable
                  :value="customDocumentType"
                  :options="customDocumentTypeOptions"
                  @update:value="(val: string) => handleFormTypeChange('documentType', val)"
                />
                <!-- 【20261109 新增】在线文档：选一个文件作模板，模板另存副本，流程详情按该文件渲染 -->
                <template v-if="customDocumentType === '5'">
                  <NButton size="small" @click="openTemplatePicker('custom')">选择模板</NButton>
                  <NInput
                    :value="boundOnlineDocTemplate('custom')?.fileName || ''"
                    readonly
                    style="width: 160px"
                    placeholder="未选择模板"
                  />
                </template>
                <template v-else>
                  <NInput
                    :value="customFormObj.fileName"
                    readonly
                    style="width: 140px"
                    placeholder="选择文档"
                    @click="formOpen(1)"
                  />
                  <a href="#" @click.prevent="addDocument">添加</a>
                </template>
              </template>

              <!-- 【20261109 新增】超级表单：右侧选具体的超级表单实例（列表跨配置） -->
              <template v-if="customFormType === '6'">
                <NSelect
                  style="width: 320px"
                  filterable
                  clearable
                  remote
                  :loading="superFormLoading"
                  :options="superFormSelectOptions"
                  :value="boundSuperFormInstanceId('custom')"
                  placeholder="请选择超级表单实例"
                  @update:value="(val: string | null) => bindSuperFormInstance('custom', val)"
                  @search="handleSuperFormSearch"
                />
              </template>

              <template v-if="customFormType === '5'">
                <a href="#" @click.prevent="addDocument">添加</a>
              </template>

              <template v-if="customFormType === '1'">
                <NTreeSelect
                  multiple
                  :default-expand-all="true"
                  style="width: 400px"
                  filterable
                  placeholder="请选择要添加的表单"
                  :options="formopts"
                  :value="selectedfrmopts"
                  :dropdown-style="{ maxHeight: '400px', overflow: 'auto' }"
                  @update:value="addForm"
                />
              </template>

              <!-- 20261111-chenweihua：oa-office 表单，选一份含内容控件的文档（绑定副本，删除原文件不影响） -->
              <template v-if="customFormType === '7'">
                <NButton size="small" :loading="oaOfficeBinding" @click="openOaOfficePicker('custom')">
                  选择文档
                </NButton>
                <NInput
                  :value="boundOaOfficeDoc('custom')?.fileName || ''"
                  readonly
                  style="width: 200px"
                  placeholder="未选择文档"
                />
              </template>
            </div>

            <!-- 单表单模式：与【自定义表单】二选一；未被单选框选中时整块置灰并屏蔽交互（不删数据、不改 formList） -->
            <div
              :class="{ 'form-mode-off': effectiveFormSource !== 'one' }"
              style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap"
            >
              <NRadio value="one">单表单模式</NRadio>
              <NSelect
                placeholder="选择表类型"
                style="width: 100px"
                filterable
                :value="oneFormType"
                :options="oneFormTypeOptions"
                @update:value="(val: string) => handleFormTypeChange('oneFormType', val)"
              />

              <template v-if="oneFormType === '2'">
                <NSelect
                  placeholder="文档类型"
                  style="width: 100px"
                  filterable
                  :value="oneDocumentType"
                  :options="customDocumentTypeOptions"
                  @update:value="(val: string) => handleFormTypeChange('oneDocumentType', val)"
                />
                <!-- 【20261109 新增】在线文档：选一个文件作模板，模板另存副本，流程详情按该文件渲染 -->
                <template v-if="oneDocumentType === '5'">
                  <NButton size="small" @click="openTemplatePicker('one')">选择模板</NButton>
                  <NInput
                    :value="boundOnlineDocTemplate('one')?.fileName || ''"
                    readonly
                    style="width: 160px"
                    placeholder="未选择模板"
                  />
                </template>
                <template v-else>
                  <NInput
                    :value="oneFormObj.fileName"
                    readonly
                    style="width: 140px"
                    placeholder="选择文档"
                    @click="formOpen(2)"
                  />
                </template>
              </template>

              <!-- 【20261109 新增】超级表单：右侧选具体的超级表单实例（列表跨配置） -->
              <template v-if="oneFormType === '6'">
                <NSelect
                  style="width: 320px"
                  filterable
                  clearable
                  remote
                  :loading="superFormLoading"
                  :options="superFormSelectOptions"
                  :value="boundSuperFormInstanceId('one')"
                  placeholder="请选择超级表单实例"
                  @update:value="(val: string | null) => bindSuperFormInstance('one', val)"
                  @search="handleSuperFormSearch"
                />
              </template>

              <template v-if="oneFormType === '1'">
                <NTreeSelect
                  multiple
                  :default-expand-all="true"
                  style="width: 400px"
                  filterable
                  placeholder="请选择表单绑定所有步骤"
                  :options="formopts"
                  :value="selectedOnefrmopts"
                  :dropdown-style="{ maxHeight: '400px', overflow: 'auto' }"
                  @update:value="addOneForm"
                />
              </template>

              <!-- 20261111-chenweihua：oa-office 表单，选一份含内容控件的文档（绑定副本，删除原文件不影响） -->
              <template v-if="oneFormType === '7'">
                <NButton size="small" :loading="oaOfficeBinding" @click="openOaOfficePicker('one')">选择文档</NButton>
                <NInput
                  :value="boundOaOfficeDoc('one')?.fileName || ''"
                  readonly
                  style="width: 200px"
                  placeholder="未选择文档"
                />
              </template>
            </div>
          </div>
        </div>
      </NRadioGroup>

      <div style="margin-top: 15px">
        <NForm
          label-placement="top"
          style="background: rgb(var(--container-bg-color)); padding: 16px; border-radius: 4px"
        >
          <!-- 第一行：表单设置 + 是否显示表单标题栏 + 非默认表单位置 + 公共模式 同一行显示 -->
          <div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start">
            <!-- 表单设置 -->
            <NFormItem label="表单设置:" style="margin-bottom: 0">
              <NRadioGroup
                :value="effectiveFormDisplay"
                style="margin-left: 20px"
                @update:value="
                  (val: string) => {
                    formConfig.formDisplay = val;
                    setFormDisplay();
                  }
                "
              >
                <NRadio value="splice">
                  拼接显示
                  <NButton text type="success" size="small" style="margin-left: 5px" @click.stop="setFormSplice">
                    设置
                  </NButton>
                </NRadio>
              </NRadioGroup>
            </NFormItem>

            <!-- 是否显示表单标题栏 -->
            <NFormItem label="是否显示表单标题栏:" style="margin-bottom: 0">
              <NCheckboxGroup
                :value="effectiveFormTitleDisplay"
                style="margin-left: 20px"
                @update:value="
                  (val: string[]) => {
                    formConfig.formTitleDisplay = val;
                    setFormTitleDisplay();
                  }
                "
              >
                <NCheckbox value="PC">PC</NCheckbox>
                <NCheckbox value="APP">APP</NCheckbox>
              </NCheckboxGroup>
            </NFormItem>

            <!-- 非默认表单位置 -->
            <NFormItem label="非默认表单位置:" style="margin-bottom: 0">
              <NSelect
                placeholder="请选择"
                style="width: 120px; padding-top: 5px"
                filterable
                :value="effectiveTabPosition"
                :options="[
                  { label: '上', value: 'top' },
                  { label: '左', value: 'left' },
                  { label: '右', value: 'right' },
                  { label: '下', value: 'bottom' }
                ]"
                @update:value="
                  (val: string) => {
                    formConfig.tabPosition = val;
                    setTabPosition();
                  }
                "
              />
            </NFormItem>

            <!--
 公共模式：当前仅"拼接显示"一种模式，因此该区域默认始终展示。
                 保留 NFormItem 作为视觉分组，避免破坏后续如果新增"合并/分页显示"模式的扩展能力。 
-->
            <NFormItem v-if="effectiveFormDisplay === 'splice'" label="公共模式:" style="margin-bottom: 0">
              <NCheckboxGroup
                :value="effectivePublicMode"
                style="margin-left: 20px"
                @update:value="
                  (val: string[]) => {
                    formConfig.publicMode = val;
                    setPublicMode();
                  }
                "
              >
                <NCheckbox value="attachment">公共附件</NCheckbox>
                <NCheckbox value="opinion">意见</NCheckbox>
                <NCheckbox value="relatedData">相关数据</NCheckbox>
              </NCheckboxGroup>
            </NFormItem>
          </div>

          <!-- 表单列表 -->
          <NFormItem label="表单列表(只能设置一个默认表单)" style="margin-top: 15px">
            <NDataTable
              :pagination="false"
              :row-key="(row: FormListItem) => row.formId"
              :columns="formColumnList"
              :data="formListData"
              :row-props="formRowClick"
              :body-style="{ maxHeight: '300px', overflow: 'auto' }"
              :row-class-name="formRowClassName"
              size="small"
            />
          </NFormItem>

          <!-- 多表单设置 -->
          <NFormItem v-if="showMoreFormSetting" label="多表单设置:" style="margin-top: 15px">
            <NRadioGroup
              :value="effectiveMoreFormPosition"
              style="margin-left: 20px"
              @update:value="
                (val: string) => {
                  formConfig.moreFormPosition = val;
                  setMoreFormPosition();
                }
              "
            >
              <NRadio value="formRight">在表单tab右边</NRadio>
              <NRadio value="topRight">在顶部右边</NRadio>
            </NRadioGroup>
          </NFormItem>

          <!-- 表单组件设置 -->
          <div
            v-if="showFormFieldSetting"
            style="margin-top: 15px; background: rgb(var(--container-bg-color)); padding: 16px; border-radius: 4px"
          >
            <div style="display: inline-flex; align-items: center; gap: 10px">
              <span style="font-weight: 500">
                {{ isOaOfficeFieldTable ? '字段权限 全选：' : '组件属性设置 全选：' }}
              </span>
              <!-- 20261111-chenweihua：oa-office 字段来自文档内容控件，只配置 可写/可见/可复制 -->
              <template v-if="isOaOfficeFieldTable">
                <NCheckbox
                  v-for="flag in oaOfficeAllFlags"
                  :key="flag.key"
                  :checked="flag.checked"
                  :indeterminate="flag.indeterminate"
                  @update:checked="(val: boolean) => toggleAllOaOfficeFlag(flag.key, val)"
                >
                  {{ flag.label }}
                </NCheckbox>
              </template>
              <NRadioGroup
                v-else
                style="display: inline-flex; gap: 12px"
                @update:value="(val: string) => setFormFieldAttriAll(val)"
              >
                <NRadio value="not">无</NRadio>
                <NRadio value="required">必填</NRadio>
                <NRadio value="readOnly">只读</NRadio>
                <NRadio value="secret">保密</NRadio>
                <NRadio value="hidden">隐藏</NRadio>
              </NRadioGroup>
            </div>
            <NDataTable
              :pagination="false"
              :row-key="(row: FormFieldItem) => row.fieldId"
              :columns="formFieldListColumns"
              :data="formColumnData"
              :expanded-row-keys="expandedRowDataStorageKeys"
              :expandable="{ expandedRowRender }"
              size="small"
              :bordered="true"
              style="margin-top: 10px"
            />
            <div v-if="formColumnData.length === 0" style="margin-top: 8px; color: #999; font-size: 12px">
              该表单暂无字段，请检查表单设计是否已保存字段。
            </div>
          </div>
        </NForm>
      </div>

      <NEmpty
        v-if="!showFormFieldSetting && formListData.length === 0"
        description="请先添加表单"
        style="margin: 40px 0"
      />
    </NScrollbar>

    <!-- 字段联动配置弹窗 -->
    <FormFieldAttriLink ref="formFieldAttriLinkModal" @ok="attriLinkOk" />

    <SpliceStepForm ref="spliceStepFormModal" @ok="spliceStepFormOk" />

    <SetUploadFileStorageName ref="setUploadFileStorageModal" @ok="attachStorageTagOk" />

    <SetDataSourceDataBase ref="setDataSourceDatabaseModal" @ok="databaseOk" />

    <ProcessSetExcel ref="processSetExcelModal" @ok="processSetExcelOk" />

    <LinkExpression ref="linkExpressionModal" @ok="handleLinkExpressionOk" />

    <DatabaseConnectionConfig ref="databaseConnectionModal" @confirm="handleDatabaseConnectionConfirm" />

    <!--
      【20261109 新增】在线文档模板的文件选择器（文件管理模块的选择器）。
      确认后不直接用原文件，而是调后端复制接口另存副本 —— 原文件以后在文件管理里被删除，模板仍然可用。
    -->
    <FileSelector
      v-model="templatePickerVisible"
      :title="templatePickerTitle"
      :allow-multiple="false"
      :allow-folder="false"
      @confirm="handleTemplatePicked"
    />
  </div>
</template>

<style scoped>
.form-management-panel {
  /* 20261115-chenweihua：左右内边距归零，内容与上方 tab 内容区左右对齐 */
  padding: 0 0 16px;
}

/*
 * 表单模式互斥单选：未被选中的那一块整体置灰、屏蔽交互。
 * 关键：只屏蔽「除 NRadio 以外」的直接子元素（NSelect / NInput / NTreeSelect / <a>），
 * 必须放行 NRadio 本身，否则未选中的块再也点不动，形成死锁。
 * naive-ui 的 NRadio 根元素是 <label class="n-radio">，且子组件根节点会继承本组件的
 * scoped 属性，因此 `.form-mode-off > :not(.n-radio)` 能精确命中块内全部可交互控件，
 * 不依赖内联样式、也不需要在块内再多包一层 div（避免整块重新缩进带来的破坏风险）。
 */
.form-mode-off > :not(.n-radio) {
  opacity: 0.5;
  pointer-events: none;
}

:deep(.n-data-table) {
  font-size: 13px;
}

/* "默认表单"单元格内的三个 checkbox 现在与 旧tr 一致，在同一行显示，
   用 span 包裹，CSS 允许自然换行。 */
:deep(td.col-default-form) {
  white-space: normal;
}

:deep(.col-default-form) {
  white-space: normal;
  vertical-align: top;
}

/* 20260706-陈伟华-修复：颜色选择器在 form-management-panel 任何单元格内都不应被撑宽。
   naive-ui 默认 .n-color-picker-trigger 是 28px，但父级 <td> 应用了 white-space:nowrap 时，
   控件内部 swatch 区域仍然可能撑大，把整列撑到 280px+。
   锁定 trigger 宽度为 28px + 容器 inline-flex + 取消 nowrap 即可收敛。 */
:deep(.form-management-panel .n-color-picker-trigger) {
  min-width: 28px;
  max-width: 28px;
  width: 28px;
}
:deep(.form-management-panel .n-color-picker) {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}

/* 20260706-陈伟华-属性设置列（attriSet）行内排版：
   - 容器用 flex + nowrap 保持单行，水平基线对齐；
   - Color Picker 单元格锁定 28px 不被内部 swatch 撑开；
   - Radio/Checkbox 文字靠基线对齐，删掉 legacy 的 position:absolute / top:xx hack。 */
:deep(.form-mgmt-attri-row) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 4px;
  line-height: 34px;
  white-space: nowrap;
}
:deep(.form-mgmt-attri-row .n-radio-group) {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 0;
}
:deep(.form-mgmt-attri-row .n-radio) {
  margin-right: 0;
}
:deep(.form-mgmt-attri-row .form-mgmt-color-cell) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  min-width: 28px;
  max-width: 28px;
  margin: 0 4px;
  height: 28px;
}
:deep(.form-mgmt-attri-row .n-checkbox) {
  margin-left: 6px;
}

/* 20260706-陈伟华-初始数据来源列（initDataSource）：
   - 旧tr（legacyConfig）render 容器用 lineHeight: 28px 强制每行 28px，
     但 NSelect/NInput 默认 32px 行高 > 28px，导致 cell 撑高 + 多余空行。
   - 改为 flex 流式布局，让控件根据内容自适应高度，cell 高度跟随实际内容。
   - 「默认值：xxx」是一行；「数据项：xxx」是另一行（通过 br 自然换行）。
   - 控件统一 size="small"（22px 行高），比原 lineHeight:28px 更紧凑。 */
:deep(.form-mgmt-init-data-source) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  line-height: 1;
  padding: 2px 0;
}
:deep(.form-mgmt-init-data-source > .n-select, .form-mgmt-init-data-source > .n-input) {
  margin-right: 0;
}
:deep(.form-mgmt-init-data-source > span) {
  white-space: nowrap;
}
/* 保留 br 换行（radio/checkbox/select 等有数据项时用 br 自然换行） */

:deep(.n-form-item) {
  margin-bottom: 0;
}

:deep(.n-form-item .n-form-item-label) {
  padding-right: 12px;
}

:deep(.mgr10) {
  margin-right: 10px;
}
/* 当前激活的表单行：淡蓝背景 + 左侧高亮条，提醒用户"下方字段表格"对应哪一行 */
:deep(.form-row-active) {
  background-color: rgb(var(--primary-color) / 0.06) !important;
}
:deep(.form-row-active:hover) {
  background-color: #d6eaff !important;
}
</style>
