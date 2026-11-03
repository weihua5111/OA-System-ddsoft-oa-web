<script lang="ts" setup>
import { computed, ref } from 'vue';
import { Icon } from '@iconify/vue';

/**
 * 办件进度（独立页）
 * -----------------------------------------------------------------------------
 * 用途：从 service-hall「办件进度」区块独立出来的页面，供客户 / 供应商 / 合作伙伴
 *       单独跟踪办事进度，实时查看办结情况。
 * 定位：BlankLayout 全屏铺满（已在 blank-layout 无内边距白名单中登记），constant: true 免登录访问。
 * 后台数据：当前为演示静态数据，后续对接受理编号查询接口 / 办件列表接口。
 */
defineOptions({ name: 'AffairProgress' });

/** 我的办件（办事进度跟踪）status: processing=办理中 approved=已受理 finished=已办结 */
const myAffairs = [
  {
    title: '2026 年 8 月对账确认单',
    no: 'DJ202608150001',
    type: '对账结算',
    date: '2026-08-15',
    status: 'processing',
    progress: 60
  },
  {
    title: '经销商合作协议续签',
    no: 'HT202608120008',
    type: '合同服务',
    date: '2026-08-12',
    status: 'approved',
    progress: 35
  },
  {
    title: '售后维修工单（设备 #A210）',
    no: 'SH202608100003',
    type: '售后服务',
    date: '2026-08-10',
    status: 'finished',
    progress: 100
  },
  {
    title: '供应商资质年审材料',
    no: 'ZZ202608080012',
    type: '资质认证',
    date: '2026-08-08',
    status: 'processing',
    progress: 75
  }
];

/** 办件状态统计（顶部统计卡） */
const affairStats = computed(() => {
  const list = myAffairs;
  return [
    {
      key: 'all',
      label: '全部办件',
      count: list.length,
      icon: 'mdi:file-document-multiple-outline',
      // 20261022-chenweihua-图标配色改读 --ap-* 令牌：
      // 原来写死浅色底（#eff6ff 等），暗色主题下是四个刺眼的亮块。
      color: 'var(--ap-stat-all)',
      bg: 'var(--ap-stat-all-bg)'
    },
    {
      key: 'processing',
      label: '办理中',
      count: list.filter(a => a.status === 'processing').length,
      icon: 'mdi:progress-clock',
      color: 'var(--ap-stat-processing)',
      bg: 'var(--ap-stat-processing-bg)'
    },
    {
      key: 'approved',
      label: '已受理',
      count: list.filter(a => a.status === 'approved').length,
      icon: 'mdi:clipboard-check-outline',
      color: 'var(--ap-stat-approved)',
      bg: 'var(--ap-stat-approved-bg)'
    },
    {
      key: 'finished',
      label: '已办结',
      count: list.filter(a => a.status === 'finished').length,
      icon: 'mdi:check-circle-outline',
      color: 'var(--ap-stat-finished)',
      bg: 'var(--ap-stat-finished-bg)'
    }
  ];
});

/** 受理编号查询输入框 */
const receiptNo = ref('');

/** 办件进度查询（演示：占位提示，后续对接受理编号查询接口） */
function handleQueryReceipt() {
  // TODO: 对接办件查询接口（受理编号 / 手机号）
  if (receiptNo.value.trim()) {
    window.$message?.info?.(`演示环境：受理编号「${receiptNo.value.trim()}」查询待接入`);
  } else {
    window.$message?.info?.('演示环境：请输入受理编号');
  }
}

/** 查看办件详情（演示：占位提示，后续对接办件详情接口） */
function handleViewAffair(title: string) {
  // TODO: 对接办件详情接口
  window.$message?.info?.(`演示环境：「${title}」详情待接入`);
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
              placeholder="请输入受理编号，如：DJ202608150001"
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

        <!-- 我的办件列表 -->
        <div class="ap-affair-list">
          <div
            v-for="a in myAffairs"
            :key="a.no"
            class="ap-affair-item"
            role="button"
            tabindex="0"
            @click="handleViewAffair(a.title)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="ap-affair-info">
              <div class="ap-affair-title-row">
                <span class="ap-affair-title">{{ a.title }}</span>
                <span class="ap-affair-status" :class="'ap-status-' + a.status">
                  {{ a.status === 'processing' ? '办理中' : a.status === 'approved' ? '已受理' : '已办结' }}
                </span>
              </div>
              <div class="ap-affair-meta">
                <span>受理编号：{{ a.no }}</span>
                <span>类型：{{ a.type }}</span>
                <span>提交：{{ a.date }}</span>
              </div>
              <div class="ap-affair-progress">
                <div class="ap-affair-progress-track">
                  <div
                    class="ap-affair-progress-bar"
                    :class="'ap-progress-' + a.status"
                    :style="{ width: a.progress + '%' }"
                  ></div>
                </div>
                <span class="ap-affair-progress-num">{{ a.progress }}%</span>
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
.ap-affair-progress {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 420px;
}
.ap-affair-progress-track {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: var(--ap-bg-track);
  overflow: hidden;
}
.ap-affair-progress-bar {
  height: 100%;
  border-radius: 999px;
  transition: width 0.5s;
}
.ap-progress-processing {
  background: var(--ap-bar-processing);
}
.ap-progress-approved {
  background: var(--ap-bar-approved);
}
.ap-progress-finished {
  background: var(--ap-bar-finished);
}
.ap-affair-progress-num {
  font-size: 12px;
  font-weight: 600;
  color: var(--ap-text-4);
  flex-shrink: 0;
}
.ap-affair-arrow {
  color: var(--ap-text-5);
  flex-shrink: 0;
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
