<script setup>
import { ref } from 'vue';

const showDetail = ref(false);
const currentDetail = ref({});
const detailTab = ref('payment');

const detailTabs = [
  { id: 'payment', name: '回款计划' },
  { id: 'customer', name: '客户信息' },
  { id: 'files', name: '合同文件' },
  { id: 'risk', name: '风险提醒' }
];

const contractList = ref([
  {
    id: 1,
    no: 'HT-2026001',
    name: '企业管理系统V3.0开发合同',
    customer: '北京XX科技',
    amount: '¥28.5万',
    date: '2026-03-10'
  },
  { id: 2, no: 'HT-2026002', name: 'OA系统升级合同', customer: '上海YY贸易', amount: '¥12.8万', date: '2026-03-15' },
  { id: 3, no: 'HT-2026003', name: '数据平台服务合同', customer: '深圳ZZ信息', amount: '¥19.2万', date: '2026-03-20' },
  { id: 4, no: 'HT-2026004', name: '小程序定制开发合同', customer: '广州AA科技', amount: '¥9.6万', date: '2026-03-25' }
]);

const openDetail = item => {
  currentDetail.value = item;
  showDetail.value = true;
};

const closeDetail = () => {
  showDetail.value = false;
};
</script>

<template>
  <div class="contract-viewer">
    <!-- 列表页 -->
    <div v-if="!showDetail" class="contract-list-page">
      <div class="list-header">
        <h2>合同管理</h2>
        <button class="btn-primary">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          新建合同
        </button>
      </div>

      <!-- 统计卡片 -->
      <div class="stats-row">
        <div class="stat-card blue">
          <p class="stat-label">合同总数</p>
          <p class="stat-value">126</p>
        </div>
        <div class="stat-card green">
          <p class="stat-label">有效合同</p>
          <p class="stat-value">98</p>
        </div>
        <div class="stat-card orange">
          <p class="stat-label">即将到期</p>
          <p class="stat-value">7</p>
        </div>
      </div>

      <!-- 列表表格 -->
      <div class="table-wrapper">
        <div class="table-head">
          <div>合同编号</div>
          <div>合同名称</div>
          <div>客户</div>
          <div>金额</div>
          <div>签订日期</div>
          <div>状态</div>
          <div>操作</div>
        </div>
        <div
          v-for="item in contractList"
          :key="item.id"
          class="table-row"
          role="button"
          tabindex="0"
          @click="openDetail(item)"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          <div>{{ item.no }}</div>
          <div>{{ item.name }}</div>
          <div>{{ item.customer }}</div>
          <div>{{ item.amount }}</div>
          <div>{{ item.date }}</div>
          <div><span class="status-badge green">已生效</span></div>
          <div
            class="action-link"
            role="button"
            tabindex="0"
            @click.stop="openDetail(item)"
            @keydown.enter.prevent="($event.currentTarget).click()"
            @keydown.space.prevent="($event.currentTarget).click()"
          >
            查看
          </div>
        </div>
      </div>
    </div>

    <!-- 详情页 -->
    <div v-if="showDetail" class="contract-detail-page">
      <!-- 顶部 -->
      <div class="detail-header">
        <div class="detail-header-left">
          <div
            class="back-btn"
            role="button"
            tabindex="0"
            @click="closeDetail"
            @keydown.enter.prevent="($event.currentTarget).click()"
            @keydown.space.prevent="($event.currentTarget).click()"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            返回
          </div>
          <div class="detail-title-row">
            <span class="status-badge green">已生效</span>
            <h1 class="detail-title">{{ currentDetail.name }}</h1>
          </div>
          <p class="detail-meta">合同编号：{{ currentDetail.no }} | 签订日期：{{ currentDetail.date }}</p>
        </div>
        <div class="detail-header-right">
          <button class="btn-primary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            编辑合同
          </button>
          <button class="btn-default">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            下载合同
          </button>
        </div>
      </div>

      <!-- 数据概览 -->
      <div class="stats-grid">
        <div class="stat-item blue">
          <p class="stat-label">合同金额</p>
          <p class="stat-value">{{ currentDetail.amount }}</p>
        </div>
        <div class="stat-item green">
          <p class="stat-label">已回款</p>
          <p class="stat-value">¥8.5万</p>
          <p class="stat-desc">30%</p>
        </div>
        <div class="stat-item orange">
          <p class="stat-label">待回款</p>
          <p class="stat-value">¥20万</p>
          <p class="stat-desc">70%</p>
        </div>
        <div class="stat-item purple">
          <p class="stat-label">合同期限</p>
          <p class="stat-value">12个月</p>
        </div>
        <div class="stat-item red">
          <p class="stat-label">履行进度</p>
          <p class="stat-value">68%</p>
        </div>
        <div class="stat-item teal">
          <p class="stat-label">剩余天数</p>
          <p class="stat-value">286天</p>
        </div>
      </div>

      <!-- 基础信息 -->
      <div class="info-section">
        <h3 class="section-title">合同基础信息</h3>
        <div class="info-grid">
          <div class="info-item">
            <p class="info-label">合同名称</p>
            <p class="info-value">{{ currentDetail.name }}</p>
          </div>
          <div class="info-item">
            <p class="info-label">合同编号</p>
            <p class="info-value">{{ currentDetail.no }}</p>
          </div>
          <div class="info-item">
            <p class="info-label">合同状态</p>
            <p class="info-value">已生效</p>
          </div>
          <div class="info-item">
            <p class="info-label">签订日期</p>
            <p class="info-value">{{ currentDetail.date }}</p>
          </div>
          <div class="info-item">
            <p class="info-label">到期日期</p>
            <p class="info-value">2027-03-19</p>
          </div>
          <div class="info-item">
            <p class="info-label">合同类型</p>
            <p class="info-value">技术开发合同</p>
          </div>
          <div class="info-item">
            <p class="info-label">甲方单位</p>
            <p class="info-value">{{ currentDetail.customer }}</p>
          </div>
          <div class="info-item">
            <p class="info-label">乙方单位</p>
            <p class="info-value">我公司技术有限公司</p>
          </div>
        </div>

        <div class="info-desc">
          <p class="info-label">合同说明</p>
          <p class="desc-text">
            本合同为企业管理系统V3.0定制开发服务合同，包含需求调研、UI设计、前后端开发、测试部署、售後维护等服务。适合总金额28.5万元，分三期支付：首付30%。中期40%。尾款30%。
          </p>
        </div>

        <div class="info-files">
          <p class="info-label">合同附件</p>
          <div class="file-list">
            <div class="file-item">
              <span class="file-icon pdf">PDF</span>
              合同正本.pdf
            </div>
            <div class="file-item">
              <span class="file-icon pdf">PDF</span>
              需求说明书.pdf
            </div>
          </div>
        </div>
      </div>

      <!-- Tab 栏 -->
      <div class="tabs-bar">
        <div
          v-for="t in detailTabs"
          :key="t.id"
          class="tab-item"
          :class="[{ active: detailTab === t.id }]"
          role="button"
          tabindex="0"
          @click="detailTab = t.id"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          {{ t.name }}
        </div>
      </div>

      <!-- 详情内容 -->
      <div class="tab-content">
        <div v-if="detailTab === 'payment'">
          <div class="payment-item">
            <div class="payment-header">首付（30%）</div>
            <div class="payment-meta">
              金额：¥85,500 | 状态：
              <span class="pass">已回款</span>
            </div>
          </div>
          <div class="payment-item">
            <div class="payment-header">中期款（40%）</div>
            <div class="payment-meta">
              金额：¥114,000 | 状态：
              <span class="pending">待回款</span>
            </div>
          </div>
        </div>
        <div v-if="detailTab === 'customer'">
          <div class="detail-item">
            <span>客户名称：</span>
            {{ currentDetail.customer }}
          </div>
          <div class="detail-item">
            <span>对接人：</span>
            张经理 | 电话：13500135000
          </div>
        </div>
        <div v-if="detailTab === 'files'">
          <div class="file-doc-item">
            <span>合同正本.pdf</span>
            <span class="file-link">下载</span>
          </div>
        </div>
        <div v-if="detailTab === 'risk'">
          <div class="risk-item">
            <p class="risk-title">中期款未回款</p>
            <p class="risk-desc">请及时跟进客户付款进度</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.contract-viewer {
  width: 100%;
  min-height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
}
.contract-list-page,
.contract-detail-page {
  background: rgb(var(--container-bg-color, 255 255 255));
  min-height: 100%;
}

.list-header {
  padding: 24px 32px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.list-header h2 {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.btn-primary {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #165dff;
  color: white;
  border: none;
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.btn-default {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #f4f4f5;
  color: var(--text-2, rgb(102, 102, 102));
  border: none;
  padding: 8px 14px;
  font-size: 13px;
  cursor: pointer;
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  padding: 20px 32px;
}
.stat-card {
  padding: 16px;
}
.stat-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
}
.stat-card.blue {
  background: #eff6ff;
}
.stat-card.green {
  background: #f0fdf4;
}
.stat-card.orange {
  background: #fff7ed;
}

.table-wrapper {
  margin: 0 32px 24px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
}
.table-head {
  display: grid;
  grid-template-columns: 1.5fr 2fr 1.5fr 1fr 1.2fr 1fr 0.8fr;
  padding: 10px 16px;
  background: #f9fafb;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-3, rgb(136, 136, 136));
  border-bottom: 1px solid #e5e7eb;
}
.table-row {
  display: grid;
  grid-template-columns: 1.5fr 2fr 1.5fr 1fr 1.2fr 1fr 0.8fr;
  padding: 12px 16px;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  align-items: center;
  cursor: pointer;
  transition: background 0.2s;
}
.table-row:last-child {
  border-bottom: none;
}
.table-row:hover {
  background: #f9fafb;
}
.status-badge {
  font-size: 12px;
  padding: 3px 10px;
  font-weight: 500;
}
.status-badge.green {
  background: #dcfce7;
  color: #16a34a;
}
.action-link {
  color: #165dff;
  font-size: 13px;
}

/* 详情页 */
.detail-header {
  padding: 24px 32px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;
}
.back-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 14px;
  cursor: pointer;
  margin-bottom: 8px;
}
.back-btn:hover {
  color: #165dff;
}
.detail-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.detail-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
}
.detail-meta {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.detail-header-right {
  display: flex;
  gap: 8px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.stat-item {
  padding: 16px;
}
.stat-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
}
.stat-desc {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-top: 2px;
}
.stat-item.blue {
  background: #eff6ff;
}
.stat-item.green {
  background: #f0fdf4;
}
.stat-item.orange {
  background: #fff7ed;
}
.stat-item.purple {
  background: #f5f3ff;
}
.stat-item.red {
  background: #fef2f2;
}
.stat-item.teal {
  background: #f0fdfa;
}

.info-section {
  padding: 24px 32px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 16px;
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.info-item {
  background: #f9fafb;
  padding: 12px;
}
.info-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.info-value {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}
.info-desc {
  background: #f9fafb;
  padding: 12px;
  margin-bottom: 12px;
}
.desc-text {
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  line-height: 1.6;
  margin-top: 4px;
}
.info-files {
  background: #f9fafb;
  padding: 12px;
}
.file-list {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}
.file-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e5e7eb;
  font-size: 12px;
  cursor: pointer;
}
.file-icon {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 4px;
}
.file-icon.pdf {
  background: #fee2e2;
  color: #dc2626;
}

.tabs-bar {
  display: flex;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 0 32px;
}
.tab-item {
  padding: 14px 16px;
  font-size: 14px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
}
.tab-item:hover {
  color: #165dff;
}
.tab-item.active {
  color: #165dff;
  border-bottom-color: #165dff;
  font-weight: 500;
}

.tab-content {
  padding: 20px 32px;
}
.payment-item {
  background: #f9fafb;
  padding: 14px;
  margin-bottom: 8px;
}
.payment-header {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.payment-meta {
  font-size: 13px;
  color: var(--text-3, rgb(136, 136, 136));
}
.pass {
  color: #16a34a;
  font-weight: 500;
}
.pending {
  color: #ea580c;
  font-weight: 500;
}

.detail-item {
  background: #f9fafb;
  padding: 10px 12px;
  margin-bottom: 8px;
  font-size: 14px;
}
.detail-item span {
  color: var(--text-3, rgb(136, 136, 136));
}

.file-doc-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f9fafb;
  padding: 10px 12px;
  margin-bottom: 8px;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
.file-link {
  color: #165dff;
  cursor: pointer;
}

.risk-item {
  background: #fff7ed;
  padding: 12px;
  border-left: 3px solid #ea580c;
}
.risk-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.risk-desc {
  font-size: 13px;
  color: var(--text-3, rgb(136, 136, 136));
}
</style>
