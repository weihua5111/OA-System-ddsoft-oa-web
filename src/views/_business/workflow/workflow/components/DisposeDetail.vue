<script setup lang="ts">
/**
 * 处理详情弹窗组件 - 100% 对齐 tr src/views/flow/task/disposeDetail.vue
 *
 * 业务说明（对齐 tr 20260716-迁移）：
 * 1. 7 个状态 tab + 表格/卡片两种视图
 * 2. 表格视图按 type 显示不同列：
 *    - type 0-6: 步骤名 / 办理人(带头像+popover) / 状态 / 到达时间 / 阅读时间 / 办理时间 / 耗时 / 实际耗时 / 操作(催办)
 *    - type 7:   阅读列（步骤名 / 办理人 / 状态 / 到达时间 / 阅读时间 / 耗时 / 实际耗时，无办理时间和操作）
 * 耗时=到达→离开本步骤；实际耗时=该经办人阅读→离开本步骤。
 * 开始/结束事件、网关、连线等自动节点只是流转轨迹，不作为步骤展示。
 * 3. 卡片视图：NGi 4 列布局
 * 4. 卡片可分页（pageSize=4），左右箭头翻页
 * 5. 状态映射详见 renderStatus() 函数
 * 6. 卡片标题色：status 0 蓝 / 1 绿 / 2 浅灰
 * 7. 头像 fallback：内联 SVG data URI（/image 被代理到后端会 404；photo 走 resolvePreviewFileUrl，禁止硬拼 /api）
 * 8. 催办 API：fetchWorkFlowInstUrge
 *
 * @author 2026-07-16 通过 trunk 旧前端 100% 迁移
 */
import { computed, h, onBeforeUnmount, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NModal,
  NPopover,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchInstStepDealInfo, fetchInstTypeDealList, fetchWorkFlowInstUrge } from '@/service/api/workflow';
// 20261201-chenweihua：头像与附件同源，静态模块目录（/avatar、/userfiles…）须原样访问，
// 禁止再手工拼 /api（一律 404，见《20260812-统一附件上传使用指南》）。
import { resolvePreviewFileUrl } from '@/components/file-viewer/resolve-file-url';

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    instId?: string;
    stepId?: string;
  }>(),
  {
    visible: false,
    instId: '',
    stepId: ''
  }
);

const emit = defineEmits<{
  'update:visible': [val: boolean];
}>();

defineOptions({ name: 'DisposeDetail' });

const message = useMessage();

// 默认头像走内联 SVG：项目静态路径 /image/touxiang.svg 被 dev server 代理到后端，
// 后端未映射该目录（GET /image/{name} 返回"接口不存在"），图片必然裂；data URI 不依赖服务器，始终可用。
const FALLBACK_AVATAR = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" fill="#f0f2f5" rx="8"/><circle cx="50" cy="36" r="16" fill="#d9d9d9"/><ellipse cx="50" cy="80" rx="26" ry="18" fill="#d9d9d9"/></svg>`
)}`;

/**
 * 20261201-chenweihua：头像地址统一归一化。
 * 后端 sys_user.avatar 存 oss_id 或静态路径，经 resolvePreviewFileUrl 原样解析；
 * 不拼 /api，避免 /api/avatar/... 被后端当静态路径导致 404。
 */
function avatarSrc(photo?: string): string {
  const url = resolvePreviewFileUrl(photo);
  return url || FALLBACK_AVATAR;
}

interface DisposeRow {
  id?: string;
  stepId?: string;
  stepName?: string;
  stepType?: string;
  userId?: string;
  userName?: string;
  loginName?: string;
  photo?: string;
  userStatus?: number;
  createTime?: string;
  readTime?: string;
  dealTime?: string;
  spendTime?: string;
  actualSpendTime?: string;
  urgeStatus?: number;
  urgeNum?: number;
  auto?: boolean;
  stepStatus?: number | string;
}

const showVisble = ref(true); // true=表格视图  false=卡片视图
const tableData = ref<DisposeRow[]>([]); // 卡片视图的所有 step 节点数据（每个 step 有 children）
const tableOneData = ref<DisposeRow[]>([]); // 表格视图的当前状态数据
// 20261201-chenweihua：一次拉全量后本地过滤，角标严格等于表格行数。
// 后端 countInstStepDealNum 按办理人签字行统计、与步骤明细口径不同（实测"仅阅读"表格 1 行但角标 0），不能再用它做角标。
const allRows = ref<DisposeRow[]>([]);
const active = ref(0); // 当前 tab key 0=全部 1=已办理 2=进行中 4=仅阅读 5=已超时 6=未开始 7=提前阅读（3=未读已移除）
const type = ref(0); // 保留：列显隐等非过滤场景仍读取

const timedOutNum = ref(0);
const advanceRead = ref(0);
const noStartNum = ref(0);
const readNum = ref(0);
const dealNum = ref(0);
const allNum = ref(0);
const doNum = ref(0);

const operName = ref('');
const forbidden = ref<number[]>([]);

/**
 * 20260723-新增：弹窗打开期间静默轮询（对用户完全透明）。
 * 用户看到的数据始终是最新的：
 *   - 打开弹窗 → 立即拉一次（保证 view 是最新版）
 *   - 之后每 30 秒静默刷新一次
 *   - 关闭弹窗 → 清理定时器
 *   - 组件卸载 → onBeforeUnmount 兜底清理
 */
const AUTO_REFRESH_INTERVAL_MS = 30000;
let autoRefreshTimer: number | null = null;

async function silentRefresh() {
  // 两路并发拉取（全量表格数据 + 卡片视图数据）；角标由全量数据本地计算
  await Promise.all([getInstType(), getInstStep(props.instId, props.stepId || '')]);
}

function startAutoRefresh() {
  stopAutoRefresh();
  autoRefreshTimer = window.setInterval(() => {
    silentRefresh().catch(e => {
      console.warn('[DisposeDetail] 自动刷新失败', e);
    });
  }, AUTO_REFRESH_INTERVAL_MS);
}

function stopAutoRefresh() {
  if (autoRefreshTimer !== null) {
    window.clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
}

onBeforeUnmount(() => {
  stopAutoRefresh();
});

const pageSize = 4;
const currentPage = ref(1);

const tableArr = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return tableData.value.slice(start, start + pageSize);
});

// 头像加载失败时回退到内联默认头像；已是 data URI 就不再重置，避免死循环
function onAvatarError(e: Event) {
  const t = e.target as HTMLImageElement | null;
  if (!t || t.src.startsWith('data:')) return;
  t.src = FALLBACK_AVATAR;
}

/**
 * 阅读 tab 的状态只由 readTime 决定：办理状态码 1/2/4/5 都可能是已读，
 * 拿办理状态码判断会把进行中的办理人显示成 '-'。
 */
function getStatusText(userStatus: number, isReadTab: boolean, hasRead = false): string {
  if (isReadTab) return hasRead ? '已读' : '未读';
  switch (userStatus) {
    case 1:
      return '已办理';
    case 2:
      return '进行中';
    case 3:
      return '未读';
    case 4:
      return '仅阅读';
    case 5:
      return '已超时';
    case 6:
      return '未开始';
    default:
      return '-';
  }
}

function getStatusColor(userStatus: number, isReadTab: boolean): string {
  if (isReadTab) return '#1890ff';
  switch (userStatus) {
    case 1:
    case 2:
      return '#52c41a';
    default:
      return '#1890ff';
  }
}

function getSpendTimeColor(text: string): string {
  return text.includes('天') ? '#ff685e' : '#0376f6';
}

// 渲染办理人：头像 + 姓名 (hover popover)
function renderLoginName(row: DisposeRow) {
  return h(
    NPopover,
    {
      trigger: 'hover',
      placement: 'right'
    },
    {
      trigger: () =>
        h('span', { style: { display: 'inline-flex', alignItems: 'center' } }, [
          h('img', {
            src: avatarSrc(row.photo),
            onError: onAvatarError,
            style: {
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              margin: '0 5px',
              verticalAlign: 'middle',
              boxShadow: '0 0 4px rgba(0,0,0,0.1)'
            }
          }),
          h('span', { style: { position: 'relative', top: '1px' } }, row.userName || '-')
        ]),
      default: () =>
        h('div', [
          h('div', row.userName || '-'),
          h('div', { style: { color: '#999', fontSize: '12px' } }, row.loginName || '-')
        ])
    }
  );
}

// 状态单元
function renderStatus(userStatus: number, isReadTab: boolean, hasRead = false) {
  return h(
    'span',
    { style: { color: getStatusColor(userStatus, isReadTab) } },
    getStatusText(userStatus, isReadTab, hasRead)
  );
}

// 耗时单元
function renderSpendTime(text: string) {
  if (!text) return h('span', '-');
  return h('span', { style: { color: getSpendTimeColor(text) } }, text);
}

/**
 * 实际耗时 = 该经办人开始阅读 → 离开本步骤，与"耗时"（到达 → 离开）是两条口径。
 * 后端只返回到达口径，这里按后端 calcSpendTime 的同一格式补齐；未读或未离开时留空。
 */
function formatDuration(from?: string, to?: string): string {
  if (!from || !to) return '';
  const start = new Date(from.replace(' ', 'T')).getTime();
  const end = new Date(to.replace(' ', 'T')).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return '';
  let seconds = Math.max(0, Math.floor((end - start) / 1000));
  const days = Math.floor(seconds / 86400);
  seconds %= 86400;
  const hours = Math.floor(seconds / 3600);
  seconds %= 3600;
  const minutes = Math.floor(seconds / 60);
  let text = '';
  if (days > 0) text += `${days}天`;
  if (hours > 0) text += `${hours}小时`;
  if (minutes > 0 || !text) text += `${minutes}分`;
  return text;
}

/**
 * 后端把非 userTask 全当自动节点返回（startEvent/endEvent/gateway/sequenceFlow…），
 * 它们只是流转轨迹，不是用户步骤，既没有办理人也不该占列表行。
 */
function isNonUserStep(row: DisposeRow): boolean {
  const stepType = String(row.stepType || '').toLowerCase();
  return row.auto === true || stepType === 'sequenceflow' || stepType === 'startevent' || stepType === 'endevent';
}

function normalizeDisposeRow(r: DisposeRow): DisposeRow {
  return {
    ...r,
    userStatus: toNum(r.userStatus),
    stepStatus: toNum(r.stepStatus),
    urgeStatus: toNum(r.urgeStatus),
    urgeNum: toNum(r.urgeNum)
  };
}

// 主办/经办双写会留下同步骤同人两行，合并时取各字段中已有的值，避免后到的空值抹掉办理时间
function mergeDisposeRow(prev: DisposeRow, r: DisposeRow): DisposeRow {
  return {
    ...prev,
    ...r,
    createTime: r.createTime ?? prev.createTime,
    readTime: r.readTime ?? prev.readTime,
    dealTime: r.dealTime ?? prev.dealTime,
    userStatus: r.userStatus === undefined ? prev.userStatus : toNum(r.userStatus),
    stepStatus: r.stepStatus === undefined ? prev.stepStatus : toNum(r.stepStatus),
    urgeStatus: r.urgeStatus === undefined ? prev.urgeStatus : toNum(r.urgeStatus),
    urgeNum: r.urgeNum === undefined ? prev.urgeNum : toNum(r.urgeNum)
  };
}

// 表格列定义（type != 7）
const columns = computed<DataTableColumns<DisposeRow>>(() => [
  { title: '步骤名称', key: 'stepName', minWidth: 140 },
  {
    title: '办理人',
    key: 'userName',
    width: 180,
    render: (row: DisposeRow) => renderLoginName(row)
  },
  {
    title: '状态',
    key: 'userStatus',
    width: 130,
    render: (row: DisposeRow) => renderStatus(row.userStatus || 0, false)
  },
  { title: '到达时间', key: 'createTime', width: 180 },
  { title: '阅读时间', key: 'readTime', width: 180 },
  { title: '办理时间', key: 'dealTime', width: 180 },
  {
    title: '耗时',
    key: 'spendTime',
    width: 130,
    render: (row: DisposeRow) => renderSpendTime(row.spendTime || '')
  },
  {
    title: '实际耗时',
    key: 'actualSpendTime',
    width: 130,
    render: (row: DisposeRow) => renderSpendTime(row.actualSpendTime || '')
  },
  {
    // 20260723-新增：意见列，hover 弹出完整内容
    title: '意见',
    key: 'opinion',
    minWidth: 200,
    render: (row: any) => {
      const op = row.opinion || '';
      const resultText = getResultText(row.result);
      if (!op && !resultText) return h('span', '-');
      const display = op ? `${resultText ? `【${resultText}】` : ''}${op}` : `【${resultText}】`;
      return h(
        NPopover,
        { trigger: 'hover', placement: 'top' },
        {
          trigger: () =>
            h(
              'span',
              { style: { color: op ? '#303133' : '#909399', cursor: 'default' } },
              display.length > 30 ? `${display.slice(0, 30)}...` : display
            ),
          default: () => h('div', { style: { maxWidth: '360px', whiteSpace: 'pre-wrap' } }, display)
        }
      );
    }
  },
  {
    title: '操作',
    key: 'action',
    width: 130,
    render: (row: DisposeRow, index: number) => {
      if (row.urgeStatus === 1 && row.userStatus !== 1) {
        const disabled = forbidden.value.includes(index);
        return h(
          'span',
          {
            style: { cursor: disabled ? 'not-allowed' : 'pointer' },
            onClick: () => pressTable(row, index)
          },
          [
            h(
              'a',
              {
                style: {
                  textDecoration: 'underline',
                  color: disabled ? '#ccc' : undefined
                }
              },
              '催办'
            ),
            row.urgeNum ? h('span', ` (${row.urgeNum}次)`) : null
          ]
        );
      }
      return h('span', '-');
    }
  }
]);

/**
 * 20260723-新增：把后端 result（英文 code）翻译成中文。
 * 与 ProcessInfoApplicationService.getResultText 保持一致。
 */
function getResultText(result: string | null | undefined): string {
  if (!result) return '';
  const r = String(result).toLowerCase();
  switch (r) {
    case 'approve':
      return '同意';
    case 'reject':
      return '驳回';
    case 'back':
      return '退回';
    case 'transfer':
      return '转办';
    case 'delegate':
    case 'entrust':
      return '委托';
    case 'cancel':
      return '取消';
    case 'sign':
      return '会签';
    case 'addsign':
      return '加签';
    default:
      return result;
  }
}

// 阅读 tab (type 7) 列
const readColumns = computed<DataTableColumns<DisposeRow>>(() => [
  { title: '步骤名称', key: 'stepName', minWidth: 140 },
  {
    title: '办理人',
    key: 'userName',
    width: 180,
    render: (row: DisposeRow) => renderLoginName(row)
  },
  {
    title: '状态',
    key: 'userStatus',
    width: 130,
    render: (row: DisposeRow) => renderStatus(row.userStatus || 0, true, Boolean(row.readTime))
  },
  { title: '到达时间', key: 'createTime', width: 180 },
  { title: '阅读时间', key: 'readTime', width: 180 },
  {
    title: '耗时',
    key: 'spendTime',
    width: 130,
    render: (row: DisposeRow) => renderSpendTime(row.spendTime || '')
  },
  {
    title: '实际耗时',
    key: 'actualSpendTime',
    width: 130,
    render: (row: DisposeRow) => renderSpendTime(row.actualSpendTime || '')
  }
]);

// 卡片标题色
function getstatustyle(status: number): string {
  switch (status) {
    case 0:
      return 'color:#0376F5;background:rgba(239,244,255,1)';
    case 1:
      return 'color:#52C41A;background:rgba(246,255,237,1)';
    case 2:
      return 'color:#96A8C7;background:rgba(239,246,254,1)';
    default:
      return 'color:#0376F6';
  }
}

function callback(e: number | string) {
  active.value = Number(e);
  type.value = Number(e);
  // 数据已全量在内存，切 tab 只做本地过滤，不再发请求
  applyTypeFilter();
}

/**
 * 20261127-chenweihua：后端把所有数字序列化成字符串（实测 userStatus="2"、urgeStatus="0"、
 * urgeNum="0"、count 接口的 doNum="1"、连 total/type 都是字符串，用于避免大整数精度丢失）。
 * 本组件内部全是严格等于数字的判断（switch userStatus / status === 2 / doNum !== 0），
 * 拿到字符串会全部落进 default 分支：状态列显示 "-"、tab 角标恒显示 0、催办不出现，
 * 表格看着就像"一条数据都没有"。所以在三个取数入口统一把数值字段转回 number。
 */
function toNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * 20261201-chenweihua：前端按后端 filterByType 的同一口径过滤全量数据。
 * 判定条件对齐 ProcessInfoApplicationService.filterByType（:1406-1435）：
 * auto 节点只在"全部"出现；已办理=有办理时间；进行中=无办理时间且步骤激活；
 * 仅阅读=有阅读时间且无办理时间；已超时=有办理时间且耗时>24h；未开始=无办理时间且步骤未激活；
 * 提前阅读=有阅读时间（含已办）。"未读"tab 已移除，不再保留 type=3。
 */
function matchesTab(row: DisposeRow, tab: number): boolean {
  if (row.auto === true) return tab === 0;
  const hasDeal = Boolean(row.dealTime);
  const hasRead = Boolean(row.readTime);
  const stepStatus = toNum(row.stepStatus);
  switch (tab) {
    case 1:
      return hasDeal;
    case 2:
      return !hasDeal && stepStatus === 1;
    case 4:
      return hasRead && !hasDeal;
    case 5: {
      if (!hasDeal || !row.createTime || !row.dealTime) return false;
      const deal = new Date(row.dealTime.replace(' ', 'T')).getTime();
      const arrive = new Date(row.createTime.replace(' ', 'T')).getTime();
      return deal - arrive > 24 * 3600 * 1000;
    }
    case 6:
      return !hasDeal && stepStatus === 2;
    case 7:
      return hasRead;
    default:
      return true;
  }
}

/** 20261201-chenweihua：切 tab 与拉数后统一刷新表格与角标，二者同源、行数必然一致 */
function applyTypeFilter() {
  const rows = allRows.value;
  tableOneData.value = rows.filter(r => matchesTab(r, active.value));
  allNum.value = rows.length;
  dealNum.value = rows.filter(r => matchesTab(r, 1)).length;
  doNum.value = rows.filter(r => matchesTab(r, 2)).length;
  readNum.value = rows.filter(r => matchesTab(r, 4)).length;
  timedOutNum.value = rows.filter(r => matchesTab(r, 5)).length;
  noStartNum.value = rows.filter(r => matchesTab(r, 6)).length;
  advanceRead.value = rows.filter(r => matchesTab(r, 7)).length;
}

async function getInstType() {
  // 20260723-修复：后端 getInstTypeDealList 返回 {code: 200, msg, data: {data: [...], total, hostList, ...}}
  // axios transform 已把 R.data 解包 —— 前端拿到的是 {data: [...], total, hostList, ...}，
  // 没有 `code` 字段，下面不能 `res.code === 0` 判空。改为判 `res.data` 是否数组。
  // 20261201-chenweihua：固定 type=0 拉全量，再由本地 applyTypeFilter 分流；
  // ① 不能带当前步骤 stepId（后端精确过滤会滤掉已办完的第一步）；
  // ② 不能按 type 请求（后端 count 与表格口径不一致，且逐 tab 请求浪费）。
  const param = { instId: props.instId, type: 0 };
  try {
    const res: any = await fetchInstTypeDealList(param as any);
    // 兼容两种返回：①已解包（{data:[..], total, hostList,...}） ②未解包（{code, msg, data:{...}}）
    const payload =
      res?.data && Array.isArray(res.data) ? res.data : Array.isArray(res?.data?.data) ? res.data.data : null;
    if (payload !== null) {
      // 按步骤+经办人兜底去重（主办/经办双写会产生同人两行），保留信息更全的一行；
      // 自动节点只是流转轨迹，没有办理人，不能占一行。
      const merged = new Map<string, DisposeRow>();
      payload.forEach((r: DisposeRow) => {
        if (isNonUserStep(r)) return;
        const key = `${r.stepId || ''}|${r.userId || ''}|${r.loginName || ''}`;
        const prev = merged.get(key);
        if (prev?.dealTime && !r.dealTime) return;
        merged.set(key, prev ? mergeDisposeRow(prev, r) : normalizeDisposeRow(r));
      });
      allRows.value = [...merged.values()].map(r => ({
        ...r,
        actualSpendTime: formatDuration(r.readTime, r.dealTime)
      }));
      applyTypeFilter();
    }
  } catch (_e) {
    /* noop */
  }
}

async function getInstStep(instId: string, stepId: string) {
  const param = { instId, stepId };
  try {
    const res: any = await fetchInstStepDealInfo(param);
    // 兼容两种返回：①已解包（{data:[..], ...}） ②未解包（{code, msg, data:{...}}）
    const payload = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.data) ? res.data.data : null;
    if (payload !== null) {
      // 卡片视图：步骤 status 与办理人 urgeStatus/urgeNum 同样是字符串，统一转 number（理由见 toNum）
      tableData.value = payload
        .filter((s: DisposeRow) => !isNonUserStep(s))
        .map((s: any) => ({
          ...s,
          status: toNum(s.status),
          children: (s.children || []).map((c: any) => ({
            ...c,
            urgeStatus: toNum(c.urgeStatus),
            urgeNum: toNum(c.urgeNum)
          }))
        }));
    }
  } catch (_e) {
    /* noop */
  }
}

async function pressTable(rec: DisposeRow, index: number) {
  if (forbidden.value.includes(index)) return;
  forbidden.value.push(index);
  const param: any = { instId: props.instId, stepId: rec.stepId, urgeLoginName: rec.loginName };
  try {
    const res: any = await fetchWorkFlowInstUrge(param);
    // 20260802-修复：后端 R.ok() 的 code 是 200，不是 0；尊重 axios 错误分支（HTTP 5xx/4xx 走 onBackendFail）。
    // 这里只看"res 是个 R 对象且 code 是 200/0"算成功。
    const ok = res && (res.code === 200 || res.code === 0 || res.code === '200' || res.code === '0');
    if (ok) {
      message.success('催办成功');
      rec.urgeNum = (rec.urgeNum || 0) + 1;
    } else {
      message.error(res?.msg || res?.message || '催办失败');
    }
  } catch (_e) {
    message.error('催办失败');
  } finally {
    setTimeout(() => {
      forbidden.value = forbidden.value.filter(i => i !== index);
    }, 60_000);
  }
}

async function press(setpItem: any, item: any, index: number) {
  if (forbidden.value.includes(index)) return;
  forbidden.value.push(index);
  const param: any = { instId: props.instId, stepId: item.stepId, urgeLoginName: setpItem.loginName };
  try {
    const res: any = await fetchWorkFlowInstUrge(param);
    const ok = res && (res.code === 200 || res.code === 0 || res.code === '200' || res.code === '0');
    if (ok) {
      message.success('催办成功');
      await getInstStep(props.instId, props.stepId);
    } else {
      message.error(res?.msg || res?.message || '催办失败');
    }
  } catch (_e) {
    message.error('催办失败');
  } finally {
    setTimeout(() => {
      forbidden.value = forbidden.value.filter(i => i !== index);
    }, 60_000);
  }
}

function pre() {
  if (currentPage.value === 1) return;
  currentPage.value -= 1;
}
function next() {
  const total = Math.ceil(tableData.value.length / pageSize) || 1;
  if (currentPage.value >= total) return;
  currentPage.value += 1;
}

function handleCancel() {
  // 20260723-新增：关闭弹窗时立即停掉轮询，避免无效请求
  stopAutoRefresh();
  emit('update:visible', false);
}

function loadOperName() {
  try {
    const raw = localStorage.getItem('pro__USER_INFO');
    if (raw) {
      const obj = JSON.parse(raw);
      operName.value = obj?.value?.name || '';
    }
  } catch (_e) {
    operName.value = '';
  }
}

watch(
  () => props.visible,
  v => {
    if (v) {
      loadOperName();
      showVisble.value = true;
      active.value = 0;
      type.value = 0;
      currentPage.value = 1;
      tableData.value = [];
      tableOneData.value = [];
      allRows.value = [];
      getInstType();
      // 20260723-新增：卡片视图数据
      getInstStep(props.instId, props.stepId || '');
      // 20260723-新增：弹窗打开时启动静默轮询（30 秒一次），确保用户看到的数据始终最新
      startAutoRefresh();
    } else {
      // 关闭弹窗：清理定时器
      stopAutoRefresh();
    }
  },
  /**
   * 20261127-chenweihua 修复「业务处理详情」表格永远为空：
   * 父组件（detail.vue）用 v-if 挂载本组件，挂载瞬间 visible 就已经是 true，
   * 之后再也不会有 false→true 的变化，普通 watch 一次都不会触发 →
   * 取数接口（getInstType / getInstStep）从未被调用，
   * 表格恒为「无数据」、tab 角标恒为 0。
   * 用 immediate 让挂载时立即执行一次初始化（visible=false 时只会走 else 分支，无副作用）。
   */
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    style="width: 1400px"
    class="dd-modal"
    :mask-closable="false"
    preset="card"
    :on-close="handleCancel"
    :title="null"
    size="huge"
  >
    <template #header>
      <NSpace justify="space-between" align="center" style="width: 100%">
        <span style="font-size: 16px; font-weight: 500">处理详情</span>
      </NSpace>
    </template>

    <!-- 表格视图 -->
    <div v-if="showVisble">
      <!-- 20261201-chenweihua：每个 tab 常显行数（含 0），与表格同源；"未读"tab 已移除，name 跳过 3 保持与后端 type 一致 -->
      <NTabs :value="String(active)" type="line" @update:value="callback">
        <NTabPane name="0">
          <template #tab>
            <span>全部数据</span>
            <NTag :bordered="false" size="small" style="margin-left: 4px">{{ allNum }}</NTag>
          </template>
        </NTabPane>
        <NTabPane name="1">
          <template #tab>
            <span>已办理</span>
            <NTag :bordered="false" size="small" style="margin-left: 4px; color: #ff685e">{{ dealNum }}</NTag>
          </template>
        </NTabPane>
        <NTabPane name="2">
          <template #tab>
            <span>进行中</span>
            <NTag :bordered="false" size="small" style="margin-left: 4px; color: #05b400">{{ doNum }}</NTag>
          </template>
        </NTabPane>
        <NTabPane name="4">
          <template #tab>
            <span>仅阅读</span>
            <NTag :bordered="false" size="small" style="margin-left: 4px; color: #05b400">{{ readNum }}</NTag>
          </template>
        </NTabPane>
        <NTabPane name="5">
          <template #tab>
            <span>已超时</span>
            <NTag :bordered="false" size="small" style="margin-left: 4px; color: #ffd754">{{ timedOutNum }}</NTag>
          </template>
        </NTabPane>
        <NTabPane name="6">
          <template #tab>
            <span>未开始</span>
            <NTag :bordered="false" size="small" style="margin-left: 4px; color: #ffd754">{{ noStartNum }}</NTag>
          </template>
        </NTabPane>
        <NTabPane name="7">
          <template #tab>
            <span>提前阅读</span>
            <NTag :bordered="false" size="small" style="margin-left: 4px; color: #ffd754">{{ advanceRead }}</NTag>
          </template>
        </NTabPane>
      </NTabs>
      <!--
        20261201-chenweihua：去掉 flex-height —— 它要求父容器有固定高度，
        本弹窗内容区高度自适应，会把表格体算成 0 高，表现为表头在、数据行全空白。
        max-height 保留滚动即可。
      -->
      <NDataTable
        :columns="type === 7 ? readColumns : columns"
        :data="tableOneData"
        :row-key="(row: DisposeRow) => row.id || (row.userId || '') + (row.createTime || '')"
        :bordered="true"
        size="small"
        :max-height="500"
      />
    </div>

    <!-- 卡片视图 -->
    <div v-else>
      <div style="position: relative">
        <NButton
          style="position: absolute; left: 0; top: 50%; z-index: 9"
          size="small"
          :disabled="currentPage === 1"
          @click="pre"
        >
          ←
        </NButton>
        <NButton
          style="position: absolute; right: 0; top: 50%; z-index: 9"
          size="small"
          :disabled="currentPage >= Math.ceil(tableData.length / pageSize)"
          @click="next"
        >
          →
        </NButton>
        <NGrid :cols="4" :x-gap="16" :y-gap="16">
          <NGi v-for="(item, idx) in tableArr" :key="(item.stepId || '') + idx">
            <NCard :bordered="true" size="small">
              <div class="dd-card-title" :style="getstatustyle((item as any).status)">
                {{ (item as any).stepName }}
                <!-- 20260723-新增：自动节点标记 -->
                <span v-if="(item as any).auto" class="dd-auto-tag">自动</span>
              </div>
              <!-- 20260723-新增：自动节点空内容兜底 -->
              <div v-if="!((item as any).children && (item as any).children.length)" class="dd-card-empty">
                <span>系统自动处理</span>
                <div v-if="(item as any).createTime" class="dd-card-time">激活: {{ (item as any).createTime }}</div>
                <div v-if="(item as any).dealTime" class="dd-card-time">完成: {{ (item as any).dealTime }}</div>
                <div v-if="(item as any).spendTime" class="dd-card-time">耗时: {{ (item as any).spendTime }}</div>
              </div>
              <div
                v-for="(setpItem, setpIndex) in (item as any).children || []"
                :key="(setpItem.userId || '') + setpIndex"
                class="dd-card-row"
              >
                <div class="dd-card-user">
                  <img
                    :src="avatarSrc(setpItem.photo)"
                    style="width: 32px; height: 32px; border-radius: 50%"
                    alt=""
                    @error="onAvatarError"
                  />
                  <span v-if="setpItem.dealTime" class="dd-cert" aria-label="已办理" title="已办理">✓</span>
                  <div>{{ setpItem.userName }}</div>
                </div>
                <div class="dd-card-detail">
                  <div v-if="(item as any).status === 2" style="position: relative; top: -15px">未开始</div>
                  <template v-else>
                    <div v-if="setpItem.readTime">
                      阅读时间:
                      <span>{{ setpItem.readTime }}</span>
                    </div>
                    <div v-else>
                      <span v-if="operName !== setpItem.userName">未读</span>
                      <span v-else style="position: relative; top: -15px">未读</span>
                    </div>
                    <div v-if="setpItem.dealTime">
                      办理时间:
                      <span>{{ setpItem.dealTime }}</span>
                    </div>
                    <div
                      v-else-if="setpItem.urgeStatus === 1 && operName !== setpItem.userName"
                      style="cursor: pointer"
                      role="button"
                      tabindex="0"
                      @click="press(setpItem, item, setpIndex)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      <a
                        :style="{
                          textDecoration: 'underline',
                          color: forbidden.includes(setpIndex) ? '#ccc' : undefined
                        }"
                      >
                        催办
                      </a>
                      <span v-if="setpItem.urgeNum !== 0">({{ setpItem.urgeNum }}次)</span>
                    </div>
                    <div v-if="setpItem.spendTime">
                      <div v-if="setpItem.spendTime.includes('天')" style="color: #ff685e">
                        耗时:
                        <span>{{ setpItem.spendTime }}</span>
                      </div>
                      <div v-else>
                        耗时:
                        <span>{{ setpItem.spendTime }}</span>
                      </div>
                    </div>
                    <!-- 20260723-新增：显示意见内容 + 结果标签 -->
                    <div v-if="setpItem.opinion || setpItem.result" class="dd-opinion">
                      <span v-if="setpItem.result" class="dd-opinion-tag">
                        {{ getResultText(setpItem.result) }}
                      </span>
                      <span v-if="setpItem.opinion">{{ setpItem.opinion }}</span>
                    </div>
                  </template>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>
        <NEmpty v-if="tableArr.length === 0" description="暂无数据" />
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.dd-card-title {
  font-weight: 400;
  border-radius: 3px;
  height: 38px;
  line-height: 38px;
  padding-left: 20px;
  font-size: 16px;
  margin-bottom: 8px;
}
.dd-card-row {
  padding-left: 12px;
  padding-top: 5px;
  padding-bottom: 10px;
  border-bottom: 1px solid #e7ecef;
  display: flex;
  align-items: flex-start;
}
.dd-card-user {
  width: 80px;
  display: inline-block;
  text-align: center;
  padding-right: 10px;
  border-right: 1px solid #e7ecef;
  position: relative;
  color: var(--text-3);
  flex-shrink: 0;
}
/* 20260723-替换原缺失的 certification.png：用纯 CSS 对勾角标叠在头像右下角。
   颜色用 ant-design 成功色 #52c41a，与原图一致（绿色对勾）。 */
.dd-cert {
  position: absolute;
  left: 30px;
  top: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #52c41a;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 0 0 1.5px #ffffff;
  user-select: none;
}
.dd-card-detail {
  display: inline-block;
  color: var(--text-3);
  padding-left: 10px;
  font-size: 13px;
  flex: 1;
}

/* 20260723-新增：自动节点标记 */
.dd-auto-tag {
  margin-left: 8px;
  font-size: 11px;
  background: #909399;
  color: #ffffff;
  padding: 1px 6px;
  border-radius: 3px;
  vertical-align: middle;
}

/* 20260723-新增：自动节点空内容兜底 */
.dd-card-empty {
  padding: 12px;
  color: var(--text-3);
  font-size: 12px;
  text-align: center;
  background: #f8f9fa;
  border-radius: 4px;
}
.dd-card-empty > span {
  display: block;
  font-weight: 600;
  color: var(--text-2);
  margin-bottom: 6px;
}
.dd-card-time {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}

/* 20260723-新增：意见块 */
.dd-opinion {
  margin-top: 6px;
  padding: 4px 6px;
  background: var(--surface-bg-color);
  border-left: 3px solid #409eff;
  border-radius: 2px;
  color: var(--text-1);
  font-size: 12px;
  line-height: 1.5;
  word-break: break-all;
}
.dd-opinion-tag {
  display: inline-block;
  margin-right: 4px;
  padding: 0 6px;
  background: #409eff;
  color: #ffffff;
  font-size: 11px;
  border-radius: 2px;
  vertical-align: middle;
}
</style>

<!--
  20261111-chenweihua：处理详情弹窗（仅 .dd-modal，类名全站唯一）的卡片内边距收紧。
  弹窗内容由 NModal 通过 Teleport 挂到 body 下，scoped 样式够不到，因此单独写非 scoped 样式；
  用 .dd-modal.n-card 提高优先级，避免依赖样式注入顺序。
-->
<style>
.dd-modal.n-card > .n-card-header {
  padding: 4px 12px;
}
.dd-modal.n-card > .n-card-content {
  padding-left: 12px;
  padding-right: 12px;
}
</style>
