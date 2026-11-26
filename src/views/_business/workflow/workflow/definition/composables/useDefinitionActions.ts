/**
 * 流程定义列表页的所有「按钮动作 + 弹窗状态」。
 *
 * 依赖：workflow 的 model/definition 写接口、useSubmitGuard（在途互斥）、useAuth（角色判断）。
 * 被依赖：definition/index.vue（唯一调用方），columns.ts 通过页面的 actions 回调间接触发。
 * 约束：本文件不渲染任何 UI；需要弹窗时只维护 visible 状态，弹窗本体仍在页面的模板里。
 *   动作执行完需要刷新列表时统一调页面传进来的 loadData，避免这里再持有一份列表状态。
 */
import { h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import {
  fetchDeleteModel,
  fetchDeployModel,
  fetchExternalLink,
  fetchPurgeModel,
  fetchRestoreModel,
  fetchUpdateExternalUse,
  fetchUpdateModelStatus
} from '@/service/api/workflow';
import { fetchModelDetail, fetchRecordModelOpLog } from '@/service/api/workflow/model';
import type { DeployResult } from '@/service/api/workflow/model';
import type { FlowDefinition } from '@/service/api/workflow/types';
import { useSubmitGuard } from '@/composables/useSubmitGuard';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';

/**
 * 从 axios 错误对象中提取后端返回的业务错误信息。
 * 优先级: error.response.data.msg > error.message > fallback
 */
function getErrorMessage(err: any, fallback: string): string {
  const fromBackend = err?.response?.data?.msg;
  if (typeof fromBackend === 'string' && fromBackend.trim()) {
    return fromBackend;
  }
  const fromMsg = err?.message;
  if (typeof fromMsg === 'string' && fromMsg.trim()) {
    return fromMsg;
  }
  return fallback;
}

/**
 * 防重时间窗：与系统既有防重规则保持一致。
 *
 * 系统层现存两处防重：
 * 1) `src/plugins/axios.ts` 的幂等拦截器（`utils/idempotent.ts`），POST/PUT/PATCH 同一
 *    url + 同一 body 在 5 秒内第二次直接复用上次结果，不再真的发出去；
 * 2) `src/composables/useSubmitGuard.ts` 的按钮级防重提交（20261104 起，请求层的全局
 *    判重已删除，防重下沉到点击这一层）。
 *
 * 这里刻意复用同一个 5 秒阈值：既不比系统更严（避免同一操作被吞两次），
 * 也不比系统更松（避免连点绕过全局防重后留下重复日志）。
 */
const OP_LOG_DEDUPE_MS = 5000;

/**
 * 列表行在 FlowDefinition 之外还会带 procVersion（已部署的流程版本号）。
 * 类型里没声明，用交叉类型补齐，避免为了读一个字段把整行断言成 any。
 */
type DefinitionRow = FlowDefinition & { procVersion?: number };

export function useDefinitionActions(options: {
  loadData: () => void | Promise<void>;
  loadCategoryTree: () => void | Promise<void>;
}) {
  const { loadData, loadCategoryTree } = options;
  const router = useRouter();
  const message = useMessage();
  const dialog = useDialog();
  const { hasRole } = useAuth();

  /**
   * 20261104-chenweihua-写操作防重提交：
   * 请求层的全局判重已经删掉（它只比对 url + 请求体，参数放在 query 上的写接口请求体恒空，
   * 于是把「5 秒内先恢复 A 再恢复 B」这种正常连续操作也拦成一条莫名其妙的报错，
   * 反过来又拦不住间隔超过 5 秒的真实双击），防重下沉到用户点击的这一层：
   * 同类写操作在途时第二次直接忽略，同时把 submitting 绑到对应确认按钮的 loading 上。
   * 一个入口一份，并且必须**解构**出 ref 再绑定（模板/渲染函数只对 setup 顶层绑定自动解包，
   * 写成 obj.submitting 会把 Ref 对象当布尔值，按钮会永久转圈）。
   */
  const { submitting: restoreSubmitting, guard: guardRestore } = useSubmitGuard();
  const { submitting: purgeSubmitting, guard: guardPurge } = useSubmitGuard();
  // guardDeploy 的按钮态直接写在自己的弹窗实例 loading 上（见 handlePublish），这里不再取 submitting
  const { guard: guardDeploy } = useSubmitGuard();
  const { submitting: undeploySubmitting, guard: guardUndeploy } = useSubmitGuard();
  const { submitting: externalUseSubmitting, guard: guardExternalUse } = useSubmitGuard();

  /** 各 modelKey 最近一次「已部署」的 BPMN 内容哈希，用于判断「内容无变化，无需发布」 */
  const latestDeployedHash = ref<Record<string, string>>({});

  // ==================== 新建/编辑流程弹窗状态 ====================
  const defAddModalVisible = ref(false);
  const defAddModalMode = ref<'create' | 'edit'>('create');
  const defAddModalData = ref<any>(null);

  // ==================== 编号设置弹窗状态 ====================
  const setNumberModalVisible = ref(false);
  const setNumberDefinitionId = ref<string>('');

  // ==================== 工作名称表达式弹窗状态 ====================
  const workNameExpressionModalVisible = ref(false);
  const workNameExpressionDefinitionId = ref<string>('');
  /**
   * 20261102-修复（审计项⑥）：步骤设置是 (procId, procVersion, stepId) 三元组隔离的，
   * WorkNameExpressionModal 内部用 `props.procVersion || 1` 取步骤设置，但本页原先
   * **没有传 proc-version**，导致弹窗永远按版本 1 去查——非 1 版的流程会取不到表单字段。
   * 这里记录当前行的流程版本号，随弹窗一起下发。
   */
  const workNameExpressionProcVersion = ref<number>(1);
  /** 20261121-chenweihua：当前行定义名称，供弹窗「逻辑名称预览」渲染 {F}业务名 占位符 */
  const workNameExpressionDefinitionName = ref<string>('');
  /** 20261121-chenweihua：当前行流程分类名，供预览渲染 {FS}分类名 占位符；无分类为空串（不显示） */
  const workNameExpressionDefinitionCategoryName = ref<string>('');

  // ==================== 权限设置抽屉状态 ====================
  const authorityDrawerVisible = ref(false);
  const authorityDefinitionId = ref<string>('');

  // ==================== 应用配置弹窗状态 ====================
  /** 2026-11-09 chenweihua：「应用看板」从步骤设置页移出，改为流程定义级配置 */
  const appConfigModalVisible = ref(false);
  const appConfigDefinitionId = ref<string>('');
  /** 步骤表单配置按版本隔离，统计字段选择时需要当前版本号 */
  const appConfigProcVersion = ref<number>(1);

  // ==================== 外部使用地址弹窗状态 ====================
  const externalUseModalVisible = ref(false);
  /** 完整的「外部申请地址」（origin + 后端 /workflow/external/link 返回的站内路径），可直接发给外部系统 */
  const externalUseAddress = ref('');
  /** 完整的「外部查询接口」地址（后端 GET /workflow/external/query，需 apiKey + instId） */
  const externalUseQueryApi = ref('');
  const currentExternalUseRecord = ref<FlowDefinition | null>(null);

  // ==================== 更多下拉菜单状态 ====================
  const moreDropdownLoading = ref(false);
  const moreDropdownRecord = ref<FlowDefinition | null>(null);

  // 正常流程的下拉菜单选项
  // 2026-11-02：「新业务图」从本菜单移出，改名「画流程图」直接放在操作列「引导」右侧，
  // 这里不再列该选项（对应的 handleMoreSelect case 也已同步删除）。
  const normalMenuOptions: DropdownOption[] = [
    { key: 'authority', label: '权限' },
    { key: 'workName', label: '名称' },
    { key: 'property', label: '属性' },
    { key: 'number', label: '编号' },
    // 2026-11-09 chenweihua：「应用看板」由步骤设置页移入本菜单，并更名「应用配置」
    { key: 'appConfig', label: '应用配置' },
    { key: 'delete', label: '删除', type: 'error' },
    { key: 'purge', label: '彻底删除', type: 'error' }
  ];

  // 已删除流程的下拉菜单选项
  const deletedMenuOptions: DropdownOption[] = [
    { key: 'restore', label: '恢复', type: 'success' },
    { key: 'purge', label: '彻底删除', type: 'error' }
  ];

  // 根据流程状态获取下拉菜单选项
  function getMenuOptions(row: FlowDefinition) {
    return row.isDeleted ? deletedMenuOptions : normalMenuOptions;
  }

  // ==================== 操作日志弹窗 ====================
  const opLogModalVisible = ref(false);

  function openOpLogModal() {
    opLogModalVisible.value = true;
  }

  /** 最近一次上报时间：key = 模型 id + 操作码，value = 时间戳（毫秒） */
  const opLogRecentMap = new Map<string, number>();

  /**
   * 记录本页按钮的操作日志（2026-11-02 全量审计埋点）
   * <p>
   * <b>为什么由前端上报</b>：引导 / 画流程图 / 属性 / 权限 / 名称 / 编号 这些按钮
   * 要么是纯前端交互（只改弹窗可见性），要么只发一次 GET 详情，后端没有任何业务方法
   * 能被埋点——只有前端知道自己被点了。
   * <p>
   * <b>为什么 fire-and-forget（不 await、不提示）</b>：埋点是旁路能力，接口慢或失败
   * 都不该让按钮转圈、更不该弹错误框打扰用户；请求层返回的 Promise 统一 catch 掉。
   * 操作人 / IP / 时间全部由服务端取值，前端伪造不了。
   * <p>
   * <b>去重说明</b>：删除 / 恢复 / 彻底删除 三个操作后端
   * {@code FlowModelApplicationService} 已各自 recordOpLog，前端不再重复上报，
   * 否则日志页会出现同一次操作两条记录。
   * <p>
   * <b>防重提交</b>：同一条记录的同一个操作，若在 {@link OP_LOG_DEDUPE_MS} 内被重复触发
   * （按钮连点 / 手抖双击），只上报第一次，避免日志页出现「同一次点击两条记录」。
   *
   * @param row       当前行（取 id / key / name 作为业务标识）
   * @param operation 操作码，需与后端 getOperationLabel 的分支一致
   * @param remark    备注（可选）
   */
  function recordModelOpLog(row: FlowDefinition, operation: string, remark?: string) {
    const dedupeKey = `${row.id}:${operation}`;
    const now = Date.now();
    const lastAt = opLogRecentMap.get(dedupeKey);
    // 时间窗内视为重复提交，直接丢弃
    if (lastAt !== undefined && now - lastAt < OP_LOG_DEDUPE_MS) {
      return;
    }
    opLogRecentMap.set(dedupeKey, now);
    // 顺手清理过期项，避免长时间使用后 Map 无限增长
    if (opLogRecentMap.size > 100) {
      opLogRecentMap.forEach((ts, k) => {
        if (now - ts >= OP_LOG_DEDUPE_MS) opLogRecentMap.delete(k);
      });
    }

    fetchRecordModelOpLog({
      modelId: row.id,
      modelKey: row.key ?? null,
      modelName: row.name ?? null,
      operation,
      remark: remark ?? null
    }).catch(() => {
      // 埋点失败静默忽略：不影响业务操作结果
    });
  }

  function handleCreate() {
    defAddModalMode.value = 'create';
    defAddModalData.value = null;
    defAddModalVisible.value = true;
  }

  async function handleEdit(row: FlowDefinition) {
    defAddModalMode.value = 'edit';
    defAddModalData.value = null; // 先清空

    try {
      // 获取模型详情用于编辑表单回显
      const res = await fetchModelDetail(row.id);
      // request 基于 @sa/axios createFlatRequest，返回 { data, error, response }
      // transform 已解包 R 响应，res.data 应该是 FlowModelDTO 对象
      const detail = (res as any)?.data;
      if (detail && typeof detail === 'object') {
        defAddModalData.value = { ...detail };
      } else if (res && typeof res === 'object' && 'id' in res) {
        // 兜底：如果 res 本身就是数据对象（transform 直接返回 T）
        defAddModalData.value = { ...(res as any) };
      } else {
        // 兜底：只有 row.id 和 row.name
        defAddModalData.value = { id: row.id, name: row.name };
      }
    } catch {
      defAddModalData.value = { id: row.id, name: row.name };
    }

    // 数据加载完成后再显示弹窗
    defAddModalVisible.value = true;
    // 审计：点击「编辑」即视为一次「查看」流程定义的行为（真正的保存埋点在弹窗内上报 update）
    recordModelOpLog(row, 'view');
  }

  function handleDefAddSuccess() {
    defAddModalVisible.value = false;
    loadData();
  }

  async function handleStepSetting(row: FlowDefinition) {
    recordModelOpLog(row, 'steps');
    // 20261126-chenweihua：步骤设置改为新浏览器窗口打开，保留列表页的筛选/分页状态。
    // 窗口必须在点击手势内同步打开，await 取详情后再 window.open 会被浏览器弹窗拦截器拦掉，
    // 所以先开空白窗口、拿到 modelKey 后再赋地址；被拦截时退回当前页跳转，保证入口不失效。
    const win = window.open('', '_blank');
    let modelKey = '';
    try {
      const res: any = await fetchModelDetail(row.id);
      const model = res?.data ?? res;
      modelKey = model?.key ?? model?.modelKey ?? '';
    } catch (e) {
      console.error('[handleStepSetting] 获取模型详情失败', e);
      // 即使失败也打开，让步骤设置页面自己去获取
    }
    const { href } = router.resolve({
      path: '/workflow/workflow/step-settings',
      query: {
        definitionId: row.id,
        procVersion: (row as DefinitionRow).procVersion ?? row.version ?? '',
        ...(modelKey ? { modelKey } : {})
      }
    });
    if (win) {
      win.location.href = href;
    } else {
      window.location.href = href;
    }
  }

  async function handlePropertySettings(row: FlowDefinition) {
    recordModelOpLog(row, 'property');
    // 先获取模型详情以获取 modelKey
    try {
      const res: any = await fetchModelDetail(row.id);
      const model = res?.data ?? res;
      const modelKey = model?.key ?? model?.modelKey ?? '';

      router.push({
        path: '/workflow/property-settings',
        query: { definitionId: row.id, name: row.name, modelKey }
      });
    } catch (e) {
      console.error('[handlePropertySettings] 获取模型详情失败', e);
      router.push({
        path: '/workflow/property-settings',
        query: { definitionId: row.id, name: row.name }
      });
    }
  }

  /**
   * 打开「使用帮助」配置页（独立页面 /workflow/workflow/hall-config）
   * 2026-11-03 新增：流程定义与政务大厅办件详情页的配置入口。
   * 新标签页打开，definitionId 和 name 通过 query 传入配置页。
   */
  function handleHallConfig(row: FlowDefinition) {
    const url = router.resolve({
      path: '/workflow/workflow/hall-config',
      query: { definitionId: row.id, name: row.name }
    });
    window.open(url.href, '_blank');
    recordModelOpLog(row, 'hallConfig');
  }

  /**
   * 名称表达式设置
   * 跳转至名称表达式配置页面，设置自动编号计数器、编号长度、工作名称表达式等
   */
  function handleWorkNameExpression(row: FlowDefinition) {
    workNameExpressionDefinitionId.value = row.id;
    // 20261121-chenweihua：下发定义名称，弹窗预览 {F} 占位符用
    workNameExpressionDefinitionName.value = row.name;
    // 20261121-chenweihua：下发分类名（列表行 categoryName，旧数据兜底 catename），预览 {FS} 用；无分类为空串
    workNameExpressionDefinitionCategoryName.value = (row as any).categoryName || (row as any).catename || '';
    // 20261102-修复（审计项⑥）：一并下发流程版本号，弹窗内 fetchGetStepSetting 需要
    // (procId, procVersion, stepId) 三元组才能取到对应版本的步骤设置。
    workNameExpressionProcVersion.value = Number((row as any).procVersion ?? row.version ?? 1) || 1;
    workNameExpressionModalVisible.value = true;
    recordModelOpLog(row, 'workName');
  }

  function handleAuthority(row: FlowDefinition) {
    authorityDefinitionId.value = row.id;
    authorityDrawerVisible.value = true;
    recordModelOpLog(row, 'authority');
  }

  function openAuthorityDrawer(id: string) {
    authorityDefinitionId.value = id;
    authorityDrawerVisible.value = true;
  }

  /**
   * 编号设置 - 弹窗形式，与旧前端一致
   */
  function handleSetNumber(row: FlowDefinition) {
    setNumberDefinitionId.value = row.id;
    setNumberModalVisible.value = true;
    recordModelOpLog(row, 'number');
  }

  /**
   * 应用配置 - 弹窗形式
   *
   * 2026-11-09 chenweihua：原「应用看板」是步骤设置页的 Tab，按步骤各存一份；
   * 现改为整条流程一份，入口放在定义列表「更多」菜单，配置存 fe_wf_model.kb_set。
   */
  function handleAppConfig(row: FlowDefinition) {
    appConfigDefinitionId.value = row.id;
    appConfigProcVersion.value = Number((row as DefinitionRow).procVersion ?? row.version ?? 1) || 1;
    appConfigModalVisible.value = true;
    recordModelOpLog(row, 'appConfig');
  }

  async function handleDelete(row: FlowDefinition) {
    try {
      await fetchDeleteModel(row.id);
      message.success('删除成功');
      loadData();
    } catch (err) {
      message.error(getErrorMessage(err, $t('workflow.fail')));
    }
  }

  // 20261104-chenweihua：guardRestore 包一层做在途互斥（复位在 guard 内部的 finally），
  // 恢复请求还没回来时再点确认直接被忽略，确认按钮同时显示 loading。
  const handleRestore = guardRestore(async (row: FlowDefinition) => {
    try {
      await fetchRestoreModel(row.id);
      message.success('恢复成功');
      loadData();
    } catch (err) {
      message.error(getErrorMessage(err, $t('workflow.fail')));
    }
  });

  /**
   * 彻底删除模型（物理删除，列表立即消失）
   * 与列表走同源后端（flowsvc/oa_modelinfo），无需先软删除
   */
  // 20261104-chenweihua：彻底删除是不可逆写操作，用 guardPurge 保证同一时刻只有一个在途。
  const handlePurge = guardPurge(async (row: FlowDefinition) => {
    if (!hasRole('superadmin') && !hasRole('admin')) {
      message.error('只有管理员才能执行彻底删除');
      return;
    }
    try {
      await fetchPurgeModel(row.id);
      message.success('彻底删除成功');
      loadData();
    } catch (err) {
      message.error(getErrorMessage(err, $t('workflow.fail')));
    }
  });

  /**
   * 发布流程模型（草稿 -> 已发布）
   *
   * 功能说明:
   * - 将草稿状态的流程模型改为已发布状态
   * - 注意：这里只修改状态，不会创建新版本
   * - 发布后才能配置步骤、发起流程等操作
   *
   * 调用接口: PUT /flow/model/{id}/status?status=published
   * 后端处理: 更新 fe_wf_model 表的 status 字段
   */
  async function handlePublish(row: FlowDefinition) {
    const currentVersion: number = (row as any).procVersion ?? row.version ?? 0;
    const newVersion = currentVersion + 1;

    // 查当前模型的 BPMN XML 哈希，判断内容是否变化
    try {
      const modelDetail: any = await fetchModelDetail(row.id);
      const model = modelDetail?.data ?? modelDetail;
      const editHash: string | undefined = model?.bpmnXmlHash;

      // editHash 为空说明从未部署过，可以发布
      // latestDeployedHash 和 editHash 相等说明内容无变化，禁用
      if (editHash && latestDeployedHash.value[row.id] && editHash === latestDeployedHash.value[row.id]) {
        message.warning('流程内容无变化，无需发布');
        return;
      }
    } catch {
      // 查 hash 失败不阻塞发布
    }

    // 20261104-chenweihua：发布（部署）会创建新版本，连点两次会并发部署出两个版本，
    // 所以 onPositiveClick 用 guardDeploy 做在途互斥；naive-ui 的 dialog 在 onPositiveClick
    // 返回 Promise 时会等 Promise 结束才关窗，实例上的 loading 又是正文字按钮唯一的
    // loading 来源（positiveButtonProps 只在创建时求值、不响应），所以这里手动把
    // publishDialog.loading 置真，让按钮转圈并吃掉重复点击。
    const publishDialog = dialog.warning({
      title: '确认发布',
      content: () =>
        h('div', {}, [
          h('p', { style: { marginBottom: '8px' } }, `即将为流程「${row.name}」创建新版本：`),
          h('p', { style: { marginLeft: '16px', color: '#999' } }, `v${currentVersion} → v${newVersion}`),
          h('p', { style: { marginTop: '12px', color: '#e6a23c' } }, '发布后，旧版本流程实例不受影响。')
        ]),
      positiveText: '确认发布',
      negativeText: '取消',
      onPositiveClick: () =>
        guardDeploy(async () => {
          publishDialog.loading = true;
          try {
            const res: any = await fetchDeployModel(row.id);
            const result: DeployResult = res?.data ?? res;

            if (result?.skipped) {
              message.warning(result.message || '流程内容无变化，已跳过部署');
            } else {
              message.success(`发布成功（v${result?.newVersion}）`);
              recordModelOpLog(row, 'deploy', `发布为 v${result?.newVersion}`);
              // 记录最新部署版本的 hash，下次判断是否需要发布
              const modelDetail: any = await fetchModelDetail(row.id);
              const model = modelDetail?.data ?? modelDetail;
              if (model?.bpmnXmlHash) {
                latestDeployedHash.value[row.id] = model.bpmnXmlHash;
              }
              loadData();
            }
          } catch (e: any) {
            message.error(e?.msg || e?.message || '发布失败');
          }
        })
    });
  }

  /**
   * 取消发布（已发布 -> 草稿）
   *
   * 功能说明:
   * - 将已发布状态的流程模型回退为草稿状态
   * - 如果流程存在运行中的实例，取消发布会失败
   * - 回退后需要重新发布才能使用
   *
   * 调用接口: PUT /flow/model/{id}/status?status=draft
   * 后端处理: 更新 fe_wf_model 表的 status 字段
   */
  // 20261104-chenweihua：guardUndeploy 做在途互斥（复位在 guard 内部的 finally），
  // 取消发布的请求还没回来时再点确认直接被忽略，确认按钮同时显示 loading。
  const handleUnpublish = guardUndeploy(async (row: FlowDefinition) => {
    try {
      // 调用状态更新接口，将流程从已发布变为草稿
      await fetchUpdateModelStatus(row.id, 'draft');
      // 20261102-修复（审计项⑤）：必须清掉该模型的「最新已部署 hash」缓存。
      // handlePublish 用 `editHash === latestDeployedHash[row.id]` 判断「内容无变化，无需发布」，
      // 而这个 hash 只在**部署成功**时写入。取消发布并不修改 BPMN 内容，hash 仍然相等，
      // 于是「取消发布 → 想原样再发布」会被误判成无变化而直接 return，用户只能改内容才能发布。
      // 取消发布后该版本已经不是「最新已部署版本」，缓存语义失效，必须重置。
      // 这里写空串而不是 delete 掉 key：读取处（handlePublish）已经有
      // `latestDeployedHash.value[row.id] &&` 的真值判断，空串等价于「无已部署记录」，
      // 且避免逐键 delete（O(1)、也不会触发 no-dynamic-delete 规则）。
      latestDeployedHash.value[row.id] = '';
      message.success('已取消发布并回退为草稿');
      recordModelOpLog(row, 'undeploy');
      // 刷新列表以显示最新状态
      loadData();
    } catch (e: any) {
      message.error(e?.msg || e?.message || '取消发布失败');
    }
  });

  /**
   * 20261102-外部「新建流程」地址（开关下方那一行 URL / 「获取地址」弹窗同源）。
   *
   * 路径规则与后端 ExternalUseService.generateExternalLink 完全一致：
   *   `/workflow/workflow/external/start?procId=xxx`
   * 这条 path 在前端已注册为免登录常量路由（router/routes/builtin.ts），
   * 外部用户新标签打开即可匿名发起，不需要登录、不需要 apiKey。
   *
   * procId 传列表行的 `row.id`（fe_wf_model.id）：后端 resolveProcInfo 先按
   * Flowable procdef id 精确命中，未命中再按 modelid 取最新版本，两种 id 都认。
   */
  function buildExternalStartUrl(row: FlowDefinition): string {
    return `${window.location.origin}/workflow/workflow/external/start?procId=${encodeURIComponent(row.id)}`;
  }

  // 20261104-chenweihua：切换「外部使用」是写操作，用 guardExternalUse 保证同一时刻只有一个在途。
  // NCheckbox 没有 loading 属性，开关状态又靠 loadData 回填，所以这里只做入口互斥、不做按钮态。
  const handleToggleExternalUse = guardExternalUse(async (row: FlowDefinition) => {
    if (row.version === 0) {
      message.error('业务未发布，不能设置外部使用');
      return;
    }
    try {
      await fetchUpdateExternalUse(row.id, row.externalUse ? 0 : 1);
      message.success('更新成功');
      recordModelOpLog(row, 'externalUse', row.externalUse ? '关闭外部使用' : '开启外部使用');
      loadData();
    } catch {
      message.error($t('workflow.fail'));
    }
  });

  /**
   * 获取「外部使用地址」
   *
   * 20261102-修复（审计项③）：原实现有两个确定性错误
   *   1) 调 `fetchExternalApply`（url `/workflow/external/use/apply`）——该路径后端不存在，必定 404；
   *   2) 读 `res.data.applyUrl`——后端 ExternalApplyDTO 没有 applyUrl 字段，取到的一直是空串，
   *      于是弹窗里显示的是 `/flow/external/task?procId=xxx` 这种没有域名的半截地址，
   *      而模板又在此基础上拼了一次路径，复制出去的外链根本不可用。
   * 现在改调后端专门的链接生成接口 `GET /workflow/external/link?procId=`，
   * 它返回的 url 是站内路径，前端用 `window.location.origin` 补成完整可访问地址；
   * 模板不再自行拼接任何路径，展示什么就复制什么。
   */
  async function handleGetExternalUseAddress(row: FlowDefinition) {
    if (row.version === 0) {
      message.error('业务未发布，不能获取外部使用地址');
      return;
    }
    try {
      const res = await fetchExternalLink(row.id);
      // 后端字段冗余（url / linkUrl / openUrl 同值），按优先级取第一个非空的
      const path = res.data?.url || res.data?.linkUrl || res.data?.openUrl || '';
      if (!path) {
        message.error('后端未返回外部使用地址');
        return;
      }
      currentExternalUseRecord.value = row;
      externalUseAddress.value = `${window.location.origin}${path}`;
      externalUseQueryApi.value = `${window.location.origin}/workflow/external/query?apiKey={apiKey}&instId={instId}`;
      externalUseModalVisible.value = true;
      recordModelOpLog(row, 'externalUse', '获取外部使用地址');
    } catch {
      message.error('获取外部使用地址失败');
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        message.success('已复制到剪贴板');
      })
      .catch(() => {
        message.error('复制失败');
      });
  }

  /**
   * 更多下拉菜单选择处理（删除 / 恢复 / 彻底删除 都从这里进）
   */
  async function handleMoreSelect(key: string, row: FlowDefinition) {
    // 20261104-chenweihua：删除/恢复/彻底删除都从这里进，上一单还没跑完就忽略本次点击
    // （moreDropdownLoading 已在下方 finally 复位，不会把下拉永久卡住）。
    if (moreDropdownLoading.value) return;
    moreDropdownRecord.value = row;
    moreDropdownLoading.value = true;

    try {
      switch (key) {
        case 'authority':
          handleAuthority(row);
          break;
        case 'workName':
          handleWorkNameExpression(row);
          break;
        case 'property':
          handlePropertySettings(row);
          break;
        case 'number':
          handleSetNumber(row);
          break;
        case 'appConfig':
          handleAppConfig(row);
          break;
        case 'delete':
          if (window.confirm('确认删除该流程？')) {
            await handleDelete(row);
          }
          break;
        case 'restore':
          if (window.confirm(`确认恢复「${row.name}」？`)) {
            await handleRestore(row);
          }
          break;
        case 'purge':
          if (!hasRole('superadmin') && !hasRole('admin')) {
            message.error('只有管理员才能执行彻底删除');
            return;
          }
          if (
            window.confirm(
              `⚠️ 彻底删除后，流程定义、所有实例、审批记录、附件等所有关联数据将 100% 从数据库中永久清除且不可恢复！\n\n确认彻底删除「${row.name}」吗？`
            )
          ) {
            await handlePurge(row);
          }
          break;
        default:
          break;
      }
    } finally {
      moreDropdownLoading.value = false;
      moreDropdownRecord.value = null;
    }
  }

  /**
   * 极简流程图编辑器入口：与完整设计器共用 definitionId / name。
   * 本按钮只进极简版；完整 BPMN 设计器从极简页右上角「完成流程图编辑器」进入，
   * 老页面本身保留不改，随时可回退。
   */
  function handleSimpleFlowEditor(row: FlowDefinition) {
    const url = router.resolve({
      path: '/workflow/workflow/simple-flow-editor',
      query: { definitionId: row.id, name: row.name }
    });
    window.open(url.href, '_blank');
  }

  /** 刷新：分类树的分类数会随流程增删变化，所以树与列表一起刷 */
  function handleRefresh() {
    loadCategoryTree();
    loadData();
  }

  return {
    // 在途状态（列渲染与模板都要读）
    restoreSubmitting,
    purgeSubmitting,
    undeploySubmitting,
    externalUseSubmitting,
    latestDeployedHash,
    moreDropdownLoading,
    moreDropdownRecord,
    // 弹窗状态
    defAddModalVisible,
    defAddModalMode,
    defAddModalData,
    setNumberModalVisible,
    setNumberDefinitionId,
    workNameExpressionModalVisible,
    workNameExpressionDefinitionId,
    workNameExpressionProcVersion,
    workNameExpressionDefinitionName,
    workNameExpressionDefinitionCategoryName,
    authorityDrawerVisible,
    authorityDefinitionId,
    appConfigModalVisible,
    appConfigDefinitionId,
    appConfigProcVersion,
    externalUseModalVisible,
    externalUseAddress,
    externalUseQueryApi,
    currentExternalUseRecord,
    opLogModalVisible,
    // 菜单项
    getMenuOptions,
    // 动作
    buildExternalStartUrl,
    openOpLogModal,
    openAuthorityDrawer,
    handleCreate,
    handleEdit,
    handleDefAddSuccess,
    handleStepSetting,
    handlePropertySettings,
    handleHallConfig,
    handleWorkNameExpression,
    handleAuthority,
    handleSetNumber,
    handleAppConfig,
    handleDelete,
    handleRestore,
    handlePurge,
    handlePublish,
    handleUnpublish,
    handleToggleExternalUse,
    handleGetExternalUseAddress,
    copyToClipboard,
    handleMoreSelect,
    handleSimpleFlowEditor,
    handleRefresh
  };
}
