<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, NSpin, useMessage } from 'naive-ui';
import { Crud as AvueCrud } from '@smallwei/avue';
import '@smallwei/avue/lib/index.css';
import '@/assets/styles/avue-isolated.scss';
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';
import { type AvueConfigRecord, fetchAvueConfigDetail } from '@/service/api/avue/config';
import {
  type AvueBindingVO,
  fetchDataAdd,
  fetchDataEdit,
  fetchDataImport,
  fetchDataPage,
  fetchDataRef,
  fetchDataRemove,
  fetchGetBinding
} from '@/service/api/avue/binding';
import { exportToExcel } from '@/composables/useExport';
import { readExcelWorkbook, worksheetToRows } from '@/utils/excel';
// 20261003-chenweihua：optionJson 由配置器以可逆序列化保存（函数编码为 {__fn__}），
// 运行时必须走 parseAvueOption 还原 formatter/rowClassName/spanMethod 等函数，
// 否则表格实例与配置时不一致
import { parseAvueOption } from '@/utils/avueOption';
import { formatSecurityWarnings, scanAvueOptionJsonSecurity } from '@/utils/avueOptionSecurity';
import { type SummaryMap, toSummaryRow } from '@/views/avuetable/summary';
// 20261015 迁移：旧版全局 UserSelectorModal 已删除，自由流选人改用 design 版 UserSelector
// （命令式 ref.show(已选) 打开、@confirm/@cancel 取结果；id 为归一化后的字符串）
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import {
  type AvueColumn,
  buildCascadeMap,
  buildExportColumns,
  buildRowValue,
  fetchAllRows,
  parseImportSheet
} from './excel';
import type { CrudDataSource, CrudOpResult, CrudPageParams } from './dataSource';

// 20261003-chenweihua：Avue 表格运行时页（A7）
// 从配置器导出的 option 渲染表格，数据走 /avue/data，新建行为按绑定分发：
// crud 直存 / freeflow 选人提交 / process 调后端钩子发起流程（行操作仅查看）。

const props = withDefaults(
  defineProps<{
    /**
     * 数据源。
     * 20261108-chenweihua：不传则用组件内置的 avue 公共数据源（绑定表），
     * 传了则分页 / 新增 / 编辑 / 删除 / 导出全部走注入的数据源。
     * 组件本身不认识任何具体业务 —— 超级表单实例表格只是这个契约的一个实现。
     */
    dataSource?: CrudDataSource | null;
    /**
     * 显式指定 avue 配置 ID。
     * 20261108-chenweihua：注入数据源时仍要用它取列定义（optionJson），
     * 所以这个 prop 与数据源是**两件事**：配置给列，数据源给数据。
     */
    avueConfigId?: string;
    /** 嵌入模式：不套 NCard 外壳，供 tab 内嵌 */
    embedded?: boolean;
    /**
     * 是否显示工具栏左侧的表格标题（avue 配置名）。
     * 20261108-chenweihua：超级表单实例页把表格放在左侧竖排 tab 里，
     * 标题已经在 tab 上出现，工具栏里再显示一次就是重复，故此处可关掉。
     */
    showTitle?: boolean;
    /**
     * 是否显示工具栏（新增 / 刷新 / 导入 / 导出）。
     * 20261108-chenweihua：默认显示 —— 工具栏那一行在表格右上角，
     * 与 avue 的刷新 / 列 / 搜索 / 网格图标按钮同一行。
     */
    showToolbar?: boolean;
  }>(),
  { dataSource: null, avueConfigId: '', embedded: false, showTitle: true, showToolbar: true }
);

defineOptions({ name: 'AvueTableCrud' });

const route = useRoute();
const message = useMessage();

const ready = ref(false);
const configId = ref('');
const config = ref<AvueConfigRecord | null>(null);
const binding = ref<AvueBindingVO | null>(null);
const loading = ref(false);
const errorMsg = ref('');

/**
 * 是否参与 avue 的「绑定行为」分发（自由流选人 / 发起流程）。
 * <p>
 * 20261108-chenweihua：独立数据源没有 avue 绑定记录，注入方通过 capabilities 声明关掉它；
 * 不传 capabilities 时按公共数据源处理（行为与改造前完全一致）。
 */
const useBindingBehavior = computed(() => props.dataSource?.capabilities?.useBindingBehavior !== false);

/** 是否提供 Excel 导入（独立数据源可能没有导入接口） */
const importable = computed(() => props.dataSource?.capabilities?.importable !== false);

const tableData = ref<Record<string, any>[]>([]);
const page = ref({ total: 0, currentPage: 1, pageSize: 20 });
const sortField = ref('');
const sortOrder = ref('');
const searchParams = ref<Record<string, any>>({});
// G4：列汇总（后端在配置了汇总列时随分页返回；物理列=全量 SQL 口径，公式列=当前页口径）
const summary = ref<SummaryMap | null>(null);

// 解析后的 option；process 行为下禁用编辑/删除、显示查看，按钮文案随行为变化
const option = computed(() => {
  if (!config.value?.optionJson) return { column: [] };
  try {
    // 可逆解析：还原配置器保存的函数型配置，旧格式（无函数标记）原样兼容
    const parsed = parseAvueOption(config.value.optionJson);
    // 20261017-chenweihua：配置中的 __fn__ 函数体在此被 new Function 还原并执行——
    // 若配置被越权写入恶意代码，这里就是执行点。仅 console.warn 留审计痕迹，
    // 不弹 UI（每次看表格都弹告警会变成狼来了）；告警 UI 在配置器导入/加载/保存处。
    const secWarnings = scanAvueOptionJsonSecurity(config.value.optionJson);
    if (secWarnings.length > 0) {
      console.warn(formatSecurityWarnings(secWarnings, '当前表格配置'), secWarnings);
    }
    if (!parsed.column || !Array.isArray(parsed.column)) parsed.column = [];
    // G4：有汇总数据才开启合计行（option 与 ref 联动，避免空表也渲染合计行）
    parsed.showSummary = Boolean(summary.value);
    // G3：级联列由运行时托管选项——去掉 dicUrl（避免 avue 拿裸 URL 发请求），
    // 选项在表单值变化时由 onFieldChange 按父字段值动态拉取
    for (const col of parsed.column) {
      if (col && col.cascadeFrom) {
        col.dicData = [];
        delete col.dicUrl;
      }
    }
    // 20261108：内置「新增」按钮位于工具栏左侧，按需求统一移到右侧插槽，这里关闭内置按钮，
    // 文案仍按绑定行为区分（见 addBtnText），点击走 crudRef.rowAdd，逻辑与内置按钮一致
    parsed.addBtn = false;
    // 20261108：搜索区默认收起（工具栏搜索图标不高亮），且不再渲染「搜索/清空」按钮行，
    // 改为用户输入后 1.5 秒自动搜索（见 onSearchInput）
    parsed.searchShow = false;
    parsed.searchBtn = false;
    parsed.emptyBtn = false;
    const behavior = binding.value?.addBehavior || 'crud';
    if (behavior === 'process') {
      parsed.editBtn = false;
      parsed.delBtn = false;
      parsed.viewBtn = true;
    }
    return parsed;
  } catch {
    return { column: [] };
  }
});

const addBehavior = computed(() => {
  // 独立数据源没有 avue 绑定关系，不参与自由流/流程发起分发
  if (!useBindingBehavior.value) return 'crud';
  return binding.value?.addBehavior || 'crud';
});

/** 自定义「新增」按钮文案：保留内置按钮按绑定行为变化的语义 */
const addBtnText = computed(() => {
  if (addBehavior.value === 'process') return '发起流程';
  if (addBehavior.value === 'freeflow') return '新建并流转';
  return '新增';
});

// ===================== 数据加载 =====================

// P1-7：请求序号——快速翻页/连续搜索时，后发的请求先返回会覆盖新状态；
// 每次请求抢占序号，回包只认最新序号，过期响应直接丢弃（防止旧数据盖新数据）
let dataSeq = 0;

/**
 * 公共数据源：走 avue 的绑定表（/avue/data/*）。
 * <p>
 * 20261108-chenweihua：这是组件的**默认**数据源，行为与改造前完全一致；
 * 注入方传 props.dataSource 时整个组件改走注入方，这里就完全不参与。
 */
const publicDataSource: CrudDataSource = {
  async page(params: CrudPageParams) {
    const { data, error } = await fetchDataPage(configId.value, {
      page: params.page,
      limit: params.limit,
      sortField: params.sortField,
      sortOrder: params.sortOrder,
      ...params.filters
    });
    // 20261108-chenweihua：公共数据源保持改造前的错误语义 ——
    // 业务失败时把 error 交回组件，由组件弹提示并**保留原有表格数据**（不清空）。
    return {
      records: data?.records || [],
      total: data?.total || 0,
      summary: data?.summary ?? null,
      error
    };
  },
  async create(row: Record<string, any>): Promise<CrudOpResult> {
    const { error } = await fetchDataAdd(configId.value, row);
    return { error };
  },
  async update(rowId: string, row: Record<string, any>): Promise<CrudOpResult> {
    const { error } = await fetchDataEdit(configId.value, rowId, row);
    return { error };
  },
  async remove(rowIds: string[]): Promise<CrudOpResult> {
    const { error } = await fetchDataRemove(configId.value, rowIds);
    return { error };
  },
  fetchAll(filters: Record<string, any>): Promise<Record<string, any>[]> {
    return fetchAllRows(configId.value, filters);
  }
};

/** 生效的数据源：注入优先，否则用公共数据源 */
const effectiveDataSource = computed<CrudDataSource>(() => props.dataSource ?? publicDataSource);

async function loadData() {
  if (!configId.value) return;
  dataSeq += 1;
  const seq = dataSeq;
  loading.value = true;
  try {
    const payload = await effectiveDataSource.value.page({
      page: page.value.currentPage,
      limit: page.value.pageSize,
      sortField: sortField.value,
      sortOrder: sortOrder.value,
      filters: searchParams.value
    });
    if (seq !== dataSeq) return; // 已被更新的请求取代，丢弃过期响应
    // 20261108-chenweihua：与改造前一致 —— 取数失败时弹提示并**保留原有表格数据**（不清空）
    if (payload.error) {
      message.error(payload.error.message || '数据加载失败');
      return;
    }
    tableData.value = payload.records;
    page.value.total = payload.total;
    summary.value = payload.summary;
  } catch (e) {
    // 20261108-chenweihua：后端返回业务失败（HTTP 200 + code≠成功）时，flatRequest 会直接 reject
    // （AxiosError: the backend request error），不会走上面的 { error } 分支。
    // 全局 onError 已弹过一次具体提示。
    // ⚠️ 公共数据源（avue 独立预览页）保持改造前的行为 —— 异常继续往上抛，
    //    不在这里吞掉（改造前 loadData 没有 catch，错误会以未捕获 rejection 暴露）。
    //    只有**注入数据源**（超级表单实例表格）才在这里兜住并留排查日志。
    if (!props.dataSource) throw e;
    // eslint-disable-next-line no-console
    console.error('[avuetable] 数据加载失败：', e);
  } finally {
    if (seq === dataSeq) loading.value = false;
  }
}

// G4：把后端 summary 映射成 el-table 汇总行（透传给 @smallwei/avue 的 summaryMethod prop）
function summaryMethod(param: { columns: Array<{ property?: string }> }) {
  return toSummaryRow(param.columns, summary.value);
}

function onLoad(p: any, sort?: any) {
  page.value.currentPage = p?.currentPage || 1;
  page.value.pageSize = p?.pageSize || 20;
  if (sort?.prop) {
    sortField.value = sort.prop;
    // avue 排序状态 → 后端排序方向；无排序时清空
    if (sort.order === 'ascending') {
      sortOrder.value = 'asc';
    } else if (sort.order === 'descending') {
      sortOrder.value = 'desc';
    } else {
      sortOrder.value = '';
    }
  }
  loadData();
}

function onSearch(params: any, done?: any) {
  searchParams.value = params || {};
  page.value.currentPage = 1;
  loadData();
  done?.();
}

// ===================== G3 级联引用（子列选项随父字段选中值动态过滤） =====================
const crudRef = ref<any>(null);

/**
 * 工具栏「新增」：内置按钮已在 option 中关闭（addBtn=false），
 * 这里调用 avue-crud 暴露的 rowAdd，复用同一套新增弹窗与校验逻辑。
 */
function onAddRow() {
  crudRef.value?.rowAdd?.();
}

/** 搜索表单模型：avue-crud 通过 update:search 把最新输入同步到这里 */
const searchModel = ref<Record<string, any>>({});
let searchTimer: ReturnType<typeof setTimeout> | null = null;
/** 上一次搜索表单快照：用于区分“初始化回写”和用户真正的输入 */
let lastSearchSnapshot: string | null = null;

/**
 * 搜索表单任意字段变化 → 1.5 秒内无新输入才触发一次搜索，避免逐字请求接口。
 * 首次回调只是表单初始化回写（与默认值相同），仅记录基线，不做多余请求。
 * 触发时优先走 avue 的 searchChange，保证 searchProp 等字段映射规则与点「搜索」一致。
 */
function onSearchInput(val: Record<string, any>) {
  searchModel.value = val || {};
  const snapshot = JSON.stringify(searchModel.value);
  if (lastSearchSnapshot === null) {
    lastSearchSnapshot = snapshot;
    return;
  }
  if (snapshot === lastSearchSnapshot) return;
  lastSearchSnapshot = snapshot;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchTimer = null;
    if (typeof crudRef.value?.searchChange === 'function') {
      crudRef.value.searchChange(searchModel.value, () => {});
      return;
    }
    onSearch(searchModel.value);
  }, 1500);
}

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

async function onFieldChange(form: Record<string, any>) {
  if (!configId.value) return;
  // 级联引用走 avue 公共绑定表的字典接口，独立数据源没有对应绑定，跳过
  if (!useBindingBehavior.value) return;
  const cascades = buildCascadeMap((option.value.column || []) as AvueColumn[]);
  if (cascades.size === 0) return;
  const crud = crudRef.value;
  if (!crud) return;
  // 各子列选项互不依赖，并行拉取；父字段无值 → 空选项，有值 → 后端按 filterFromRow 过滤
  // P2-2：allSettled——单个子列请求失败（网络异常/后端报错）不阻塞其余子列更新
  const settled = await Promise.allSettled(
    [...cascades.entries()].map(async ([childProp, parentProp]) => {
      const rowValue = buildRowValue(form || {}, parentProp);
      const { data, error } = await fetchDataRef(configId.value, childProp, {
        rowValue
      });
      return { childProp, options: error ? null : data || [] };
    })
  );
  // 失败/被拒的子列保留原选项（不更新），成功的子列才刷新
  for (const r of settled) {
    if (r.status === 'fulfilled' && r.value.options !== null) {
      crud.updateDic(r.value.childProp, r.value.options);
    }
  }
}

// ===================== G3 Excel 导出 / 导入 =====================
function exportName() {
  return config.value?.configName || '表格数据';
}

/**
 * 导出用的全量取数：走数据源。
 * <p>
 * 20261108-chenweihua：原来这里按「实例模式/公共模式」分两套，
 * 现在统一由数据源负责 —— 公共数据源内部走 avue 的 fetchAllRows，
 * 独立数据源自己按分页循环拉全量（后端单页有上限）。
 */
async function onExport() {
  const columns = buildExportColumns((option.value.column || []) as AvueColumn[]);
  const rows = await effectiveDataSource.value.fetchAll(searchParams.value);
  if (rows.length === 0) {
    message.warning('没有可导出的数据');
    return;
  }
  await exportToExcel({ data: rows, columns, fileName: exportName() });
  message.success('导出成功');
}

const fileInput = ref<HTMLInputElement | null>(null);

function onImportClick() {
  fileInput.value?.click();
}

async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  // 旧版 .xls（BIFF）exceljs 不支持：明确提示另存，不要走到解析报错
  if (/\.xls$/i.test(file.name)) {
    message.warning('暂不支持旧版 .xls 格式，请在 Excel 中另存为 .xlsx 后导入');
    return;
  }
  // exceljs 体积较大，与 useExport 一致采用按需加载，避免打进首屏 chunk
  const workbook = await readExcelWorkbook(await file.arrayBuffer());
  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    message.warning('文件中没有工作表');
    return;
  }
  const sheetRows = worksheetToRows(worksheet);
  const rows = parseImportSheet(sheetRows, (option.value.column || []) as AvueColumn[]);
  if (rows.length === 0) {
    message.warning('未解析到有效数据（请确认表头与列标签一致）');
    return;
  }
  const { data, error } = await fetchDataImport(configId.value, rows);
  if (error) {
    message.error(error.message || '导入失败');
    return;
  }
  message.success(`导入完成：${data?.success ?? 0}/${data?.total ?? rows.length} 条`);
  loadData();
}

// ===================== 自由流选人（收件人必填、抄送人可选） =====================
// 20261015：design 版为命令式选择器，两个弹窗各用一个组件 ref（收件人 / 抄送人）。
const targetUserSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const ccUserSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const targetUsers = ref<any[]>([]);
const ccUsers = ref<any[]>([]);
const pendingRow = ref<any>(null);

// ===================== 增删改 =====================
async function onRowSave(row: any, done: any, loadingFn: any) {
  try {
    if (addBehavior.value === 'freeflow') {
      // 先关闭 avue 表单弹窗，收集收件人/抄送人后再提交
      pendingRow.value = row;
      done();
      targetUserSelectorRef.value?.show([]);
      return;
    }
    const { error } = await effectiveDataSource.value.create(row);
    if (error) {
      message.error(error.message || '保存失败');
      loadingFn();
      return;
    }
    message.success('保存成功');
    done();
    loadData();
  } catch (e: any) {
    message.error(e?.message || '保存失败');
    loadingFn();
  }
}

// max-params：row-update 是 avue 组件固定回调契约 (row, index, done, loading)，参数不可再减
// eslint-disable-next-line max-params
async function onRowUpdate(row: any, _index: any, done: any, loadingFn: any) {
  try {
    const { error } = await effectiveDataSource.value.update(String(row.id), row);
    if (error) {
      message.error(error.message || '更新失败');
      loadingFn();
      return;
    }
    message.success('更新成功');
    done();
    loadData();
  } catch (e: any) {
    message.error(e?.message || '更新失败');
    loadingFn();
  }
}

async function onRowDel(row: any, done: any) {
  try {
    const { error } = await effectiveDataSource.value.remove([String(row.id)]);
    if (error) {
      message.error(error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    done();
    loadData();
  } catch (e: any) {
    message.error(e?.message || '删除失败');
  }
}

// ===================== 自由流提交 =====================
/**
 * 收件人选择结束（confirm 与 cancel 都进入这里，等价于旧版「弹窗关闭即校验」语义）：
 * 未选人 → 警告并重新打开收件人选择（自由流必须有收件人，不允许跳过）；
 * 已选人 → 打开抄送人选择（可为空）。
 */
function finalizeTo() {
  if (targetUsers.value.length === 0) {
    message.warning('自由流必须至少选择一名收件人');
    targetUserSelectorRef.value?.show([]);
    return;
  }
  ccUserSelectorRef.value?.show(ccUsers.value);
}

function handleToConfirm(users: any[]) {
  targetUsers.value = users;
  finalizeTo();
}

function handleToCancel() {
  finalizeTo();
}

/**
 * 抄送人选择结束：抄送是可选步骤，confirm/cancel 均直接提交自由流
 * （与旧版「关闭抄送弹窗即 submit」行为一致）。
 */
function handleCcConfirm(users: any[]) {
  ccUsers.value = users;
  submitFreeflow();
}

function handleCcCancel() {
  submitFreeflow();
}

async function submitFreeflow() {
  if (!pendingRow.value) return;
  const { error } = await fetchDataAdd(configId.value, {
    ...pendingRow.value,
    _freeflow: {
      targetUsers: targetUsers.value.map(u => u.id),
      ccUsers: ccUsers.value.map(u => u.id)
    }
  });
  if (error) {
    message.error(error.message || '提交失败');
    return;
  }
  message.success('已提交给收件人');
  pendingRow.value = null;
  targetUsers.value = [];
  ccUsers.value = [];
  loadData();
}

// ===================== 初始化 =====================
async function loadConfig() {
  const { data, error } = await fetchAvueConfigDetail(configId.value);
  if (error || !data) {
    errorMsg.value = error?.message || '配置不存在';
    message.error(errorMsg.value);
    return;
  }
  config.value = data;
}

async function loadBinding() {
  // 独立数据源没有 avue 绑定关系，不读绑定信息（也不参与绑定行为分发）
  if (!useBindingBehavior.value) return;
  const { data } = await fetchGetBinding(configId.value);
  // 20261108-chenweihua：不能直接用 `if (data)` 判断有没有绑定。
  // 原因：后端「未绑定」时返回的是 R{data:null}，而 request 的 transform 在 data 为 null 时
  // 会把**整个 R 对象**（{code,msg,data:null}）当成 data 返回——它是真值，
  // 直接判真值会把「未绑定」误判成「已绑定」，绑定行为（自由流选人 / 发起流程）就会按错的分支走。
  // 这里按「拿到的东西是不是一个真正的绑定对象」来判断：带 code/msg 的才是 R 包装，取它的 data。
  // ⚠️ 这里**不**改「未绑定时不渲染表格」——那是 avue 独立预览页原有的行为，不要动。
  const raw = data as unknown;
  const payload =
    raw && typeof raw === 'object' && 'code' in raw && 'msg' in raw ? (raw as { data?: unknown }).data : raw;
  if (payload) {
    binding.value = payload as typeof binding.value;
  }
}

onMounted(async () => {
  await ensureElementPlusReady();
  // 20261108-chenweihua：保持改造前的就绪时机 —— 先 ready，表格容器只被「配置是否加载到」把住。
  // 之前改成「配置与绑定都查完才 ready」，会让 avue 独立预览页多等一个绑定请求才出表格（行为被改掉了）。
  ready.value = true;
  // 20261104-chenweihua：配置 id 兼容三种传法——
  // /avuetable/crud?configId=xxx（查询参数，菜单入口）、/avue-config/preview/:id（路由参数，预览页复用本组件）、
  // 20261108-chenweihua：实例详情页没有路由参数，改为由 props.avueConfigId 传入
  const cid = String(props.avueConfigId || route.query.configId || route.params.id || '');
  if (!cid) {
    errorMsg.value = '缺少 configId 参数';
    message.error(errorMsg.value);
    return;
  }
  configId.value = cid;
  await Promise.all([loadConfig(), loadBinding()]);
  // avue-crud 挂载后会自动触发 on-load 加载首屏数据
});

/**
 * 20261108-chenweihua：把工具栏的动作暴露给外层。
 * <p>
 * 工具栏那一行留在表格右上角（与 avue 内置图标按钮同行），
 * 这里额外暴露一份方法，便于将来做页面级操作时复用同一套动作。
 */
defineExpose({
  /** 打开 avue 的新增行弹窗 */
  onAddRow,
  /** 重新拉取当前页数据 */
  refresh: loadData,
  /** 导出当前数据源的全部行 */
  onExport
});
</script>

<template>
  <div class="avue-runtime-page">
    <NCard :bordered="false" :class="{ 'avue-card--embedded': embedded }">
      <NSpin :show="loading">
        <div v-if="ready && config && option.column.length > 0" class="avue-crud-container">
          <component
            :is="AvueCrud"
            ref="crudRef"
            :data="tableData"
            :option="option"
            :page="page"
            :summary-method="summaryMethod"
            :search="searchModel"
            @update:search="onSearchInput"
            @on-load="onLoad"
            @search-change="onSearch"
            @change="onFieldChange"
            @row-save="onRowSave"
            @row-update="onRowUpdate"
            @row-del="onRowDel"
          >
            <!--
 20261108：标题放到工具栏左侧（原内置「新增」的位置）
                 20261108-chenweihua：showTitle=false 时不渲染（标题已在左侧竖排 tab 上出现）
-->
            <template v-if="showTitle && showToolbar" #menu-left>
              <span class="avue-crud-title">{{ config?.configName || '数据表格' }}</span>
            </template>
            <!--
 20261108：新增/刷新/导入/导出统一放到工具栏右侧，与 avue 的圆形图标按钮同处一行
                 20261108-chenweihua：showToolbar=false 时整行不渲染（默认显示，这一行在表格右上角）
-->
            <template v-if="showToolbar" #menu-right>
              <NButton size="small" type="primary" @click="onAddRow">{{ addBtnText }}</NButton>
              <NButton size="small" @click="loadData">刷新</NButton>
              <!-- G3：导入仅 crud 直存放行（freeflow/process 有流程语义，后端拒绝绕过）；导出对所有行为可用 -->
              <!-- 20261108-chenweihua：导入能力由数据源声明（独立数据源可能没有导入接口） -->
              <template v-if="addBehavior === 'crud' && importable">
                <NButton size="small" @click="onImportClick">导入</NButton>
                <input ref="fileInput" type="file" accept=".xlsx" class="avue-file-input" @change="onImportFile" />
              </template>
              <NButton size="small" @click="onExport">导出</NButton>
            </template>
          </component>
        </div>
        <div v-else-if="errorMsg" class="avue-empty">
          <p class="avue-error-text">{{ errorMsg }}</p>
        </div>
        <div v-else class="avue-empty"><p>加载中...</p></div>
      </NSpin>
    </NCard>

    <!-- 自由流选人：收件人（必填，未选则警告重开）/ 抄送人（可选，关闭即提交），design 版命令式弹窗 -->
    <UserSelector ref="targetUserSelectorRef" @confirm="handleToConfirm" @cancel="handleToCancel" />
    <UserSelector ref="ccUserSelectorRef" @confirm="handleCcConfirm" @cancel="handleCcCancel" />
  </div>
</template>

<style scoped>
/* 20261108：预览页铺满内容区，页面自身不再留白（框架层的 16px 由路由 meta.noPadding 豁免） */
.avue-runtime-page {
  padding: 0;
}
/* 20261108-chenweihua：嵌入模式（超级表单实例详情页的表格 tab）去掉卡片内边距，
   让 avue 表格与 tab 内容区对齐。
   ⚠️ Naive UI 2.41+ 把 BEM 类名改成了连字符风格，实际 DOM 是 .n-card-content，
   旧的 .n-card__content 选择器匹配不到，导致内边距一直没生效 */
.avue-card--embedded :deep(.n-card-content) {
  padding: 0;
}
.avue-crud-container {
  min-height: 400px;
}
.avue-empty {
  text-align: center;
  padding: 60px 0;
  color: #999;
}
.avue-file-input {
  display: none;
}
.avue-error-text {
  color: #d03050;
}
/* 20261108：工具栏左侧标题（原内置「新增」按钮的位置） */
.avue-crud-title {
  display: inline-block;
  font-size: 15px;
  font-weight: 600;
  line-height: 28px;
  vertical-align: middle;
}
/* 20261108：工具栏右侧按钮组（新增/刷新/导入/导出 + avue 内置图标按钮）排成一行并靠右 */
.avue-runtime-page :deep(.avue-crud__right) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
/* 20261108：搜索区不再需要「搜索/清空」按钮行，整行隐藏（搜索改由输入后 1.5 秒防抖自动触发） */
.avue-runtime-page :deep(.avue-crud__search .avue-form__menu) {
  display: none;
}
/* 20261108：搜索卡片与下方表格之间留出间距（卡片本身用 v-show 收起时不占位，不会多出空白） */
.avue-runtime-page :deep(.avue-crud__search) {
  margin-bottom: 12px;
}
/* 20261108：搜索卡片高度与一行查询条件完全贴合，去掉表单项底部 18px 与卡片底部 5px 的多余空白 */
.avue-runtime-page :deep(.avue-crud__search .el-card__body) {
  padding-top: 0;
  /* 保留 1px 下内边距：折叠容器的描边被去掉后，卡片比内容少 1px，
   * 而卡片本身 overflow:hidden，会把输入框/下拉框的下边框裁掉——这 1px 正好补回 */
  padding-bottom: 1px;
}
.avue-runtime-page :deep(.avue-crud__search .el-form-item) {
  margin-bottom: 0;
}
/* 20261108：折叠容器的上下描边会让卡片比查询条件行高出约 2px，这里一并去掉，高度精确贴合 */
.avue-runtime-page :deep(.avue-crud__search .el-collapse),
.avue-runtime-page :deep(.avue-crud__search .el-collapse-item__wrap) {
  border-top: 0;
  border-bottom: 0;
}
/* 左侧标题与右侧按钮组垂直对齐（内置新增按钮已关闭，左侧只剩标题） */
.avue-runtime-page :deep(.avue-crud__left) {
  display: flex;
  align-items: center;
}
/* flex 布局下 avue 内置日期控件/按钮自带的左右外边距会叠加，统一交给 gap 控制 */
.avue-runtime-page :deep(.avue-crud__right > *) {
  margin-left: 0;
  margin-right: 0;
}
</style>
