<!--
  使用帮助预览页（纯展示，无配置项）

  访问路径: /workflow/workflow/hall-config/preview?definitionId=xxx&name=xxx
  打开方式: /workflow/workflow/hall-config 配置页右上角「预览」按钮 → 新窗口打开

  数据来源: loadConfig(definitionId) 读取本地缓存（由配置页保存写入）

  效果对齐: 与旧版配置页右栏「实时预览（政务大厅办件详情页）」完全一致 ——
  顶部标题栏、所有开启的 Tab 区块自上而下依次展示、尺寸/间距/配色全部照搬旧版 CSS。
-->

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NSpin, NTag, useMessage } from 'naive-ui';
import { fetchModelSteps, fetchModelXml } from '@/service/api/workflow/model';
// 人员选择器（分享 / 咨询）
import type { UserItem } from '@/views/design/components/selectors';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
// 图标 + 共享配置模型
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import { type ConfigState, configStorageKey, loadConfig, safeDecodeUrlQuery } from '../config';

// ==================== 路由与状态 ====================
const route = useRoute();
const message = useMessage();

const definitionId = computed(() => String(route.query.definitionId ?? ''));
const definitionName = computed(() => safeDecodeUrlQuery(route.query.name));

const config = ref<ConfigState | null>(null);
const loading = ref(true);

/** 开启的 Tab（导航栏按顺序展示） */
const enabledTabs = computed(() => config.value?.tabs.filter(t => t.enabled) ?? []);

/** 按 TabKey 取区块标题 */
function tabTitle(key: string): string {
  return config.value?.tabs.find(t => t.key === key)?.blockTitle ?? '';
}

/** Tab 是否开启（控制区块显示） */
function isTabEnabled(key: string): boolean {
  return config.value?.tabs.find(t => t.key === key)?.enabled ?? false;
}

// ==================== 底部 5 按钮 ====================
/** 收藏：本地缓存切换（后端收藏表就绪后替换为 API） */
function toggleFav() {
  const key = `workflow.hall-config.fav.${definitionId.value}`;
  if (localStorage.getItem(key)) {
    localStorage.removeItem(key);
    message.success('已取消收藏');
  } else {
    localStorage.setItem(key, JSON.stringify({ title: config.value?.title, time: Date.now() }));
    message.success('已收藏');
  }
}

// 分享 / 咨询：复用项目设计器的人员选择器（多选/单选由 selectorLimit 控制）
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 当前选人用途：分享允许多选，咨询单选负责人 */
const selectorMode = ref<'share' | 'consult'>('share');
const selectorLimit = computed(() => (selectorMode.value === 'consult' ? 1 : 20));

function openShare() {
  selectorMode.value = 'share';
  userSelectorRef.value?.show([]);
}

function openConsult() {
  selectorMode.value = 'consult';
  userSelectorRef.value?.show([]);
}

/** 选人确认：按用途分流（后端消息/IM 接口就绪后替换为真实调用） */
function onUserConfirm(users: UserItem[]) {
  if (selectorMode.value === 'share') {
    message.success(`已分享给 ${users.map(u => u.name).join('、')}（内部消息通知）`);
    return;
  }
  const user = users[0];
  if (user) message.success(`已发起与 ${user.name} 的咨询对话`);
}

/** 立即在线办理：发起流程实例（后端 startInstance 接口就绪后替换） */
function applyNow() {
  message.success(`正在为您发起「${config.value?.title ?? ''}」流程实例...`);
}

// ==================== 初始化 ====================
/** 从 BPMN XML 中提取 userTask 节点（文档顺序即流程顺序） */
function parseUserTasksFromXml(xml: string): Array<{ id: string; name: string }> {
  try {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    return Array.from(doc.getElementsByTagName('userTask')).map(el => ({
      id: el.getAttribute('id') || '',
      name: el.getAttribute('name') || ''
    }));
  } catch {
    return [];
  }
}

/**
 * 无本地缓存时，与旧版一致从流程图解析办理流程步骤；
 * 有缓存则以配置页保存的步骤为准（预览的是已配置内容）。
 */
async function loadBpmnStepsIfNoCache() {
  if (!definitionId.value || !config.value) return;
  if (localStorage.getItem(configStorageKey(definitionId.value))) return;
  try {
    let tasks: Array<{ id: string; name: string }> = [];
    const cached = await fetchModelSteps(definitionId.value);
    if (cached && cached.length > 0) {
      tasks = cached.map((t: { stepId: string; stepName: string }) => ({ id: t.stepId, name: t.stepName }));
    } else {
      const xml = await fetchModelXml(definitionId.value);
      if (xml) tasks = parseUserTasksFromXml(xml);
    }
    if (tasks.length > 0 && config.value) {
      config.value.processSteps = tasks.map((t, i) => ({
        id: t.id || `bpmn-${i}`,
        index: i + 1,
        name: t.name || `步骤 ${i + 1}`,
        desc: ''
      }));
    }
  } catch {
    // 拉取失败不阻断预览，保留默认步骤
  }
}

onMounted(async () => {
  config.value = loadConfig(definitionId.value, definitionName.value);
  loading.value = false;
  await loadBpmnStepsIfNoCache();
});
</script>

<!-- ============================ 模板 ============================ -->
<template>
  <div class="hall-preview-page">
    <!-- 顶部标题栏：与旧版右栏预览的头部保持一模一样 -->
    <div class="preview-header">实时预览（政务大厅办件详情页）</div>

    <div v-if="loading" class="page-loading">
      <NSpin />
    </div>

    <div v-else-if="config" class="preview-body">
      <div class="preview-detail">
        <!-- 详情头部 -->
        <div class="detail-header">
          <div class="detail-header-main">
            <h2 class="detail-title">{{ config.title }}</h2>
            <div class="detail-tags">
              <NTag v-for="(t, i) in config.tags" :key="i" type="info" round size="small">{{ t }}</NTag>
            </div>
            <div class="detail-meta">
              <div v-for="m in config.meta" :key="m.key" class="meta-item">
                <span class="meta-label">
                  <span v-if="m.required" class="required-star">*</span>
                  {{ m.label }}
                </span>
                <span class="meta-value" :style="{ color: m.color }">{{ m.value }}</span>
              </div>
            </div>
          </div>
          <div class="detail-header-side">
            <div class="score-box">
              <div class="score-num">{{ config.score.toFixed(1) }}</div>
              <div class="score-star">⭐⭐⭐⭐⭐</div>
              <div class="score-label">{{ config.scoreLabel }}</div>
            </div>
          </div>
        </div>

        <!-- Tab 导航（只渲染开启的） -->
        <div class="detail-tabs">
          <div v-for="(tab, i) in enabledTabs" :key="tab.key" class="tab-item" :class="{ active: i === 0 }">
            {{ tab.label }}
          </div>
          <div v-if="config.tabs.filter(t => !t.enabled).length" class="tabs-disabled-hint">
            （已关闭 {{ config.tabs.filter(t => !t.enabled).length }} 个 Tab）
          </div>
        </div>

        <!-- 详情内容：所有开启的区块自上而下依次展示 -->
        <div class="detail-content">
          <!-- 办理流程 -->
          <div v-show="isTabEnabled('process')" class="content-block">
            <h3 class="block-title">{{ tabTitle('process') }}</h3>
            <div class="flow-steps">
              <div v-for="(step, i) in config.processSteps" :key="step.id" class="step-item">
                <div class="step-num">{{ step.index }}</div>
                <div class="step-content">
                  <h4>{{ step.name || `步骤 ${step.index}` }}</h4>
                  <p>{{ step.desc || '（请填写步骤说明）' }}</p>
                </div>
                <div v-if="i < config.processSteps.length - 1" class="step-line"></div>
              </div>
            </div>
          </div>

          <!-- 申请材料 -->
          <div v-show="isTabEnabled('materials') && config.materialsEnabled" class="content-block">
            <h3 class="block-title">{{ config.materialsTitle }}</h3>
            <table class="material-table">
              <thead>
                <tr>
                  <th width="60">#</th>
                  <th>材料名称</th>
                  <th width="100">类型</th>
                  <th width="80">份数</th>
                  <th width="100">必要性</th>
                  <th width="140">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(m, i) in config.materials" :key="m.id">
                  <td>{{ i + 1 }}</td>
                  <td>
                    <a
                      v-if="m.attachment"
                      href="javascript:;"
                      class="table-link"
                      @click="message.success('打开附件: ' + m.attachment)"
                    >
                      {{ m.name || '（未填写）' }}
                    </a>
                    <span v-else>{{ m.name || '（未填写）' }}</span>
                  </td>
                  <td>{{ m.type }}</td>
                  <td>{{ m.copies }}</td>
                  <td>
                    <span v-if="m.necessity === 'required'" class="tag-required">必需</span>
                    <span v-else-if="m.necessity === 'optional'" class="tag-optional">容缺</span>
                    <span v-else class="tag-condition">条件必交</span>
                  </td>
                  <td><a href="javascript:;" class="table-link">在线填写/模板下载</a></td>
                </tr>
                <tr v-if="config.materials.length === 0">
                  <td colspan="6" class="empty-row">暂无材料</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- 办理条件（与旧版一致：挂在「基本信息」Tab 上） -->
          <div v-show="isTabEnabled('basic') && config.conditionsEnabled" class="content-block">
            <h3 class="block-title">{{ config.conditionsTitle }}</h3>
            <ul class="condition-list">
              <li v-for="c in config.conditions" :key="c.id">{{ c.text || '（未填写）' }}</li>
            </ul>
          </div>

          <!-- 收费标准（静态） -->
          <div v-show="isTabEnabled('fee')" class="content-block">
            <h3 class="block-title">{{ tabTitle('fee') }}</h3>
            <p class="static-text">本事项不收取任何费用。</p>
          </div>

          <!-- 设定依据（静态） -->
          <div v-show="isTabEnabled('basis')" class="content-block">
            <h3 class="block-title">{{ tabTitle('basis') }}</h3>
            <ul class="basis-list">
              <li>《中华人民共和国社会保险法》（中华人民共和国主席令第三十五号）</li>
              <li>《社会保险登记管理暂行办法》（劳动和社会保障部令第 1 号）</li>
              <li>《关于印发〈社会保险登记管理暂行办法〉的通知》（劳社部发〔1999〕3 号）</li>
            </ul>
          </div>

          <!-- 办理地点（静态） -->
          <div v-show="isTabEnabled('location')" class="content-block">
            <h3 class="block-title">{{ tabTitle('location') }}</h3>
            <div class="location-info">
              <div>
                <strong>办理地点：</strong>
                政务服务中心 3 楼人力资源和社会保障窗口
              </div>
              <div>
                <strong>工作时间：</strong>
                工作日 09:00 – 17:00（中午 12:00 – 13:30 休息）
              </div>
              <div>
                <strong>联系电话：</strong>
                010-12345678
              </div>
              <div>
                <strong>交通指引：</strong>
                地铁 1 号线 XX 站 B 出口步行 300 米
              </div>
            </div>
          </div>

          <!-- 常见问题（静态） -->
          <div v-show="isTabEnabled('faq')" class="content-block">
            <h3 class="block-title">{{ tabTitle('faq') }}</h3>
            <div class="faq-list">
              <div class="faq-item">
                <div class="faq-q">Q：灵活就业人员如何缴纳基本养老保险？</div>
                <div class="faq-a">A：可通过本大厅在线申请，也可携带身份证到社保经办机构办理。</div>
              </div>
              <div class="faq-item">
                <div class="faq-q">Q：办理后多久可以在社保系统查询到缴费记录？</div>
                <div class="faq-a">A：正常情况下 3 个工作日内可查询。银行代扣的建议 7 个工作日后查询。</div>
              </div>
              <div class="faq-item">
                <div class="faq-q">Q：是否可以为他人代办？</div>
                <div class="faq-a">A：可以。需提供双方身份证原件及授权委托书（扫描件）。</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部操作栏 -->
        <div class="detail-footer-bar">
          <div class="footer-bar-left">
            <button class="btn-icon" @click="toggleFav">
              <WecomIcon name="star" :size="16" color="currentColor" />
              {{ config.footerButtons.fav.label }}
            </button>
            <button class="btn-icon" @click="openShare">
              <WecomIcon name="send" :size="16" color="currentColor" />
              {{ config.footerButtons.share.label }}
            </button>
            <button class="btn-icon" @click="openConsult">
              <WecomIcon name="message" :size="16" color="currentColor" />
              {{ config.footerButtons.consult.label }}
            </button>
          </div>
          <div class="footer-bar-right">
            <button class="btn-outline-lg">{{ config.footerButtons.viewGuide.label }}</button>
            <button class="btn-primary-lg" @click="applyNow">
              {{ config.footerButtons.apply.label }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 人员选择器（分享多选 / 咨询单选） -->
    <UserSelector ref="userSelectorRef" :limit="selectorLimit" @confirm="onUserConfirm" />
  </div>
</template>

<!-- ============================ 样式 ============================ -->
<style scoped>
.hall-preview-page {
  /* 页面运行在框架布局内容区里，用 100% 而非 100vh，避免撑出多余滚动条 */
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #f2f2f7;
}

/* 顶部标题栏：样式与旧版 .preview-header 完全一致 */
.preview-header {
  flex: 0 0 auto;
  background: #fff;
  border-bottom: 1px solid #e5e5ea;
  padding: 10px 20px;
  font-size: 13px;
  font-weight: 600;
  color: #86868b;
}

.page-loading {
  display: flex;
  justify-content: center;
  padding: 80px 0;
}

.preview-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px;
}

/* 与旧版右栏预览 1:1 对齐的详情页容器 */
.preview-detail {
  max-width: 1100px;
  margin: 0 auto;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e5e5ea;
}

/* ========== 详情头部 ========== */
.detail-header {
  padding: 24px;
  display: flex;
  gap: 24px;
  background: linear-gradient(135deg, #fafbff 0%, #ffffff 100%);
}
.detail-header-main {
  flex: 1;
}
.detail-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0 0 12px 0;
  color: #1f1f1f;
}
.detail-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.detail-meta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px 24px;
}
.meta-item {
  display: flex;
  gap: 8px;
  font-size: 13px;
}
.meta-label {
  color: #86868b;
  flex: 0 0 72px;
}
.meta-value {
  color: #1f1f1f;
}
.required-star {
  color: #f53f3f;
  margin-right: 2px;
}
.detail-header-side {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.score-box {
  width: 120px;
  text-align: center;
  padding: 16px;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e5e5ea;
}
.score-num {
  font-size: 28px;
  font-weight: 700;
  color: #fa8c16;
}
.score-star {
  font-size: 14px;
  margin: 4px 0;
}
.score-label {
  font-size: 12px;
  color: #86868b;
}

/* ========== Tab 导航 ========== */
.detail-tabs {
  display: flex;
  gap: 0;
  border-bottom: 1px solid #e5e5ea;
  padding: 0 24px;
  background: #fff;
  align-items: center;
}
.tab-item {
  padding: 14px 18px;
  font-size: 14px;
  color: #86868b;
  cursor: default;
  border-bottom: 2px solid transparent;
  transition: all 0.15s;
}
.tab-item.active {
  color: #165dff;
  border-bottom-color: #165dff;
  font-weight: 600;
}
.tabs-disabled-hint {
  font-size: 11px;
  color: #c7c7cc;
  margin-left: auto;
  white-space: nowrap;
}

/* ========== Tab 内容 ========== */
.detail-content {
  padding: 24px;
}
.content-block {
  margin-bottom: 28px;
}
.content-block:last-child {
  margin-bottom: 0;
}
.block-title {
  font-size: 15px;
  font-weight: 600;
  color: #1f1f1f;
  margin: 0 0 16px 0;
  padding-bottom: 8px;
  border-bottom: 1px solid #f2f2f7;
}

/* ========== 办理流程 ========== */
.flow-steps {
  display: flex;
  flex-direction: column;
}
.step-item {
  display: flex;
  gap: 14px;
  position: relative;
  padding-bottom: 20px;
}
.step-item:last-child {
  padding-bottom: 0;
}
.step-num {
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #165dff;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  position: relative;
  z-index: 1;
}
.step-content h4 {
  margin: 0 0 4px 0;
  font-size: 14px;
  font-weight: 600;
  color: #1f1f1f;
}
.step-content p {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
  line-height: 1.6;
}
.step-line {
  position: absolute;
  left: 17px;
  top: 40px;
  bottom: -2px;
  width: 2px;
  background: #e5e5ea;
  z-index: 0;
}

/* ========== 申请材料表 ========== */
.material-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.material-table th {
  background: #f2f2f7;
  padding: 10px 12px;
  text-align: left;
  font-weight: 600;
  color: #1f1f1f;
  font-size: 12px;
  border-bottom: 1px solid #e5e5ea;
}
.material-table td {
  padding: 12px;
  border-bottom: 1px solid #f2f2f7;
  color: #4b5563;
}
.material-table tr:hover td {
  background: #fafafa;
}
.tag-required {
  display: inline-block;
  padding: 2px 8px;
  background: #fff1f0;
  color: #f53f3f;
  border-radius: 4px;
  font-size: 12px;
}
.tag-optional {
  display: inline-block;
  padding: 2px 8px;
  background: #e6f7ff;
  color: #165dff;
  border-radius: 4px;
  font-size: 12px;
}
.tag-condition {
  display: inline-block;
  padding: 2px 8px;
  background: #fffbe6;
  color: #d46b08;
  border-radius: 4px;
  font-size: 12px;
}
.table-link {
  color: #165dff;
  text-decoration: none;
}
.table-link:hover {
  text-decoration: underline;
}
.empty-row {
  text-align: center;
  color: #86868b;
  padding: 24px !important;
  font-size: 13px;
}

/* ========== 办理条件 / 设定依据 / 办理地点 / 常见问题 ========== */
.condition-list,
.basis-list {
  margin: 0;
  padding-left: 18px;
  line-height: 2;
  font-size: 13px;
  color: #4b5563;
}
.location-info {
  font-size: 13px;
  color: #4b5563;
  line-height: 2;
}
.location-info strong {
  color: #1f1f1f;
}
.faq-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.faq-item {
  padding: 12px 14px;
  background: #fafafa;
  border-radius: 8px;
  border-left: 3px solid #165dff;
}
.faq-q {
  font-size: 13px;
  font-weight: 600;
  color: #1f1f1f;
  margin-bottom: 4px;
}
.faq-a {
  font-size: 13px;
  color: #4b5563;
  line-height: 1.6;
}
.static-text {
  font-size: 13px;
  color: #4b5563;
  line-height: 1.8;
  margin: 0;
}

/* ========== 底部操作栏 ========== */
.detail-footer-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: #fafafa;
  border-top: 1px solid #e5e5ea;
  gap: 16px;
}
.footer-bar-left {
  display: flex;
  gap: 12px;
}
.footer-bar-right {
  display: flex;
  gap: 10px;
}
.btn-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 1px solid #e5e5ea;
  background: #fff;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  color: #1f1f1f;
  transition: all 0.15s;
}
.btn-icon:hover {
  border-color: #165dff;
  color: #165dff;
  background: #eef4ff;
}
.btn-outline-lg {
  padding: 10px 20px;
  border: 1px solid #165dff;
  background: #fff;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  color: #165dff;
}
.btn-outline-lg:hover {
  background: #eef4ff;
}
.btn-primary-lg {
  padding: 10px 24px;
  border: none;
  background: #165dff;
  color: #fff;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(22, 93, 255, 0.2);
}
.btn-primary-lg:hover {
  background: #0e4ad9;
}
</style>
