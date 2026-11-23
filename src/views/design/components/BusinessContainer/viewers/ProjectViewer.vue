<script setup>
import { ref } from 'vue';

const activeTab = ref('task');

const tabs = [
  { id: 'task', name: '项目任务' },
  { id: 'member', name: '项目成员' },
  { id: 'contract', name: '项目合同' },
  { id: 'customer', name: '项目客户' },
  { id: 'finance', name: '项目财务' },
  { id: 'gantt', name: '项目甘特图' },
  { id: 'progress', name: '进度跟踪' },
  { id: 'communication', name: '项目沟通' },
  { id: 'flow', name: '审批流程' },
  { id: 'file', name: '项目文档' },
  { id: 'risk', name: '风险记录' }
];

const members = [
  { id: 1, avatar: '赵', name: '赵四', role: '产品负责人' },
  { id: 2, avatar: '李', name: '李三', role: '前端开发' },
  { id: 3, avatar: '王', name: '王五', role: '后端开发' },
  { id: 4, avatar: '陈', name: '陈六', role: '测试' }
];
</script>

<template>
  <div class="project-viewer">
    <div class="project-card">
      <!-- 顶部 -->
      <div class="proj-header">
        <div class="proj-header-left">
          <div class="status-badge">进行中</div>
          <h1 class="proj-title">企业管理系统 V3.0 升级项目</h1>
          <p class="proj-meta">项目编号：PRO-202604001 | 所属部门：技术部</p>
        </div>
        <div class="proj-header-right">
          <button class="btn-primary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            编辑项目
          </button>
          <button class="btn-default">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            分享
          </button>
          <button class="btn-default">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            导出
          </button>
        </div>
      </div>

      <!-- 数据概览 -->
      <div class="stats-grid">
        <div class="stat-item blue">
          <p class="stat-label">项目进度</p>
          <p class="stat-value">68%</p>
          <div class="progress-bar"><div class="progress-fill" style="width: 68%"></div></div>
        </div>
        <div class="stat-item green">
          <p class="stat-label">完成任务</p>
          <p class="stat-value">12/24</p>
          <p class="stat-desc">已完成12项</p>
        </div>
        <div class="stat-item purple">
          <p class="stat-label">参与成员</p>
          <p class="stat-value">8人</p>
          <p class="stat-desc">研发设计组</p>
        </div>
        <div class="stat-item orange">
          <p class="stat-label">项目周期</p>
          <p class="stat-value">45天</p>
          <p class="stat-desc">04.01-05.15</p>
        </div>
        <div class="stat-item red">
          <p class="stat-label">项目预算</p>
          <p class="stat-value">¥28.5万</p>
          <p class="stat-desc">已审批18.2万</p>
        </div>
        <div class="stat-item teal">
          <p class="stat-label">客户满意度</p>
          <p class="stat-value">92分</p>
          <p class="stat-desc">3次反馈</p>
        </div>
      </div>

      <!-- 项目基础信息 -->
      <div class="info-section">
        <h3 class="section-title">项目基础信息</h3>
        <div class="info-grid">
          <div class="info-item">
            <p class="info-label">项目名称</p>
            <p class="info-value">企业管理系统 V3.0 升级</p>
          </div>
          <div class="info-item">
            <p class="info-label">项目负责人</p>
            <p class="info-value">赵四（产品经理）</p>
          </div>
          <div class="info-item">
            <p class="info-label">项目状态</p>
            <p class="info-value">进行中</p>
          </div>
          <div class="info-item">
            <p class="info-label">开始时间</p>
            <p class="info-value">2026-04-01</p>
          </div>
          <div class="info-item">
            <p class="info-label">计划结束</p>
            <p class="info-value">2026-05-15</p>
          </div>
          <div class="info-item">
            <p class="info-label">客户名称</p>
            <p class="info-value">北京XX技术有限公司</p>
          </div>
          <div class="info-item">
            <p class="info-label">前序项目</p>
            <p class="info-value">V2.5 版本替换（PRO-202512008）</p>
          </div>
          <div class="info-item">
            <p class="info-label">后续项目</p>
            <p class="info-value">V3.1 功能优化（规划中）</p>
          </div>
          <div class="info-item">
            <p class="info-label">子项目</p>
            <p class="info-value">UI升级子项目、接口重构子项目</p>
          </div>
        </div>

        <div class="info-desc">
          <p class="info-label">项目介绍</p>
          <p class="desc-text">
            本项目为企业管理系统 V3.0
            整体升级，包含UI风格统一、权限体系重构、通讯录优化、个性化主页升级、流程管理联调、数据可视化等核心模块，提升系统稳定性与用户体验，满足客户多角色、多部门协同管理需求。
          </p>
        </div>

        <div class="info-files">
          <p class="info-label">项目附件</p>
          <div class="file-list">
            <div class="file-item">
              <span class="file-icon pdf">PDF</span>
              需求说明书.pdf
            </div>
            <div class="file-item">
              <span class="file-icon zip">ZIP</span>
              设计稿.zip
            </div>
            <div class="file-item">
              <span class="file-icon md">MD</span>
              接口文档.md
            </div>
          </div>
        </div>
      </div>

      <!-- Tab 栏 -->
      <div class="tabs-bar">
        <div
          v-for="t in tabs"
          :key="t.id"
          class="tab-item"
          :class="[{ active: activeTab === t.id }]"
          role="button"
          tabindex="0"
          @click="activeTab = t.id"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          {{ t.name }}
        </div>
      </div>

      <!-- 内容区域 -->
      <div class="tab-content">
        <!-- 项目任务 -->
        <div v-if="activeTab === 'task'">
          <div v-for="i in 3" :key="i" class="task-item">
            <div class="task-header">
              <span class="task-name">需求分析与原型设计 {{ i }}</span>
              <span class="task-status">进行中</span>
            </div>
            <div class="task-meta">负责人：李三 | 截止：2026-04-10</div>
          </div>
        </div>

        <!-- 项目成员 -->
        <div v-if="activeTab === 'member'">
          <div class="member-grid">
            <div v-for="m in members" :key="m.id" class="member-item">
              <div class="member-avatar">{{ m.avatar }}</div>
              <div class="member-info">
                <p class="member-name">{{ m.name }}</p>
                <p class="member-role">{{ m.role }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- 项目合同 -->
        <div v-if="activeTab === 'contract'">
          <div class="detail-item">
            <span>合同编号：</span>
            HT-202604001
          </div>
          <div class="detail-item">
            <span>合同金额：</span>
            285,000 元
          </div>
          <div class="detail-item">
            <span>签订日期：</span>
            2026-03-20
          </div>
          <div class="detail-item">
            <span>合同状态：</span>
            已生效
          </div>
        </div>

        <!-- 项目客户 -->
        <div v-if="activeTab === 'customer'">
          <div class="detail-item">
            <span>客户名称：</span>
            北京XX技术有限公司
          </div>
          <div class="detail-item">
            <span>对接人：</span>
            张经理
          </div>
          <div class="detail-item">
            <span>联系电话：</span>
            13500135000
          </div>
          <div class="detail-item">
            <span>地址：</span>
            北京市朝阳区XX大厦
          </div>
        </div>

        <!-- 项目财务 -->
        <div v-if="activeTab === 'finance'">
          <div class="finance-grid">
            <div class="finance-item">预算：¥28.5万</div>
            <div class="finance-item">已审批：¥18.2万</div>
            <div class="finance-item">已收款：¥8.5万</div>
            <div class="finance-item">待回款：¥20万</div>
          </div>
        </div>

        <!-- 项目甘特图 -->
        <div v-if="activeTab === 'gantt'" class="gantt-placeholder">甘特图展示区域（时间轴）</div>

        <!-- 进度跟踪 -->
        <div v-if="activeTab === 'progress'">
          <div class="progress-track">
            <div class="track-item">
              <div class="track-label">
                <span>整体进度</span>
                <span>68%</span>
              </div>
              <div class="track-bar"><div class="track-fill" style="width: 68%"></div></div>
            </div>
          </div>
        </div>

        <!-- 项目沟通 -->
        <div v-if="activeTab === 'communication'">
          <div v-for="c in 2" :key="c" class="comm-item">
            <p class="comm-meta">赵四 2026-04-01</p>
            <p class="comm-text">项目启动，需求确认完成，进入设计阶段。</p>
          </div>
        </div>

        <!-- 审批流程 -->
        <div v-if="activeTab === 'flow'">
          <div class="flow-item">
            立项申请：
            <span class="pass">已通过</span>
          </div>
          <div class="flow-item">
            预算审批：
            <span class="pass">已通过</span>
          </div>
          <div class="flow-item">
            合同审批：
            <span class="running">进行中</span>
          </div>
        </div>

        <!-- 项目文档 -->
        <div v-if="activeTab === 'file'">
          <div class="file-doc-item">
            <span>需求说明书.pdf</span>
            <span class="file-link">下载</span>
          </div>
          <div class="file-doc-item">
            <span>设计稿.zip</span>
            <span class="file-link">下载</span>
          </div>
        </div>

        <!-- 风险记录 -->
        <div v-if="activeTab === 'risk'">
          <div class="risk-item">
            <p class="risk-title">工期内风险</p>
            <p class="risk-desc">可能延长 2-3 天，已增加开发人员</p>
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
.project-viewer {
  width: 100%;
  min-height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
  padding: 16px;
}
.project-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.proj-header {
  padding: 24px 32px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;
}
.status-badge {
  display: inline-block;
  background: #eff6ff;
  color: #2563eb;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  margin-bottom: 6px;
}
.proj-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.proj-meta {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.proj-header-right {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.btn-primary {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #165dff;
  color: white;
  border: none;
  padding: 8px 14px;
  font-size: 13px;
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
.progress-bar {
  width: 100%;
  height: 6px;
  background: var(--fill-3, rgb(240, 241, 245));
  margin-top: 6px;
}
.progress-fill {
  height: 100%;
  background: #165dff;
}
.stat-item.blue {
  background: #eff6ff;
}
.stat-item.green {
  background: #f0fdf4;
}
.stat-item.purple {
  background: #f5f3ff;
}
.stat-item.orange {
  background: #fff7ed;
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
.file-item:hover {
  background: #f4f4f5;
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
.file-icon.zip {
  background: #f3e8ff;
  color: #7c3aed;
}
.file-icon.md {
  background: #dbeafe;
  color: #2563eb;
}

.tabs-bar {
  display: flex;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  overflow-x: auto;
  padding: 0 32px;
}
.tab-item {
  padding: 14px 16px;
  font-size: 14px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
  border-bottom: 2px solid transparent;
  white-space: nowrap;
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
.task-item {
  background: #f9fafb;
  padding: 12px 16px;
  margin-bottom: 8px;
}
.task-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.task-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}
.task-status {
  font-size: 12px;
  background: #dbeafe;
  color: #2563eb;
  padding: 2px 8px;
}
.task-meta {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}

.member-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.member-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #f9fafb;
  padding: 10px;
}
.member-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #dbeafe;
  color: #2563eb;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
}
.member-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}
.member-role {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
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

.finance-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.finance-item {
  background: #f9fafb;
  padding: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.gantt-placeholder {
  text-align: center;
  padding: 40px;
  background: #f9fafb;
  color: var(--text-3, rgb(136, 136, 136));
}

.progress-track {
}
.track-item {
}
.track-label {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.track-bar {
  width: 100%;
  height: 8px;
  background: var(--fill-3, rgb(240, 241, 245));
}
.track-fill {
  height: 100%;
  background: #165dff;
}

.comm-item {
  background: #f9fafb;
  padding: 10px 12px;
  margin-bottom: 8px;
}
.comm-meta {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.comm-text {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}

.flow-item {
  background: #f9fafb;
  padding: 10px 12px;
  margin-bottom: 8px;
  font-size: 14px;
}
.pass {
  color: #16a34a;
  font-weight: 500;
}
.running {
  color: #2563eb;
  font-weight: 500;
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
  font-size: 13px;
}

.risk-item {
  background: #fef2f2;
  padding: 12px;
  border-left: 3px solid #ef4444;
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
