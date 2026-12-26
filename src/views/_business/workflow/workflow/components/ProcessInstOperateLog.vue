/** * 流程实例操作日志组件 * @author chenweihua * @description 展示流程实例的操作日志记录，使用时间线形式呈现 */
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NIcon,
  NPagination,
  NSpin,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CheckmarkCircleOutline, TimeOutline } from '@vicons/ionicons5';
import { fetchInstOperateLogList } from '@/service/api/workflow/index';
// 20261111-chenweihua：日志操作人存的是用户ID，接口未返回姓名时按 ID 批量取昵称补全
import { fetchGetUserListByIds } from '@/service/api/system/user';
// 20261004-chenweihua：操作日志两处 v-html 汇点补消毒/转义（日志正文是富文本走 sanitize；extraData 字段值是纯文本走 escape）
import { getAuthorization } from '@/service/request/shared';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 更新绑定值 */
  (e: 'update:visible', value: boolean): void;
  /** 关闭抽屉 */
  (e: 'close'): void;
}>();

const message = useMessage();

defineOptions({
  name: 'ProcessInstOperateLog'
});

interface Props {
  /** 是否显示抽屉 */
  visible: boolean;
  /** 流程实例ID */
  instId: string;
  /** 流程实例名称 */
  name?: string;
  /** 步骤ID（可选） */
  stepId?: string;
  /**
   * 20261127-chenweihua：字段名 → 中文字段名。
   * 历史日志里 extraData.formFields 只存了裸字段名（label === field），
   * 由详情页用当前表单渲染规则解析后传进来，打开旧日志也能显示中文名。
   */
  fieldLabels?: Record<string, string>;
}

// 20260723-修复：template 里用 :show="drawerVisible"（computed）替代不存在的局部变量 visible
const drawerVisible = computed(() => props.visible);
const drawerLoading = ref(false);
/** 模板消费的视图模型：由 OperateLogItem 映射出 content/userName/date 等展示字段 */
interface OperateLogViewItem {
  id?: string | number;
  instId?: string;
  stepId?: string;
  taskId?: string;
  content: string;
  userName: string;
  createBy: string;
  date: string;
  status: string;
  bold: boolean;
  extraData?: string;
  extraHtml: string;
  operateType: string;
  saveSource?: string;
  [key: string]: unknown;
}
const drawerLogList = ref<OperateLogViewItem[]>([]);

/**
 * 20261127-chenweihua：日志分页。
 * 后端 /process/getInstOperateLogList 本身就是分页接口（默认 pageSize=20），
 * 前端此前不传分页参数，只能看到第一页，日志一多就「看不全」。
 * 这里改为按页拉取，抽屉底部给 NPagination。
 */
const pageNum = ref(1);
const pageSize = ref(10);
const total = ref(0);

// 供 template 使用（Vue3 script setup 中 ref 在 template 直接用名字，不需 .value）
const loading = drawerLoading;
const logList = drawerLogList;

// 操作日志项接口（对齐后端 OperateLogVO）
interface OperateLogItem {
  id?: number | string;
  logId?: string;
  processInstanceId?: string;
  stepInstanceId?: string;
  taskId?: string;
  operator?: string;
  operatorName?: string;
  operateType?: string;
  operateContent?: string;
  action?: string;
  comment?: string;
  approvalResult?: string;
  beforeStatus?: string;
  afterStatus?: string;
  operateTime?: string;
  date?: string;
  createDate?: string;
  createBy?: string;
  ipAddress?: string;
  userAgent?: string;
  status?: string;
  bold?: boolean;
  /** 变更详情（JSON 序列化） */
  extraData?: string;
  /** 20261111-chenweihua：extraData 预渲染后的 HTML（无内容时为空串，模板按空值隐藏容器） */
  extraHtml?: string;
}

/** 抽屉标题 */
const drawerTitle = computed(() => `${props.name || '流程实例'}操作日志`);

/** 监听visible变化，打开时加载数据 */
watch(
  () => props.visible,
  async newVal => {
    if (newVal && props.instId) {
      // 20261127-chenweihua：每次打开回到第一页，避免停在上次的页码上
      pageNum.value = 1;
      try {
        await loadLogList();
      } catch (e) {
        console.error('[ProcessInstOperateLog] loadLogList catch:', e);
      }
    }
  },
  { immediate: true }
);

// 20260731-兜底：组件挂载时如果 watch 因某种原因未触发，主动补一次。
onMounted(() => {
  if (props.visible && props.instId && logList.value.length === 0) {
    try {
      loadLogList();
    } catch (e) {
      console.error('[ProcessInstOperateLog] onMounted loadLogList catch:', e);
    }
  }
});

/**
 * 加载日志列表
 * 对齐后端接口: GET /workflow/process/getInstOperateLogList
 * 返回格式: R<PageResult<OperateLogVO>> → { code, message, data: { list: [], total, pageNum, pageSize } }
 */
async function loadLogList() {
  loading.value = true;
  try {
    let res;
    // 20261017-chenweihua：调整为「axios 主通道、原生 fetch 兜底」（20260801 旧实现是先 fetch 后 axios）。
    // 原因：裸 fetch 绕过统一请求层，拿不到两项关键保障——
    // ① onRequest 里的 ensureTokenBeforeSend：冷启动/刷新后内存令牌为空时，会先等待静默换发再发送；
    // ② 401 时 handleUnauthorized：自动用 refresh cookie 换发新令牌并重发原请求一次。
    // 旧顺序每次刷新页面后 fetch 都带着空 Authorization 抢跑 → 必打出一发无法自愈的 401 噪音。
    // 当年为规避的「axios 卡死」问题已由请求层超时与单飞换发机制解决，
    // 故恢复 axios 为主通道；15s 兜底超时保留，fetch 逃生通道作为双保险。
    try {
      const flat: any = await Promise.race([
        fetchInstOperateLogList({
          instId: props.instId,
          stepId: props.stepId,
          pageNum: pageNum.value,
          pageSize: pageSize.value
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('axios 15s 超时')), 15000))
      ]);
      // 平铺请求（createFlatRequest）失败不抛异常：失败信息在 error 字段；
      // data 即 transform 解包后的分页对象 {list, total}，与下方「情况1」分支对齐
      if (flat.error || !flat.data) {
        throw new Error(`axios 业务失败: ${JSON.stringify(flat.error ?? flat).substring(0, 200)}`);
      }
      res = flat.data;
    } catch (axiosErr) {
      console.warn('[ProcessInstOperateLog] axios 失败/超时，回退原生 fetch:', axiosErr);
      // 兜底逃生通道：直连 vite proxy。手工携带 Authorization 与 clientid
      // （对齐拦截器 onRequest：clientid 全小写；令牌为空时干脆不发 Authorization 头，
      // 避免空串这种非法凭据 —— 反正带不带都过不了鉴权，还少了迷惑性日志）。
      const token = getAuthorization();
      const baseURL = (import.meta.env.VITE_APP_BASE_API as string) || '/dev-api';
      const url = `${baseURL}/workflow/process/getInstOperateLogList?instId=${encodeURIComponent(props.instId || '')}${
        props.stepId ? `&stepId=${encodeURIComponent(props.stepId)}` : ''
      }&pageNum=${pageNum.value}&pageSize=${pageSize.value}`;

      const r = await fetch(url, {
        headers: {
          ...(token ? { Authorization: token } : {}),
          clientid: import.meta.env.VITE_APP_CLIENT_ID
        }
      });
      if (!r.ok) {
        const errText = await r.text();
        console.error('[ProcessInstOperateLog] fetch 返回非 2xx, body=', errText.substring(0, 300));
        throw new Error(`HTTP ${r.status}: ${errText.substring(0, 200)}`);
      }
      const json = await r.json();
      if (json && json.code === 200 && json.data) {
        res = json.data;
      } else {
        throw new Error(`fetch 业务失败: ${JSON.stringify(json).substring(0, 200)}`);
      }
    }

    // 处理响应：兼容 R<T> 包装格式和直接数组格式
    let records: OperateLogItem[] = [];
    // 20261127-chenweihua：总条数用于分页；没拿到（纯数组响应）时回退为当前页条数
    let resolvedTotal = 0;

    if (res) {
      // 20260731-修复：request transform 后返回 {list: [...], total: 10}，优先检查 list
      // 情况1: { list: [...] } ← 20260731-修复：request transform 已解包 R.data，
      //   后端 PageResult 转成 {list, total, pageNum, pageSize}，直接取 res.list。
      //   这是 transform 后的实际格式，必须优先判断！
      if (Array.isArray((res as any).list)) {
        records = (res as any).list as OperateLogItem[];
        resolvedTotal = Number((res as any).total ?? records.length) || records.length;
      }
      // 情况2: { code: 200, data: { list: [...] } } ← 未走 transform（如 mock）
      else if ((res as any).code === 200 && (res as any).data?.list) {
        records = (res as any).data.list as OperateLogItem[];
        resolvedTotal = Number((res as any).data.total ?? records.length) || records.length;
      }
      // 情况3: R<T> 包装格式 { code: 0, data: [...] }
      else if ((res as any).code === 0 && (res as any).data) {
        records = (res as any).data as OperateLogItem[];
        resolvedTotal = records.length;
      }
      // 情况4: 直接返回数组 []
      else if (Array.isArray(res)) {
        records = res as OperateLogItem[];
        resolvedTotal = records.length;
      }
      // 情况5: { data: [...] }
      else if ((res as any).data && Array.isArray((res as any).data)) {
        records = (res as any).data;
        resolvedTotal = records.length;
      } else {
        console.error('[ProcessInstOperateLog] 未命中任何分支！响应 keys=', Object.keys(res));
      }
    } else {
      console.error('[ProcessInstOperateLog] 响应为 null/undefined！');
    }

    // 将后端字段转换为前端期望的字段
    logList.value = records.map(item => {
      // 20260728-新增：从 extraData 中还原 saveSource（'manual' / 'auto'）给模板使用，
      // 用于在日志面板上以小标签显示"暂存 / 自动保存"。
      let parsedSaveSource: string | undefined;
      if (item.extraData) {
        try {
          const obj = JSON.parse(item.extraData);
          parsedSaveSource = obj?.saveSource;
        } catch {
          /* extraData 不是 JSON 时忽略 */
        }
      }
      return {
        id: item.id || item.logId,
        instId: item.processInstanceId,
        stepId: item.stepInstanceId,
        content: item.operateContent || item.comment || item.action || '',
        userName: item.operatorName || item.operator || item.createBy || '',
        createBy: item.createBy || item.operatorName || '',
        date: item.operateTime || item.date || item.createDate || '',
        status: item.status || (item.bold ? 'end' : ''),
        bold: item.bold || false,
        extraData: item.extraData,
        // 20261111-chenweihua：变更详情在加载时预渲染一次并缓存在列表数据里，
        // 渲染结果为空串时不渲染 .log-extra-data，避免出现空白块；
        // 消毒统一放在模板处做（安全规范要求 v-html 直接可见地经过 sanitizeRichTextHtml）
        extraHtml: item.extraData ? renderExtraDataHtml(item.extraData) : '',
        // 20260728-新增：原始 operateType + 派生 saveSource 标签
        operateType: item.operateType || item.action || '',
        saveSource: parsedSaveSource
      };
    });

    // 20261127-chenweihua：记录总条数（分页器靠它算页数）
    total.value = resolvedTotal;

    // 20261111-chenweihua：后端日志表的 operator 字段存的是用户ID，正常应由接口带 operatorName；
    // 若旧版服务未返回姓名（页面上会显示成 "1" 这样的数字），这里按 ID 批量补一次姓名。
    await fillNumericUserNames(logList.value);
  } catch (error) {
    console.error('[ProcessInstOperateLog] loadLogList 抛异常:', error);
    message.error('加载操作日志失败');
    logList.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

/**
 * 20261127-chenweihua：翻页 —— 直接按页重新拉取，避免一次把所有日志都塞进 DOM。
 */
async function handlePageChange(page: number) {
  pageNum.value = page;
  await loadLogList();
}

/**
 * 20261111-chenweihua：为「操作人」列补姓名。
 *
 * <p>日志表里 operator 存的是用户ID（显示出来是 "1"），后端新版接口会直接带
 * operatorName；旧版服务没有该字段时，这里按 ID 批量查一次用户列表回填，
 * 接口不可用（权限/网络问题）时静默保留原值，不影响日志展示。</p>
 *
 * @param items 已完成字段映射的日志列表（原地修改 userName）
 */
async function fillNumericUserNames(items: { userName?: string }[]) {
  // 只处理纯数字的操作人值，已经是姓名的直接跳过
  const ids = Array.from(
    new Set(items.map(i => (i.userName && /^\d+$/.test(i.userName) ? i.userName : '')).filter(Boolean))
  );
  if (ids.length === 0) return;
  try {
    const { data, error } = await fetchGetUserListByIds(ids);
    if (error || !Array.isArray(data) || data.length === 0) return;
    const nameMap = new Map<string, string>();
    data.forEach((u: any) => {
      const name = u?.nickName || u?.userName;
      if (name) nameMap.set(String(u.userId ?? u.id), name);
    });
    if (nameMap.size === 0) return;
    items.forEach(i => {
      const name = i.userName ? nameMap.get(i.userName) : undefined;
      if (name) i.userName = name;
    });
  } catch (e) {
    // 补全失败不影响日志本身，保留原始 ID 展示
    console.warn('[ProcessInstOperateLog] 操作人姓名补全失败:', e);
  }
}

/**
 * 关闭抽屉
 */
function handleClose() {
  emit('update:visible', false);
  emit('close');
}

/**
 * 获取时间线项颜色
 */
function getTimelineItemType(item: OperateLogItem): 'success' | 'default' | 'warning' | 'error' | 'info' {
  if (item.status === 'end' || item.bold) {
    return 'warning';
  }
  return 'info';
}

/**
 * 获取时间线图标
 */
function getTimelineIcon(item: OperateLogItem) {
  if (item.status === 'end' || item.bold) {
    return CheckmarkCircleOutline;
  }
  return TimeOutline;
}

/**
 * 格式化日志内容
 */
function formatLogContent(content: string): string {
  if (!content) return '';

  let result = content;

  // 20260801-清理：去掉模板字符串拼接 null/undefined 产生的"null" / "undefined" / ": null" / ":undefined" / " null" 等
  // 例: "操作类型: null" -> "操作类型:" ；"备注:undefined" -> "备注:" ；"用户: null" -> "用户:"
  result = result
    // 处理 键: 值 形式（值为 null/undefined/空）
    .replace(/(:\s*)(null|undefined)\b/g, '$1')
    .replace(/(:\s*)(null|undefined)(\s*[，。、,])/g, '$1$3')
    // 处理 裸 null/undefined（前后是中文/标点/开头/结尾）
    .replace(/(^|[\s，。、(])(\s*)(null|undefined)(\s*)(?=$|[\s，。、)；])/g, '$1')
    .replace(/\s+(null|undefined)\s+/g, ' ')
    .replace(/^(null|undefined)\s*/i, '')
    .replace(/\s*(null|undefined)$/i, '');

  // 处理值变化的高亮显示：由"A"更新为"B"
  result = result.replace(
    /由"([^"]*)"更新为"([^"]*)"/g,
    '由"<span class="log-old-value">$1</span>"更新为"<span class="log-new-value">$2</span>"'
  );

  // 处理自动关联触发的标记
  result = result.replace(/\[自动\]/g, '<span class="log-auto-tag">[自动]</span>');
  result = result.replace(/\[自动初始化\]/g, '<span class="log-auto-init-tag">[自动初始化]</span>');

  return result;
}

/**
 * 20260723-新增：解析 extraData JSON 为可读的详情列表
 */
interface ExtraDataDetail {
  formFields?: { field: string; label: string; before: string; after: string; large?: boolean }[];
  attachments?: { name: string; before: string | null; after: string | null }[];
  opinion?: { before: string; after: string };
  approvalResult?: { before: string; after: string; beforeLabel: string; afterLabel: string };
}

function parseExtraData(extraDataStr?: string): ExtraDataDetail | null {
  if (!extraDataStr) return null;
  try {
    return JSON.parse(extraDataStr);
  } catch {
    return null;
  }
}

/**
 * 20260801-新增：截断用于日志面板的字符串值，避免被巨型 JSON 撑爆。
 * - 阈值默认 120 字符；超过则截断 + 附加 "…[N字符]"
 * - 仅在 string 长度超过阈值时截断；其他类型（数字、布尔等）原样返回
 */
const LOG_VALUE_MAX_LEN = 120;
function truncateForLog(v: string): string {
  if (typeof v !== 'string') return v;
  if (v.length <= LOG_VALUE_MAX_LEN) return v;
  return `${v.slice(0, LOG_VALUE_MAX_LEN)}…[共 ${v.length} 字符]`;
}

/**
 * 20261127-chenweihua：表单字段标签的展示文案。
 * 用户要求同时看到「字段 key」和「中文字段名」，形如：
 *   Fa0qmsec28hrakc（客户名称）: "3455555" (新增)
 * 只有 key、或中文名与 key 相同时不重复括号。
 */
function fieldLabelHtml(f: { field?: string; label?: string }): string {
  const field = (f.field || '').trim();
  // 日志里 label 常等于 field（保存时没拿到中文名）→ 用详情页传入的映射兜底解析
  const rawLabel = (f.label || '').trim();
  const label = rawLabel && rawLabel !== field ? rawLabel : (props.fieldLabels?.[field] || '').trim();
  if (field && label && label !== field) return `${escapeHtml(field)}（${escapeHtml(label)}）`;
  return escapeHtml(label || field);
}

/**
 * 渲染 extraData 为 HTML 片段。
 * 20261004-chenweihua：这些字段全部来自用户输入（表单值/附件名/审批意见），
 * 这里拼的是 HTML 字符串且结果走 v-html，逐个转义后再插值，防存储型 XSS。
 * 真假判断仍用未转义原值：escapeHtml 只会变长不会清空，不影响分支。
 */
function renderExtraDataHtml(extraDataStr?: string): string {
  const data = parseExtraData(extraDataStr);
  if (!data) return '';

  const parts: string[] = [];

  if (data.formFields?.length) {
    const fields = data.formFields as {
      field?: string;
      label: string;
      before: string;
      after: string;
      large?: boolean;
    }[];
    parts.push('<div class="log-detail-section"><div class="log-detail-title">表单字段变更</div>');
    for (const f of fields) {
      if (!f.before && !f.after) continue;
      // 20260801-新增：后端返回的"大字段"渲染时只显示字段名 + 简述（如 "Array(8)"），
      // 避免日志面板被巨型 JSON 撑爆。
      if (f.large) {
        const beforeSummary = f.before == null || f.before === '' ? '空' : escapeHtml(f.before);
        const afterSummary = f.after == null || f.after === '' ? '空' : escapeHtml(f.after);
        const change =
          f.before && f.after
            ? `<span class="log-large-val">${beforeSummary}</span> → <span class="log-large-val">${afterSummary}</span>（已省略详情）`
            : f.before
              ? `<span class="log-large-val">${beforeSummary}</span> <span class="log-del-tag">(已清空)</span>`
              : `<span class="log-large-val">${afterSummary}</span> <span class="log-add-tag">(新增)</span>`;
        parts.push(
          `<div class="log-detail-row"><span class="log-field-label">${fieldLabelHtml(f)}:</span> ${change}</div>`
        );
        continue;
      }
      const safeBefore = f.before == null ? '' : escapeHtml(truncateForLog(String(f.before)));
      const safeAfter = f.after == null ? '' : escapeHtml(truncateForLog(String(f.after)));
      const change = safeBefore
        ? safeAfter
          ? `<span class="log-old-val">${safeBefore}</span> → <span class="log-new-val">${safeAfter}</span>`
          : `<span class="log-del-val">${safeBefore}</span> <span class="log-del-tag">(已清空)</span>`
        : `<span class="log-add-val">${safeAfter}</span> <span class="log-add-tag">(新增)</span>`;
      parts.push(
        `<div class="log-detail-row"><span class="log-field-label">${fieldLabelHtml(f)}:</span> ${change}</div>`
      );
    }
    parts.push('</div>');
  }

  if (data.attachments?.length) {
    const atts = data.attachments as { name: string; before: string | null; after: string | null }[];
    const added = atts.filter(a => a.after && !a.before);
    const removed = atts.filter(a => a.before && !a.after);
    parts.push('<div class="log-detail-section"><div class="log-detail-title">附件变更</div>');
    if (added.length) {
      parts.push(
        `<div class="log-detail-row"><span class="log-add-tag">+ 上传:</span> ${added.map(a => escapeHtml(a.name)).join('、')}</div>`
      );
    }
    if (removed.length) {
      parts.push(
        `<div class="log-detail-row"><span class="log-del-tag">- 删除:</span> ${removed.map(a => escapeHtml(a.name)).join('、')}</div>`
      );
    }
    parts.push('</div>');
  }

  if (data.opinion) {
    const o = data.opinion;
    if (o.before || o.after) {
      const safeBefore = o.before == null ? '' : escapeHtml(String(o.before));
      const safeAfter = o.after == null ? '' : escapeHtml(String(o.after));
      const val = safeBefore
        ? safeAfter
          ? `<span class="log-old-val">${safeBefore}</span> → <span class="log-new-val">${safeAfter}</span>`
          : `<span class="log-del-val">${safeBefore}</span> <span class="log-del-tag">(已清空)</span>`
        : `<span class="log-add-val">${safeAfter}</span> <span class="log-add-tag">(新增)</span>`;
      parts.push(
        `<div class="log-detail-section"><div class="log-detail-title">审批意见</div><div class="log-detail-row">${val}</div></div>`
      );
    }
  }

  if (data.approvalResult) {
    const a = data.approvalResult;
    if (a.beforeLabel || a.afterLabel) {
      const safeBefore = a.beforeLabel == null ? '' : escapeHtml(String(a.beforeLabel));
      const safeAfter = a.afterLabel == null ? '' : escapeHtml(String(a.afterLabel));
      const val = safeBefore
        ? safeAfter
          ? `${safeBefore} → ${safeAfter}`
          : `${safeBefore} → <span class="log-del-tag">(已清除)</span>`
        : `<span class="log-add-tag">+ ${safeAfter}</span>`;
      parts.push(
        `<div class="log-detail-section"><div class="log-detail-title">审批结果</div><div class="log-detail-row">${val}</div></div>`
      );
    }
  }

  return parts.join('');
}

// 暴露方法给父组件
defineExpose({
  loadLogList
});
</script>

<template>
  <NDrawer
    :show="drawerVisible"
    :width="900"
    :mask-closable="true"
    @update:show="(val: boolean) => emit('update:visible', val)"
    @close="handleClose"
  >
    <!-- 20261110-chenweihua：抽屉正文内边距统一为上下 6px、左右 12px（与详情页其它卡片一致） -->
    <NDrawerContent
      :title="drawerTitle"
      :native-scrollbar="false"
      :body-content-style="{ padding: '6px 12px' }"
      closable
    >
      <template #header>
        <div class="drawer-header">
          <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          <span>{{ drawerTitle }}</span>
        </div>
      </template>

      <div class="log-container">
        <!-- 加载状态 -->
        <NSpin :show="loading">
          <!-- 空状态 -->
          <NEmpty v-if="!loading && logList.length === 0" description="暂无操作日志" />

          <!-- 时间线 -->
          <NTimeline v-else class="custom-timeline">
            <NTimelineItem
              v-for="(item, idx) in logList"
              :key="(item.id ?? 'k-' + idx) + '-' + String(item.date || '')"
              :type="getTimelineItemType(item)"
              :title="item.bold ? '流程节点' : undefined"
            >
              <template #icon>
                <NIcon aria-hidden="true">
                  <component :is="getTimelineIcon(item)" />
                </NIcon>
              </template>

              <!-- 日志内容卡片 -->
              <div class="log-card" :class="{ 'log-card-bold': item.bold }">
                <!-- 20261111-chenweihua：一行三列 —— 时间在最左、日志内容居中、操作人靠右 -->
                <div class="log-row">
                  <span class="log-time">{{ item.date }}</span>
                  <div class="log-content">
                    <!-- 20260728-新增：操作类型标签（仅在真正为 SAVE_DRAFT/AUTO_SAVE 时显示） -->
                    <NTag
                      v-if="item.operateType === 'SAVE_DRAFT' || item.operateType === 'AUTO_SAVE'"
                      :type="item.operateType === 'AUTO_SAVE' ? 'info' : 'success'"
                      size="small"
                      class="log-type-tag"
                    >
                      {{ item.operateType === 'AUTO_SAVE' ? '自动保存' : '暂存' }}
                    </NTag>
                    <div class="log-text" v-html="sanitizeRichTextHtml(formatLogContent(item.content || ''))"></div>
                  </div>
                  <div class="log-tail">
                    <NTag v-if="item.bold" type="warning" size="small">节点事件</NTag>
                    <!-- 20261110-chenweihua：显式标注"操作人"，避免只看到一串用户名/编号时不知其含义 -->
                    <span v-if="item.userName || item.createBy" class="log-creator">
                      操作人：{{ item.userName || item.createBy }}
                    </span>
                  </div>
                </div>

                <!--
 20260723-新增：变更详情（extraData 格式化显示）
                     20261111-chenweihua：改为使用加载时预渲染好的 extraHtml，
                     没有可展示内容时不再渲染空容器
-->
                <div v-if="item.extraHtml" class="log-extra-data" v-html="sanitizeRichTextHtml(item.extraHtml)"></div>
              </div>
            </NTimelineItem>
          </NTimeline>
        </NSpin>
      </div>

      <template #footer>
        <div class="drawer-footer">
          <span class="log-count">共 {{ total || logList.length }} 条记录</span>
          <!-- 20261127-chenweihua：日志较多时按页展示（后端分页，每页 10 条） -->
          <NPagination
            v-if="total > pageSize"
            v-model:page="pageNum"
            :page-size="pageSize"
            :item-count="total"
            size="small"
            :page-slot="5"
            @update:page="handlePageChange"
          />
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.drawer-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-icon {
  color: rgb(var(--primary-color));
}

.log-container {
  /* 20261110-chenweihua：内边距统一交给 NDrawerContent 的 body-content-style（6px 12px），
     这里不再叠加，否则实际留白会比设定值大一截 */
  padding: 0;
  min-height: 300px;
}

/* 时间线样式 */
.custom-timeline {
  padding-left: 0;
}

/*
 * 20261127-chenweihua：按用户要求「日志内容从最左侧开始」。
 * Naive UI 的时间线默认给内容留出图标轨道的缩进（图标宽度 + 间距，约 30~40px），
 * 这里把图标轨道收起、内容左边距归零，卡片直接贴住容器左边缘。
 * 卡片自身的边框/背景仍保留，条目之间的分隔不受影响。
 */
:deep(.n-timeline-item-timeline) {
  display: none;
}

:deep(.n-timeline-item-content) {
  margin-left: 0 !important;
  padding-left: 0;
}

:deep(.n-timeline-item) {
  /*
   * 20261111-chenweihua：日志条目之间只留 6px，之前 16px + 50px 最小高度
   * 让相邻两张卡片间隔过大，看起来像两块不相关内容。
   * 不再设 min-height：条目高度交给内容自身决定，多行的意见/变更详情不会被挤压。
   *
   * 20261127-chenweihua：用户反馈间距仍然偏大，卡片自身 padding 也一并收紧
   * （见下方 .log-card），这里再压到 2px，相邻日志靠边框区分即可。
   */
  padding-bottom: 2px;
}

:deep(.n-timeline-item-content) {
  padding-bottom: 0;
}

/*
 * 20261111-chenweihua：时间改为卡片内的一列（不再用 NTimelineItem 的 :time），
 * 因此这里不再需要重排 Naive 的 __meta 节点；标题（流程节点）仍独占一行。
 */
:deep(.n-timeline-item-content__title) {
  margin-bottom: 4px;
}

/* 虚线时间线 */
:deep(.n-timeline-item:not(:last-child) .n-timeline-item-timeline__line) {
  border-left: 2px dashed var(--line-color);
}

/* 日志卡片 */
.log-card {
  background: var(--hover-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  /* 20261127-chenweihua：上下内边距 12px → 8px，条目间距收紧后不再显得空旷 */
  padding: 8px 12px;
  margin-top: 2px;
  transition: box-shadow 0.2s ease;
}

.log-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.log-card-bold {
  background: linear-gradient(135deg, #fff7e6 0%, #ffe7ba 100%);
  border-color: #ffd591;
}

/* 20261111-chenweihua：卡片内一行三列 —— 时间 | 日志内容 | 操作人 */
.log-row {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 8px;
}

.log-time {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.6;
  padding-top: 2px;
  white-space: nowrap;
}

/* 日志内容：占满中间剩余宽度 */
.log-content {
  flex: 1 1 200px;
  min-width: 0;
  line-height: 1.6;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  flex-wrap: wrap;
}

/* 右侧尾部（节点事件标签 + 操作人），始终贴右 */
.log-tail {
  flex: 0 0 auto;
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.log-text {
  color: var(--text-1);
  word-break: break-word;
}

.log-type-tag {
  flex-shrink: 0;
  margin-top: 2px;
}

/* 旧值样式：红色删除线 */
:deep(.log-old-value) {
  color: #ff4d4f;
  text-decoration: line-through;
  background-color: #fff2f0;
  padding: 0 4px;
  border-radius: 2px;
}

/* 新值样式：绿色加粗 */
:deep(.log-new-value) {
  color: #52c41a;
  font-weight: bold;
  background-color: #f6ffed;
  padding: 0 4px;
  border-radius: 2px;
}

/* 自动触发标记 */
:deep(.log-auto-tag) {
  color: #faad14;
  font-size: 12px;
  background-color: #fffbe6;
  padding: 0 4px;
  border-radius: 2px;
  margin-right: 4px;
  display: inline-block;
}

/* 自动初始化标记 */
:deep(.log-auto-init-tag) {
  color: rgb(var(--primary-color));
  font-size: 12px;
  background-color: rgb(var(--primary-color) / 0.06);
  padding: 0 4px;
  border-radius: 2px;
  margin-right: 4px;
  display: inline-block;
}

/* 20261111-chenweihua：操作人已并入 .log-tail 单行展示，不再需要分隔线与上方留白 */
.log-creator {
  color: var(--text-3);
  font-size: 12px;
  white-space: nowrap;
}

/* 抽屉底部 */
.drawer-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.log-count {
  color: var(--text-3);
  font-size: 12px;
}

/* 20260723-新增：变更详情 extraData 样式 */
/* 20261127-chenweihua：外边距/内边距收紧（8→6 / 8+12→6+10），与卡片间距保持一致 */
.log-extra-data {
  margin-top: 6px;
  padding: 6px 10px;
  background: #f8f9fa;
  border-radius: 4px;
  border-left: 3px solid rgb(var(--primary-color));
}

:deep(.log-detail-section) {
  margin-bottom: 4px;
}

:deep(.log-detail-title) {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 2px;
}

:deep(.log-detail-row) {
  font-size: 13px;
  color: #555;
  /* 20261127-chenweihua：行间不再额外留白，靠行高区分 */
  padding: 0;
}

:deep(.log-field-label) {
  color: var(--text-2);
  margin-right: 4px;
  font-weight: 500;
}

:deep(.log-old-val) {
  color: #ff4d4f;
  text-decoration: line-through;
  background: #fff2f0;
  padding: 0 3px;
  border-radius: 2px;
}

:deep(.log-new-val) {
  color: #52c41a;
  font-weight: bold;
  background: #f6ffed;
  padding: 0 3px;
  border-radius: 2px;
}

:deep(.log-add-val) {
  color: #52c41a;
  background: #f6ffed;
  padding: 0 3px;
  border-radius: 2px;
}

:deep(.log-add-tag) {
  color: #52c41a;
  font-size: 11px;
  margin-left: 2px;
}

:deep(.log-del-val) {
  color: #ff4d4f;
  text-decoration: line-through;
  background: #fff2f0;
  padding: 0 3px;
  border-radius: 2px;
}

:deep(.log-del-tag) {
  color: #ff4d4f;
  font-size: 11px;
  margin-left: 2px;
}

/* 20260801-新增：大字段样式（仅显示简述，不展开 JSON） */
:deep(.log-large-val) {
  color: var(--text-2);
  font-style: italic;
  background: var(--fill-3);
  padding: 0 3px;
  border-radius: 2px;
}
</style>
