<!--
  20261006-chenweihua
  RecentAppViewer — 最近使用
  横向时间线展示最近使用过的流程

  20261217-chenweihua：接入真实流程数据
  · 数据源：GET /workflow/task/my-apply（「我的申请」列表，与审批页同一接口 / 同一套字段适配）；
  · 口径：按发起时间倒序，同一流程只保留最近一条，最多展示 5 条，时间换算成「N分钟前 / 昨天」等相对文案；
  · 点击：有实例 ID 时新窗口打开办理详情（与发起页发起后的详情路由一致）；
  · 取数失败保留空列表、不弹提示；只有预览 / 运行态（interactive）才允许点击跳转。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 最近应用：横向列表 + 时间戳
 * 20261217-chenweihua：数据改为实时请求「我的申请」接口
 */
import { computed, onMounted, ref } from 'vue';
import { fetchMyApplyList } from '@/service/api/workflow/tableFlowData';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import Avatar from '../shared/Avatar.vue';

interface RecentApp {
  id: string;
  name: string;
  icon?: string;
  time?: string;
  url?: string;
}

interface RecentAppConfig {
  title?: string;
  /** 是否显示标题（设置面板「开启标题」开关写入） */
  showBuiltinTitle?: boolean;
  showMore?: boolean;
  moreUrl?: string;
  /**
   * 2026-10-10 chenweihua：「更多」按钮配置（标题 Tab 的「更多」开关写入）。
   * 优先于 showMore；showMore 仅保留为存量数据显式开启的兼容入口。
   */
  builtinMore?: MoreAction;
  appList?: RecentApp[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: RecentAppConfig;
    width?: number;
    height?: number;
    /** 仅预览 / 运行态为 true：这时才允许点击跳转 */
    interactive?: boolean;
  }>(),
  { width: 360, height: 200, interactive: false }
);

const recentApps = ref<RecentApp[]>([]);

const title = computed(() => props.config?.title || '最近使用');
/**
 * 2026-10-10 chenweihua：「更多」按钮改为读标题 Tab 的唯一真源。
 *
 * 原来写的是 `showMore !== false`（默认 true），而设置面板里唯一的
 * 「更多」开关写的是 `config.more` / 镜像字段 `config.builtinMore` ——
 * 两套开关互不相通，用户在面板取消勾选后画布按钮仍在（用户截图反馈）。
 * 现改为读 builtinMore（面板提交时同步镜像），showMore 仅作显式开启的兼容入口。
 */
const moreConfig = computed(() => ({
  enabled: props.config?.builtinMore?.enabled ?? props.config?.showMore === true,
  text: props.config?.builtinMore?.text || '更多',
  url: props.config?.builtinMore?.url || props.config?.moreUrl || '',
  openMode: (props.config?.builtinMore?.openMode || 'newWindow') as 'newWindow' | 'modal'
}));

const visibleApps = computed(() => recentApps.value);

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));

/** 相对时间文案：刚刚 / N分钟前 / N小时前 / 昨天 / N天前 / MM-DD */
function formatRelativeTime(value?: string): string {
  if (!value) return '';
  // 后端是 "yyyy-MM-dd HH:mm:ss" 本地时间串，替换分隔符保证各浏览器都能解析
  const ts = new Date(value.replace(/-/g, '/')).getTime();
  if (!Number.isFinite(ts)) return '';
  const diff = Date.now() - ts;
  if (diff < 60_000) return '刚刚';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)}小时前`;
  if (diff < 2 * 86400_000) return '昨天';
  if (diff < 7 * 86400_000) return `${Math.floor(diff / 86400_000)}天前`;
  return value.slice(5, 10);
}

/** 办理详情地址：与发起页发起成功后打开的路由一致 */
function buildDetailUrl(instId: string, procId: string): string {
  if (!instId) return '';
  return (
    `/workflow/form-detail/${encodeURIComponent(instId)}/${encodeURIComponent(procId)}` +
    `?instanceId=${encodeURIComponent(instId)}` +
    `&procId=${encodeURIComponent(procId)}` +
    `&stepId=&taskId=&view=true`
  );
}

/** 拉取我最近发起的流程：按发起时间倒序、同流程去重取前 5 条；失败保留空列表 */
async function loadRecentApps() {
  try {
    const rows = await fetchMyApplyList();
    const sorted = [...(rows || [])].sort((a, b) => String(b.startdate || '').localeCompare(String(a.startdate || '')));
    const seen = new Set<string>();
    const list: RecentApp[] = [];
    for (const row of sorted) {
      const procId = String(row.procId || row.definitionId || '');
      const key = procId || String(row.definitionName || row.title || '');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const instId = String(row.instId || row.instanceId || '');
      list.push({
        id: instId || key,
        name: row.definitionName || row.title || '未命名流程',
        time: formatRelativeTime(row.startdate),
        url: buildDetailUrl(instId, procId)
      });
      if (list.length >= 5) break;
    }
    recentApps.value = list;
  } catch {
    /* 静默：画布组件取数失败不弹提示 */
  }
}

function handleAppClick(app: RecentApp) {
  if (!props.interactive) return;
  if (app.url) {
    window.open(app.url, '_blank', 'noopener');
  }
}

onMounted(loadRecentApps);
</script>

<template>
  <div class="ra" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="moreConfig" />
    <div class="ra__list">
      <button v-for="app in visibleApps" :key="app.id" type="button" class="ra__item" @click="handleAppClick(app)">
        <Avatar :name="app.name" :src="app.icon" size="md" />
        <span class="ra__name">{{ app.name }}</span>
        <span class="ra__time">{{ app.time }}</span>
      </button>
      <div v-if="visibleApps.length === 0" class="ra__empty">暂无最近使用的流程</div>
    </div>
  </div>
</template>

<style scoped>
.ra {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
}
.ra__list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  overflow-y: auto;
}
.ra__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  transition: background 0.15s;
  text-align: left;
}
.ra__item:hover {
  background: #f9fafb;
}
.ra__name {
  flex: 1;
  font-size: 14px;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ra__time {
  font-size: 12px;
  color: #9ca3af;
  white-space: nowrap;
}
.ra__empty {
  padding: 20px 0;
  text-align: center;
  font-size: 12px;
  color: #9ca3af;
}
</style>
