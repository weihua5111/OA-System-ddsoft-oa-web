<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { Icon } from '@iconify/vue';
import { fetchAffairTasks } from '@/service/api/affair-progress';
import type { AffairTask } from '@/types/api/affair-progress';
import { toAffairCard } from './mapping';
import type { AffairCard } from './mapping';

/**
 * 办件进度（独立页）
 * -----------------------------------------------------------------------------
 * 依赖：GET /workflow/task/all —— 与 /workflow/workflow/approval「全部」Tab 同一批流程实例
 * 被依赖：服务大厅「办件进度」入口、菜单 /affair-progress
 * 约束：真实接口强制登录态（守卫自 20261002 起按白名单把未登录访问送去登录页），
 *       页面不留假数据兜底；TaskVO 没有进度 / 完成度字段，因此不画进度条、不显示
 *       百分比，只呈现接口真实返回的当前步骤。
 */
defineOptions({ name: 'AffairProgress' });

const tasks = ref<AffairTask[]>([]);
/** 服务端去重并集的真实总条数；与已加载条数分开存，便于如实提示截断 */
const totalCount = ref(0);
const truncated = ref(false);
const loading = ref(false);
const loadError = ref('');

/** 受理编号查询输入框 */
const receiptNo = ref('');
const filterNo = ref('');

const affairs = computed(() => tasks.value.map(toAffairCard));

/**
 * 受理编号过滤：后端 /all 的 sn 参数只按 instId 匹配、keyword 只按 instName/procKey 匹配，
 * 都不能当流水号查询条件用，所以由 service 分页取全后在此按 no（sn → businessKey → instId）过滤。
 */
const visibleAffairs = computed(() => {
  const no = filterNo.value.toLowerCase();
  if (!no) return affairs.value;
  return affairs.value.filter(a => a.no.toLowerCase().includes(no));
});

/** 办件状态统计（全部 / 进行中 / 异常件 / 已办结，都按真实状态归类） */
const affairStats = computed(() => [
  {
    key: 'all',
    label: '全部办件',
    count: affairs.value.length,
    icon: 'mdi:file-document-multiple-outline',
    color: 'var(--ap-stat-all)',
    bg: 'var(--ap-stat-all-bg)'
  },
  {
    key: 'processing',
    label: '进行中',
    count: affairs.value.filter(a => a.statusKey === 'processing').length,
    icon: 'mdi:progress-clock',
    color: 'var(--ap-stat-processing)',
    bg: 'var(--ap-stat-processing-bg)'
  },
  {
    key: 'approved',
    label: '异常件',
    count: affairs.value.filter(a => a.statusKey === 'approved').length,
    icon: 'mdi:alert-circle-outline',
    color: 'var(--ap-stat-approved)',
    bg: 'var(--ap-stat-approved-bg)'
  },
  {
    key: 'finished',
    label: '已办结',
    count: affairs.value.filter(a => a.statusKey === 'finished').length,
    icon: 'mdi:check-circle-outline',
    color: 'var(--ap-stat-finished)',
    bg: 'var(--ap-stat-finished-bg)'
  }
]);

async function loadAffairs() {
  loading.value = true;
  loadError.value = '';
  try {
    const result = await fetchAffairTasks();
    tasks.value = result.tasks;
    totalCount.value = result.total;
    truncated.value = result.truncated;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '办件列表加载失败';
    tasks.value = [];
    totalCount.value = 0;
    truncated.value = false;
    window.$message?.error?.(loadError.value);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAffairs);

/** 查询时刷新真实数据再按受理编号过滤，避免按旧快照匹配 */
async function handleQueryReceipt() {
  filterNo.value = receiptNo.value.trim();
  await loadAffairs();
}

/** 打开与审批页「查看」一致的流程详情 */
function handleViewAffair(a: AffairCard) {
  if (!a.instanceId) {
    window.$message?.warning?.('该办件缺少流程实例信息，无法查看详情');
    return;
  }
  const query = new URLSearchParams({
    instanceId: a.instanceId,
    procId: a.definitionId,
    stepId: a.stepId,
    taskId: a.taskId,
    view: 'true'
  });
  window.open(
    `${window.location.origin}/workflow/form-detail/${encodeURIComponent(a.instanceId)}/${encodeURIComponent(a.definitionId)}?${query}`,
    '_blank'
  );
}
</script>

<template>
  <!-- 页面根容器：撑满高度并内部滚动（BlankLayout 已把本页加入无内边距白名单，全屏铺满） -->
  <div class="ap-root">
    <!-- 主体内容 -->
    <main class="ap-main">
      <div class="ap-card">
        <!-- 受理编号查询 -->
        <div class="ap-query-card">
          <span class="ap-query-icon"><Icon icon="mdi:progress-clock" :width="22" aria-hidden="true" /></span>
          <div class="ap-query-info">
            <b>办件进度查询</b>
            <i>输入受理编号，查询办事进度与办理结果</i>
          </div>
          <div class="ap-query-form">
            <input
              v-model="receiptNo"
              class="ap-query-input"
              placeholder="请输入受理编号（流水号）"
              @keyup.enter="handleQueryReceipt"
            />
            <button class="ap-query-btn" @click="handleQueryReceipt">
              <Icon icon="mdi:magnify" :width="16" aria-hidden="true" />
              查询
            </button>
          </div>
        </div>

        <!-- 办件状态统计 -->
        <div class="ap-affair-stats">
          <div v-for="st in affairStats" :key="st.key" class="ap-affair-stat">
            <span class="ap-affair-stat-icon" :style="{ color: st.color, background: st.bg }">
              <Icon :icon="st.icon" :width="20" aria-hidden="true" />
            </span>
            <div class="ap-affair-stat-num">{{ st.count }}</div>
            <div class="ap-affair-stat-label">{{ st.label }}</div>
          </div>
        </div>

        <!-- 分页取全触顶：如实告知统计与查询范围不完整，不静默截断后伪装成「查无此件」 -->
        <div v-if="truncated && !loading && !loadError" class="ap-affair-truncated" role="status">
          办件数量较多，已加载前 {{ affairs.length }} 条（共
          {{ totalCount }} 条）；下方统计与受理编号查询仅覆盖已加载部分。
        </div>

        <!-- 我的办件列表：真实流程实例，接口失败如实报错，不回退假数据 -->
        <div v-if="loadError" class="ap-affair-empty ap-affair-error">
          {{ loadError }}
          <button class="ap-retry-btn" @click="loadAffairs">重新加载</button>
        </div>
        <div v-else-if="loading" class="ap-affair-empty">正在加载办件…</div>
        <div v-else-if="visibleAffairs.length === 0" class="ap-affair-empty">
          {{ filterNo ? '未查询到受理编号「' + filterNo + '」对应的办件' : '暂无办件' }}
        </div>
        <div v-else class="ap-affair-list">
          <div
            v-for="a in visibleAffairs"
            :key="a.key"
            class="ap-affair-item"
            role="button"
            tabindex="0"
            @click="handleViewAffair(a)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="ap-affair-info">
              <div class="ap-affair-title-row">
                <span class="ap-affair-title">{{ a.title }}</span>
                <span class="ap-affair-status" :class="'ap-status-' + a.statusKey">{{ a.statusText }}</span>
                <!--
                  TaskVO 没有进度 / 完成度字段：不画进度条、不显示百分比，
                  只呈现接口真实返回的当前步骤，没有就不渲染；
                  20261111-chenweihua：改为跟标题、状态同一行，排在状态后面
                -->
                <div v-if="a.stepText" class="ap-affair-step">当前步骤：{{ a.stepText }}</div>
              </div>
              <div class="ap-affair-meta">
                <span>受理编号：{{ a.no }}</span>
                <span>类型：{{ a.type }}</span>
                <span>提交：{{ a.date }}</span>
              </div>
            </div>
            <Icon icon="mdi:chevron-right" :width="20" class="ap-affair-arrow" aria-hidden="true" />
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
/*
 * 20261022-chenweihua-暗色主题：色值全部改读 --ap-* 令牌（见 styles/theme.css）。
 * 令牌定义在全局入口引入的 theme.css 里：写在本文件的 <style scoped> 里，
 * `html.dark` 会被编译成 `html.dark[data-v-xxx]` 而永不生效。
 * 亮色取值与改造前的硬编码字面量逐字一致，浅色主题零回归。
 */

/* ============================================================
 * 页面根容器
 * ============================================================ */
/* 说明：本页使用 BlankLayout 统一 16px 内边距（未加入无内边距白名单），
   上/下/左/右间距由外层统一控制，此处仅给卡片之间留内间距。 */
.ap-root {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ============================================================
 * 主体卡片
 * ============================================================ */
.ap-main {
  width: 100%;
}
.ap-card {
  /* 20261103-chenweihua-按设计稿：卡片铺满父容器，去掉四周内边距与描边；
     背景色取页面 layout 令牌（--ap-bg-layout，在 theme.css 里定义），
     跟随系统浅色 / 暗色主题自动切换，不硬写死。 */
  background-color: var(--ap-bg-layout);
  border: none;
  border-radius: 12px;
  padding: 0;
  box-shadow: var(--ap-shadow-1);
}

/* 受理编号查询 */
.ap-query-card {
  display: flex;
  align-items: center;
  gap: 16px;
  background: var(--ap-bg-card);
  border: 1px solid var(--ap-line);
  border-radius: 16px;
  padding: 20px 24px;
  margin-bottom: 20px;
}
.ap-query-icon {
  width: 48px;
  height: 48px;
  border-radius: 13px;
  background: var(--ap-stat-all-bg);
  color: var(--ap-stat-all);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ap-query-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex-shrink: 0;
}
.ap-query-info b {
  font-size: 15px;
  font-weight: 700;
  color: var(--ap-text-1);
}
.ap-query-info i {
  font-style: normal;
  font-size: 12px;
  color: var(--ap-text-3);
}
.ap-query-form {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}
.ap-query-input {
  flex: 1;
  max-width: 380px;
  height: 40px;
  padding: 0 14px;
  border: 1px solid var(--ap-line-input);
  border-radius: 10px;
  font-size: 13px;
  color: var(--ap-text-1);
  outline: none;
  background: var(--ap-bg-input);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.ap-query-input:focus {
  border-color: var(--ap-primary);
  background: var(--ap-bg-card);
  box-shadow: 0 0 0 3px var(--ap-primary-soft);
}
.ap-query-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 20px;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, var(--ap-primary) 0%, var(--ap-primary-deep) 100%);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    transform 0.18s,
    opacity 0.18s,
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.ap-query-btn:hover {
  box-shadow: 0 6px 14px var(--ap-primary-shadow);
}

/* 办件状态统计 */
.ap-affair-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}
.ap-affair-stat {
  display: flex;
  align-items: center;
  gap: 14px;
  background: var(--ap-bg-card);
  border: 1px solid var(--ap-line);
  border-radius: 16px;
  padding: 16px 18px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.ap-affair-stat:hover {
  box-shadow: var(--ap-shadow-2);
  transform: translateY(-2px);
}
.ap-affair-stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ap-affair-stat-num {
  font-size: 22px;
  font-weight: 800;
  color: var(--ap-text-2);
  line-height: 1.2;
}
.ap-affair-stat-label {
  font-size: 12px;
  color: var(--ap-text-3);
}

/* 我的办件列表 */
.ap-affair-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ap-affair-item {
  display: flex;
  align-items: center;
  gap: 16px;
  background: var(--ap-bg-card);
  border: 1px solid var(--ap-line);
  border-radius: 14px;
  padding: 18px 20px;
  cursor: pointer;
  transition:
    transform 0.18s,
    opacity 0.18s,
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.ap-affair-item:hover {
  border-color: var(--ap-primary);
  box-shadow: var(--ap-shadow-3);
}
.ap-affair-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ap-affair-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ap-affair-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--ap-text-1);
}
.ap-affair-status {
  font-size: 11px;
  font-weight: 600;
  border-radius: 999px;
  padding: 3px 10px;
  flex-shrink: 0;
}
.ap-status-processing {
  color: var(--ap-chip-processing);
  background: var(--ap-chip-processing-bg);
}
.ap-status-approved {
  color: var(--ap-chip-approved);
  background: var(--ap-chip-approved-bg);
}
.ap-status-finished {
  color: var(--ap-chip-finished);
  background: var(--ap-chip-finished-bg);
}
.ap-affair-meta {
  display: flex;
  gap: 18px;
  font-size: 12px;
  color: var(--ap-text-3);
  flex-wrap: wrap;
}
/* TaskVO 没有进度 / 完成度字段：整块进度条（流转条纹 / 满条 / 百分比数字）已移除，
   这里只显示接口真实返回的当前步骤，没有就不渲染，不编造任何进度信息。 */
.ap-affair-step {
  font-size: 12px;
  font-weight: 600;
  color: var(--ap-text-4);
  /* 与标题同处一行：允许收缩，超长省略，避免把右侧箭头挤出去 */
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ap-affair-arrow {
  color: var(--ap-text-5);
  flex-shrink: 0;
}

/* 分页取全触顶提示：用告警色令牌，跟随浅色 / 暗色主题 */
.ap-affair-truncated {
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid var(--ap-chip-processing);
  border-radius: 12px;
  background: var(--ap-chip-processing-bg);
  color: var(--ap-chip-processing);
  font-size: 12px;
  line-height: 1.6;
}

/* 加载 / 错误 / 空结果：接口异常时如实显示，不用静态数据兜底 */
.ap-affair-empty {
  padding: 32px 20px;
  border: 1px solid var(--ap-line);
  border-radius: 14px;
  background: var(--ap-bg-card);
  color: var(--ap-text-3);
  font-size: 13px;
  text-align: center;
}
.ap-affair-error {
  color: var(--ap-chip-processing);
}
.ap-retry-btn {
  margin-left: 12px;
  border: none;
  border-radius: 8px;
  padding: 4px 12px;
  background: var(--ap-stat-all-bg);
  color: var(--ap-stat-all);
  font-size: 12px;
  cursor: pointer;
}

/* ============================================================
 * 响应式
 * ============================================================ */
@media (max-width: 1080px) {
  .ap-affair-stats {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 720px) {
  .ap-affair-stats {
    grid-template-columns: 1fr;
  }
  .ap-query-card {
    flex-wrap: wrap;
  }
  .ap-query-form {
    width: 100%;
    justify-content: stretch;
  }
}
</style>
