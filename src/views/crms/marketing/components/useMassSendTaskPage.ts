/**
 * 群发任务页共用逻辑（短信群发 / 邮件群发）
 *
 * 20261030-chenweihua：两个群发页面的页签、筛选位、列、底栏动作完全一样，
 * 只有接口、权限码与三处表头措辞不同 —— 之前两份 index.vue 各写一遍，
 * 改一个动作要记得改另一处。这次收敛成一个组合式函数，页面只负责传差异。
 *
 * <p>20261030-chenweihua：「短信模板 / 邮件模板」页签不在本页再写一套模板表，
 * 原型里的模板库在本仓是独立页面（/crms/marketing/template/sms、/email），
 * 点页签直接跳过去。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmCustomerApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmCustomer, CrmMassSendStatus, CrmSmsTaskQuery } from '@/types/api/crms';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import type { CrmColumnState } from '@/views/crms/utils/column';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import { crmScopeWithoutTabs } from '@/views/crms/utils/crm-scope';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { buildMassSendQuery, createMassSendFilters } from '@/views/crms/marketing/massSend';
import type { MassSendFilterValue, MassSendPayload, MassSendRow } from '@/views/crms/marketing/massSend';
import { buildMassSendAuditQuery, createMassSendAuditFilters, filterAuditRowsByApproveTime } from './massSendAudit';
import type { MassSendAuditFilterValue } from './massSendAudit';
import { buildMassSendAuditColumns } from './massSendAuditColumns';
import { buildMassSendColumns } from './massSendColumns';
import type { MassSendChannel, MassSendCreateResult } from './massSendCreate';

/** 群发任务接口（短信 / 邮件两个 CRUD 形状一致） */
export interface MassSendTaskApi {
  page(query: CrmSmsTaskQuery): Promise<{ rows: MassSendRow[]; total: number }>;
  create(body: MassSendPayload & { status?: CrmMassSendStatus; id?: string }): Promise<string>;
  update(body: MassSendPayload & { id: string }): Promise<unknown>;
  remove(id: string): Promise<unknown>;
}

/** 页面差异项 */
export interface MassSendTaskPageOptions {
  /** 模块名（列设置持久化用） */
  module: string;
  /** 渠道：短信 / 邮件 */
  channel: MassSendChannel;
  /** 表头措辞 */
  labels: { content: string; count: string; arrive: string };
  /** 权限码 */
  perms: { add: string; edit: string; remove: string; audit: string; send: string };
  /** 群发任务接口 */
  api: MassSendTaskApi;
  /** 审核 */
  auditApi: (id: string, body: { pass: boolean; remark: string }) => Promise<unknown>;
  /** 提交审核 */
  submitApi: (id: string) => Promise<unknown>;
  /** 撤销 */
  revokeApi: (id: string) => Promise<unknown>;
  /** 发送（待发送 → 已发送，落库模拟未接真实通道） */
  sendApi: (id: string) => Promise<unknown>;
  /** 模板库路由 */
  templateRoute: string;
  /** 模板页签文案 */
  templateTabLabel: string;
}

/** 页签 */
export type MassSendTabKey = 'records' | 'audit';

/**
 * 群发任务页组合式函数。
 *
 * @param options 页面差异项
 */
export function useMassSendTaskPage(options: MassSendTaskPageOptions) {
  const router = useRouter();
  const message = useMessage();
  const dialog = useDialog();
  const { hasAuth, hasRole } = useAuth();
  const store = useCrmStore();

  /**
   * 群发记录档的数据范围（契约 §2.2）。
   *
   * 20261106-chenweihua（审计 C-2）：后端群发任务按 creator_id（谁发起的群发）收敛，
   * 不发 scope 就落到默认口径「我的」—— 管理员进来只看到自己发起的那两条，
   * 会以为群发任务被删了。审核档不受影响：后端见到 auditStatus 就豁免收敛，
   * 审核人看的是别人提交的队列。
   */
  const recordScope = crmScopeWithoutTabs(hasRole(['superadmin', 'admin']));

  const rows = ref<MassSendRow[]>([]);
  const total = ref(0);
  const loading = ref(false);
  const page = ref(1);
  const pageSize = ref(10);
  const checkedRowKeys = ref<string[]>([]);
  const filters = ref<MassSendFilterValue>(createMassSendFilters());
  const auditFilters = ref<MassSendAuditFilterValue>(createMassSendAuditFilters());
  const customers = ref<CrmCustomer[]>([]);
  const userOptions = ref<CrmPickerOption[]>([]);
  const optionsLoading = ref(false);
  const activeTab = ref<MassSendTabKey>('records');
  const submitting = ref(false);

  /** 新建 / 编辑群发弹窗 */
  const createShow = ref(false);
  const editingTask = ref<MassSendRow | null>(null);
  /** 群发审核弹窗 */
  const reviewShow = ref(false);
  const reviewingTask = ref<MassSendRow | null>(null);
  /** 群发详情弹窗 */
  const infoShow = ref(false);
  const infoTask = ref<MassSendRow | null>(null);
  /** 撤销群发弹窗 */
  const revokeShow = ref(false);
  const revokingTask = ref<MassSendRow | null>(null);

  /** 页签定义 */
  const tabs = computed(() => [
    { key: 'records', label: '群发记录' },
    { key: 'audit', label: '群发审核' },
    { key: 'template', label: options.templateTabLabel }
  ]);

  /** 渠道（新建群发弹窗与群发详情弹窗都要用） */
  const channel = options.channel;

  async function loadData(): Promise<void> {
    loading.value = true;
    try {
      if (activeTab.value === 'audit') {
        const query = buildMassSendAuditQuery(auditFilters.value, page.value, pageSize.value);
        const res = await options.api.page(query);
        // 20261027-chenweihua：审批时间后端没有入参，只对已加载的这一页生效
        rows.value = filterAuditRowsByApproveTime(res.rows, auditFilters.value);
        total.value = res.total;
        return;
      }
      const query = buildMassSendQuery(filters.value, page.value, pageSize.value);
      query.scope = recordScope;
      const res = await options.api.page(query);
      rows.value = res.rows;
      total.value = res.total;
    } catch {
      // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
    } finally {
      loading.value = false;
    }
  }

  async function loadOptions(): Promise<void> {
    optionsLoading.value = true;
    try {
      const [customerList, users] = await Promise.all([crmCustomerApi.list(), fetchCrmUserOptions()]);
      customers.value = customerList;
      userOptions.value = users;
    } catch {
      // 20261026-chenweihua：失败已冒泡，不塞空数组假装「没有可选目标」。
    } finally {
      optionsLoading.value = false;
    }
  }

  function handleSearch(): void {
    page.value = 1;
    loadData().catch(() => undefined);
  }

  function handleReset(): void {
    filters.value = createMassSendFilters();
    auditFilters.value = createMassSendAuditFilters();
    page.value = 1;
    loadData().catch(() => undefined);
  }

  /**
   * 页签切换。
   *
   * 20261030-chenweihua：模板页签不在本页出内容，直接跳到模板库页面，
   * 所以这里不把它当本地页签处理（与模板页跳回群发页是同一套做法）。
   *
   * @param value 目标页签
   */
  function handleTabChange(value: string): void {
    if (value === 'template') {
      router.push(options.templateRoute);
      return;
    }
    activeTab.value = value as MassSendTabKey;
    checkedRowKeys.value = [];
    page.value = 1;
    loadData().catch(() => undefined);
  }

  function handlePageChange(next: number): void {
    page.value = next;
    loadData().catch(() => undefined);
  }

  function handlePageSizeChange(next: number): void {
    pageSize.value = next;
    page.value = 1;
    loadData().catch(() => undefined);
  }

  function openCreate(): void {
    editingTask.value = null;
    createShow.value = true;
  }

  function openEdit(row: MassSendRow): void {
    editingTask.value = row;
    createShow.value = true;
  }

  function openReview(row: MassSendRow): void {
    reviewingTask.value = row;
    reviewShow.value = true;
  }

  function openInfo(row: MassSendRow): void {
    infoTask.value = row;
    infoShow.value = true;
  }

  function openRevoke(row: MassSendRow): void {
    revokingTask.value = row;
    revokeShow.value = true;
  }

  /**
   * 提交新建 / 编辑。
   *
   * 20261030-chenweihua：编辑时如果用户没重新挑接收对象，就沿用原来的 targetIds ——
   * 编辑弹窗里只带回了内容，原目标不在手上，丢了等于把群发对象清空。
   *
   * @param result 新建群发的提交结果
   */
  async function submitCreate(result: MassSendCreateResult): Promise<void> {
    const target = editingTask.value;
    submitting.value = true;
    try {
      if (target) {
        const payload: MassSendPayload & { id: string } = {
          ...result.payload,
          targetIds: result.payload.targetIds.length ? result.payload.targetIds : target.targetIds,
          targetCount: result.payload.targetIds.length ? result.payload.targetCount : target.targetCount,
          id: target.id
        };
        await options.api.update(payload);
        message.success('群发任务已更新');
        createShow.value = false;
        store.bump();
        return;
      }
      const id = await options.api.create({ ...result.payload, status: 'draft' });
      createShow.value = false;
      store.bump();
      if (result.sendTime) {
        message.warning('定时发送时间后端暂时没有入参（进度总表 BP-07），本次按立即发送处理');
      }
      if (!result.submitForAudit) {
        message.success('群发任务已保存');
        return;
      }
      try {
        await options.submitApi(id);
        message.success('群发任务已提交审核');
      } catch {
        message.warning('群发任务已保存，但推进到「待审核」失败，请在列表里重试');
      }
    } catch {
      // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
    } finally {
      submitting.value = false;
    }
  }

  /**
   * 提交审核。
   *
   * @param payload 通过与否与备注
   */
  async function submitReview(payload: { pass: boolean; remark: string }): Promise<void> {
    const target = reviewingTask.value;
    if (!target) return;
    submitting.value = true;
    try {
      await options.auditApi(target.id, payload);
      message.success('审核已提交');
      reviewShow.value = false;
      store.bump();
    } catch {
      // 20261026-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  /**
   * 撤销群发。
   *
   * 20261030-chenweihua：后端撤销接口不收原因，原因只在页面上过一遍校验，
   * 如实提示用户它没有落库。
   *
   * @param reason 撤销原因
   */
  async function submitRevoke(reason: string): Promise<void> {
    const target = revokingTask.value;
    if (!target) return;
    submitting.value = true;
    try {
      await options.revokeApi(target.id);
      message.success('群发任务已撤销');
      revokeShow.value = false;
      store.bump();
      message.warning(`撤销原因「${reason}」暂未落库（进度总表 BP-07）`);
    } catch {
      // 20261026-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  /**
   * 删除一条群发任务。
   *
   * @param row 群发任务
   */
  function handleRemove(row: MassSendRow): void {
    dialog.warning({
      title: '删除群发任务',
      content: `确认删除群发任务「${row.taskName}」？删除为逻辑删除，列表不再展示。`,
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await options.api.remove(row.id);
          message.success('群发任务已删除');
          store.bump();
        } catch {
          // 20261026-chenweihua：请求层已冒泡。
        }
      }
    });
  }

  /**
   * 提交审核（列表动作）。
   *
   * 20261026-chenweihua：提交后任务进入「待审核」，要审核人点通过才会真的发出去 ——
   * 这点必须让发起人看见，否则会以为「提交了就已经发出去了」。
   *
   * @param row 群发任务
   */
  function handleSubmitAudit(row: MassSendRow): void {
    dialog.warning({
      title: '提交审核',
      content: `确认提交群发任务「${row.taskName}」进入审核？审核通过后才会进入发送队列。`,
      positiveText: '确认提交',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await options.submitApi(row.id);
          message.success('已提交审核');
          store.bump();
        } catch {
          // 20261026-chenweihua：请求层已冒泡。
        }
      }
    });
  }

  /**
   * 发送一条群发任务（待发送 → 已发送）。
   *
   * 20261102-chenweihua：后端此前没有 /send 端点，审核通过后任务永远停在「待发送」，
   * 「到达条数」这一列也永远是 0。
   *
   * <p>**落库模拟，未接真实通道**：宿主有 SMS4J / JakartaMail，但 CRM 模块没依赖它们、
   * 也没有服务商配置 —— 真发是对外副作用，通道对接属 BP-06 范围。
   * 所以这里如实告诉用户「已记录发送结果」，不说「已发送」。
   *
   * @param row 群发任务
   */
  function handleSend(row: MassSendRow): void {
    dialog.warning({
      title: '发送群发',
      content: `确认发送群发任务「${row.taskName}」？本轮为落库模拟（未接真实短信 / 邮件通道），只会记录发送结果与到达条数。`,
      positiveText: '确认发送',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await options.sendApi(row.id);
          message.success('已记录发送结果（落库模拟，未接真实通道）');
          store.bump();
        } catch {
          // 20261026-chenweihua：请求层已冒泡。
        }
      }
    });
  }

  /** 底栏「更多操作」的选项（原型面板：提交审核 / 撤销群发 / 编辑群发 / 删除群发） */
  const moreOptions = computed(() => {
    const actions: { label: string; key: string }[] = [];
    if (activeTab.value === 'audit') {
      if (hasAuth(options.perms.audit)) actions.push({ label: '审核', key: 'audit' });
      return actions;
    }
    if (hasAuth(options.perms.edit)) {
      actions.push({ label: '提交审核', key: 'submit' });
      actions.push({ label: '撤销群发', key: 'revoke' });
      actions.push({ label: '编辑群发', key: 'edit' });
    }
    // 发送是原型没有的动作（原型里审核通过后自动发），跟提交审核 / 撤销一样放底栏
    if (hasAuth(options.perms.send)) actions.push({ label: '发送群发', key: 'send' });
    if (hasAuth(options.perms.remove)) actions.push({ label: '删除群发', key: 'remove' });
    return actions;
  });

  function selectedRows(): MassSendRow[] {
    return rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  }

  /**
   * 底栏批量动作。
   *
   * @param key 动作键
   */
  function handleMoreSelect(key: string): void {
    const targets = selectedRows();
    if (!targets.length) {
      message.warning('至少需选择1条数据');
      return;
    }
    if (key === 'submit') {
      targets.forEach(row => handleSubmitAudit(row));
      return;
    }
    if (key === 'revoke') {
      targets.forEach(row => openRevoke(row));
      return;
    }
    if (key === 'edit') {
      openEdit(targets[0]);
      return;
    }
    if (key === 'send') {
      handleSend(targets[0]);
      return;
    }
    if (key === 'audit') {
      openReview(targets[0]);
      return;
    }
    if (key === 'remove') {
      handleRemoveSelected(targets).catch(() => undefined);
    }
  }

  /**
   * 批量删除。
   *
   * @param targets 勾选的任务
   */
  async function handleRemoveSelected(targets: MassSendRow[]): Promise<void> {
    dialog.warning({
      title: '删除群发任务',
      content: `确认删除勾选的 ${targets.length} 个群发任务？删除为逻辑删除，列表不再展示。`,
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          const results = await Promise.allSettled(targets.map(row => options.api.remove(row.id)));
          const failed = results.filter(result => result.status === 'rejected').length;
          if (failed) {
            message.warning(`已删除 ${targets.length - failed} 个，${failed} 个失败（原因见全局提示）`);
          } else {
            message.success(`已删除 ${targets.length} 个群发任务`);
          }
          checkedRowKeys.value = [];
          store.bump();
        } catch {
          // 20261026-chenweihua：请求层已冒泡。
        }
      }
    });
  }

  function handleSelectAll(): void {
    checkedRowKeys.value = rows.value.map(row => row.id);
  }

  function handleInvert(): void {
    const selected = new Set(checkedRowKeys.value);
    checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
  }

  const recordBaseColumns = computed(() =>
    buildMassSendColumns<MassSendRow>(
      {
        onDetail: row => openInfo(row),
        onRemove: hasAuth(options.perms.remove) ? row => handleRemove(row) : undefined
      },
      options.labels
    )
  );

  const auditBaseColumns = computed(() =>
    buildMassSendAuditColumns<MassSendRow>(
      { onDetail: row => openInfo(row) },
      { content: options.labels.content, count: options.labels.count }
    )
  );

  const recordColumns = useCrmListColumns({
    baseColumns: recordBaseColumns,
    module: options.module,
    list: 'list',
    fixedKeys: ['action'],
    selection: true
  });

  const auditColumns = useCrmListColumns({
    baseColumns: auditBaseColumns,
    module: options.module,
    list: 'audit',
    fixedKeys: ['action'],
    selection: true
  });

  /** 当前页签用的列 */
  const columns = computed(() =>
    activeTab.value === 'audit' ? auditColumns.columns.value : recordColumns.columns.value
  );

  /** 当前页签用的列定义（列设置面板） */
  const columnDefs = computed(() => (activeTab.value === 'audit' ? auditColumns.defs.value : recordColumns.defs.value));

  /** 当前页签用的列状态 */
  const columnState = computed<CrmColumnState>({
    get: () => (activeTab.value === 'audit' ? auditColumns.state.value : recordColumns.state.value),
    set: value => {
      if (activeTab.value === 'audit') auditColumns.state.value = value;
      else recordColumns.state.value = value;
    }
  });

  /** 当前页签用的导出列 */
  const exportColumns = computed(() =>
    activeTab.value === 'audit' ? auditColumns.exportColumns.value : recordColumns.exportColumns.value
  );

  const rowKey = (row: MassSendRow): string => row.id;

  /**
   * 导出用的查询条件。
   *
   * 20261106-chenweihua（审计 C-2）：这里送的是**后端 Query 的字段名**，不再是筛选态对象 ——
   * 服务端 CrmExportQueryMapper 按「键名 = Query 属性名」反射映射，
   * 键名对不上的（submitDateRange / senderIds）会被静默忽略，
   * 于是「列表筛过了、导出的文件没筛」，与导出端口自己写的「导出范围必须与列表一致」相反。
   * 所以直接把 loadData 用的那份查询条件摊平送过去，两边共用同一个构造口。
   */
  const exportQuery = computed<Record<string, unknown>>(() => {
    if (activeTab.value === 'audit') {
      return { ...buildMassSendAuditQuery(auditFilters.value, 1, 1) };
    }
    return { ...buildMassSendQuery(filters.value, 1, 1), scope: recordScope };
  });

  watch(
    () => store.version,
    () => loadData().catch(() => undefined)
  );

  onMounted(() => {
    loadData().catch(() => undefined);
    loadOptions().catch(() => undefined);
  });

  return {
    activeTab,
    auditFilters,
    channel,
    checkedRowKeys,
    columns,
    columnDefs,
    columnState,
    createShow,
    customers,
    editingTask,
    exportColumns,
    exportQuery,
    filters,
    handleInvert,
    handleMoreSelect,
    handlePageChange,
    handlePageSizeChange,
    handleReset,
    handleSearch,
    handleSelectAll,
    handleTabChange,
    infoShow,
    infoTask,
    loading,
    moreOptions,
    openCreate,
    openEdit,
    openInfo,
    openReview,
    openRevoke,
    optionsLoading,
    page,
    pageSize,
    reviewShow,
    reviewingTask,
    revokeShow,
    revokingTask,
    rowKey,
    rows,
    submitCreate,
    submitReview,
    submitRevoke,
    submitting,
    tabs,
    total,
    userOptions
  };
}
