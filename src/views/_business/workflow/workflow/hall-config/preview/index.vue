<!--
  使用帮助预览页（纯展示，无配置项）

  访问路径: /workflow/workflow/hall-config/preview?definitionId=xxx&name=xxx[&procKey=xxx]
  打开方式: /workflow/workflow/hall-config 配置页右上角「预览」按钮 → 新窗口打开
            /workflow/workflow/start 开启「启用帮助」后的「在线办理」也会带 procKey 跳进来

  数据来源: loadConfig(definitionId) 读取后端 fe_wf_hall_config（由配置页保存写入），
  后端没有该流程的配置行时用默认数据，并从流程图实时解析办理步骤。
  底部操作栏: 配置页「⑫ 底部操作按钮文案」开关关闭时不渲染；评分框下方的快捷办理入口始终保留，
  否则启用帮助后进了详情页会没有任何发起流程的按钮。

  效果对齐: 1:1 复刻「政务大厅办件详情页」——
  样式全部照搬 src/views/wecom/components/wecom-hall.vue 的 .page-detail 段落
  （办理流程为横向步骤条、字段为 3 列灰底卡片、卡片带阴影、主题色左竖条标题）。
-->

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NSpin, useMessage } from 'naive-ui';
import { fetchModelDetail, fetchModelSteps, fetchModelXml } from '@/service/api/workflow/model';
import { fetchStartProcess } from '@/service/api/workflow';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
// 全站统一文件预览入口（图片/PDF 浏览器直接渲染 → open-file-viewer → Flyfish → kkFileView → 下载降级）
import { openFilePreview } from '@/components/file-viewer';
// 人员选择器（仅分享用，多选）
import type { UserItem } from '@/views/design/components/selectors';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
// 图标 + 共享配置模型
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import { type ConfigState, loadConfig, safeDecodeUrlQuery } from '../config';

// ==================== 路由与状态 ====================
const route = useRoute();
const router = useRouter();
const message = useMessage();

const definitionId = computed(() => String(route.query.definitionId ?? ''));
const definitionName = computed(() => safeDecodeUrlQuery(route.query.name));

const config = ref<ConfigState | null>(null);
const loading = ref(true);
/** 当前高亮的 Tab（点击定位后切换） */
const activeTab = ref('');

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

/**
 * 点击 Tab 定位到对应的区块标题。
 * 区块带 scroll-margin-top，滚动后不会被吸顶的 Tab 栏遮挡。
 */
function scrollToBlock(key: string) {
  activeTab.value = key;
  const el = document.getElementById(`block-${key}`);
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

// 分享：复用项目设计器的人员选择器（多选）
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openShare() {
  userSelectorRef.value?.show([]);
}

/** 选人确认（后端消息/IM 接口就绪后替换为真实调用） */
function onUserConfirm(users: UserItem[]) {
  message.success(`已分享给 ${users.map(u => u.name).join('、')}（内部消息通知）`);
}

/**
 * 咨询：直接与配置页绑定的咨询人聊天，不弹人员选择器。
 * 走 IM 深链 /wecom?sessionId={用户id}&type=friend —— 路由守卫归一化后，
 * wecom 页面按 id 匹配已有会话，无会话则 clickChat 自动创建并选中单聊。
 */
function openConsult() {
  const user = config.value?.consultUser;
  if (!user?.id) {
    message.warning('尚未配置咨询人员，请在「使用帮助配置」页绑定');
    return;
  }
  router.push({ path: '/wecom', query: { sessionId: user.id, type: 'friend' } });
}

/** 提交中：评分框下方与底部两个「立即在线办理」入口共用一个在途标记，避免连点建出两条工单 */
const applying = ref(false);

/** 发起页跳转时会带上 procKey；直接打开旧链接时按 definitionId 回查一次 */
const queryProcKey = computed(() => String(route.query.procKey ?? '').trim());
const fallbackProcKey = ref('');

/**
 * 取流程定义 key。
 * 后端 Flowable 启动、首个步骤初始化、启动快照都强依赖 procKey，缺了会直接失败；
 * 而历史帮助页链接只有 definitionId/name，所以这里必须补一次模型详情回查。
 */
async function ensureProcKey(): Promise<string> {
  if (queryProcKey.value) return queryProcKey.value;
  if (fallbackProcKey.value) return fallbackProcKey.value;
  if (!definitionId.value) return '';
  try {
    const res = await fetchModelDetail(definitionId.value);
    fallbackProcKey.value = String(res.data?.key ?? '').trim();
  } catch {
    // 回查失败不缓存，下次点击可重试
  }
  return fallbackProcKey.value;
}

/**
 * 立即在线办理：真正新建流程实例。
 *
 * 配置页开启「启用帮助」后，发起页的「在线办理」只负责把人送到本页，
 * 这里就是唯一真正的发起入口，不能只弹一句提示。参数与发起页 handleDirectStart 保持一致：
 * procId 用 URL 上的 definitionId（与流程定义列表 row.id 同一套），procKey 用流程定义 key，
 * 标题用流程名，成功后同样新开页进入办理详情，保留当前帮助页上下文。
 */
async function applyNow() {
  if (applying.value || !definitionId.value) return;
  applying.value = true;
  try {
    const procKey = await ensureProcKey();
    if (!procKey) {
      message.error('未获取到流程定义标识，请从「发起流程」列表重新进入');
      return;
    }
    const res = await fetchStartProcess({
      procId: definitionId.value,
      procKey,
      title: definitionName.value || config.value?.title || '',
      urgency: 'general'
    });
    if (!res.data?.instId) {
      message.error('流程发起失败，请重试');
      return;
    }
    const instanceId = res.data.instId;
    const procId = res.data.procId || definitionId.value;
    message.success('流程已发起');
    window.open(
      `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(procId)}` +
        `?instanceId=${encodeURIComponent(instanceId)}` +
        `&procId=${encodeURIComponent(procId)}` +
        `&stepId=&taskId=&view=true`,
      '_blank'
    );
  } catch {
    message.error('流程发起失败，请重试');
  } finally {
    applying.value = false;
  }
}

/**
 * 打开附件或外部链接（申请材料附件、设定依据的 URL / 附件共用）。
 *
 * 附件行里存的是统一上传接口返回的相对路径（如 workflow/2026-11/xx.pdf），
 * 必须交给全站入口 openFilePreview，不能自己拼 URL 后 window.open：
 * ① 路径归一化（补前导斜杠、剥掉误加的 /dev-api 等代理前缀）收在 resolvePreviewFileUrl 里，
 *    少做一次归一就会被当成 SPA 路由而 404；
 * ② 开发环境靠 vite 的静态模块代理放行「末段带扩展名」的请求，生产同源直接命中后端映射，
 *    两种环境都由入口内部处理，页面不感知；
 * ③ 图片/pdf/office 走在线预览，超过 VITE_FILE_PREVIEW_MAX_MB 自动降级为下载，
 *    预览宿主已按路由白名单（/workflow 前缀）自动挂载，本页无需放 FilePreviewHost。
 * 带协议头的（设定依据 URL 类型指向法规网站等）仍是新标签打开，不套预览弹层。
 *
 * fileName 传的是配置页记录的原始文件名：路径末段是后端落盘名（一串 UUID），
 * 预览窗口标题与引擎的类型判定都取这个更贴近用户看到的文件；缺省时入口会自己从路径取。
 * 20261110-chenweihua
 */
function openAttachment(url?: string, fileName?: string) {
  if (!url) return;
  if (/^https?:\/\//i.test(url)) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  openFilePreview({ fileHref: url, fileName });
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
 * 后端没有配置行时，与真实详情页一致从流程图解析办理流程步骤；
 * 有配置行则以配置页保存的步骤为准（预览的是用户已配置的内容）。
 *
 * 判据改用 loadConfig 返回的 saved：存储已从 localStorage 迁到后端，
 * 「用户配过没有」的唯一可信来源是 fe_wf_hall_config 里有没有这一行。
 */
async function loadBpmnStepsIfUnsaved(hasSavedConfig: boolean) {
  if (hasSavedConfig || !definitionId.value || !config.value) return;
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
  const loaded = await loadConfig(definitionId.value, definitionName.value);
  config.value = loaded.config;
  activeTab.value = config.value.tabs.find(t => t.enabled)?.key ?? '';
  loading.value = false;
  await loadBpmnStepsIfUnsaved(loaded.saved);
});
</script>

<!-- ============================ 模板 ============================ -->
<template>
  <!-- .hall-shell：沿用大厅详情页的类名与设计令牌，保证样式 1:1 -->
  <div class="hall-shell">
    <div v-if="loading" class="page-loading">
      <NSpin />
    </div>

    <div v-else-if="config" class="hall-content">
      <div class="container">
        <div class="page-detail">
          <!-- 详情头部 -->
          <div class="detail-header">
            <div class="detail-header-main">
              <!-- 标题与标签同一行 -->
              <div class="detail-title-row">
                <h2 class="detail-title">{{ config.title }}</h2>
                <div class="detail-tags">
                  <span v-for="(t, i) in config.tags" :key="i" class="detail-tag">{{ t }}</span>
                </div>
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
              <!-- 评分框正下方：分享/咨询一行各半，立即在线办理独占一行 -->
              <div class="quick-actions">
                <div class="quick-actions-row">
                  <button class="btn-icon quick-half" @click="openShare">
                    <WecomIcon name="send" :size="16" color="currentColor" />
                    {{ config.footerButtons.share.label }}
                  </button>
                  <button class="btn-icon quick-half" @click="openConsult">
                    <WecomIcon name="message" :size="16" color="currentColor" />
                    {{ config.footerButtons.consult.label }}
                  </button>
                </div>
                <button class="btn-primary-lg quick-apply" :disabled="applying" @click="applyNow">
                  {{ config.footerButtons.apply.label }}
                </button>
              </div>
            </div>
          </div>

          <!-- Tab 导航（只渲染开启的；点击定位到下方对应区块） -->
          <div class="detail-tabs">
            <div
              v-for="tab in enabledTabs"
              :key="tab.key"
              class="tab-item"
              :class="{ active: tab.key === activeTab }"
              @click="scrollToBlock(tab.key)"
            >
              {{ tab.label }}
            </div>
          </div>

          <!-- 详情内容：所有开启的区块自上而下依次展示 -->
          <div class="detail-content">
            <!-- 基本信息（富文本） -->
            <div v-show="isTabEnabled('basic')" id="block-basic" class="content-block">
              <h3 class="block-title">{{ tabTitle('basic') }}</h3>
              <div class="basic-html" v-html="sanitizeRichTextHtml(config.basicInfo || '（未填写）')"></div>
            </div>

            <!-- 办理流程（横向步骤条） -->
            <div v-show="isTabEnabled('process')" id="block-process" class="content-block">
              <h3 class="block-title">{{ tabTitle('process') }}</h3>
              <div class="flow-steps">
                <div v-for="(step, i) in config.processSteps" :key="step.id" class="step-item">
                  <div class="step-num">{{ step.index }}</div>
                  <div class="step-content">
                    <h4>{{ step.name || `步骤 ${step.index}` }}</h4>
                    <p v-if="step.desc">{{ step.desc }}</p>
                  </div>
                  <div v-if="i < config.processSteps.length - 1" class="step-line"></div>
                </div>
              </div>
            </div>

            <!-- 申请材料 -->
            <div v-show="isTabEnabled('materials')" id="block-materials" class="content-block">
              <h3 class="block-title">{{ config.materialsTitle }}</h3>
              <table class="material-table">
                <thead>
                  <tr>
                    <th width="60">{{ config.materialHeaders.index }}</th>
                    <th>{{ config.materialHeaders.name }}</th>
                    <th width="100">{{ config.materialHeaders.type }}</th>
                    <th width="80">{{ config.materialHeaders.copies }}</th>
                    <th width="100">{{ config.materialHeaders.necessity }}</th>
                    <th width="120">{{ config.materialHeaders.action }}</th>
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
                        @click="openAttachment(m.attachment, m.attachmentName)"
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
                    <td>
                      <!-- 无附件时不给可点的「查看」：点了没反应比直接显示占位符更容易被当成页面坏了 -->
                      <a
                        v-if="m.attachment"
                        href="javascript:;"
                        class="table-link"
                        @click="openAttachment(m.attachment, m.attachmentName)"
                      >
                        查看
                      </a>
                      <span v-else>—</span>
                    </td>
                  </tr>
                  <tr v-if="config.materials.length === 0">
                    <td colspan="6" class="empty-row">暂无材料</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- 办理条件（与旧版一致：挂在「基本信息」Tab 上） -->
            <div v-show="isTabEnabled('basic') && config.conditionsEnabled" id="block-conditions" class="content-block">
              <h3 class="block-title">{{ config.conditionsTitle }}</h3>
              <ul class="condition-list">
                <li v-for="c in config.conditions" :key="c.id">{{ c.text || '（未填写）' }}</li>
              </ul>
            </div>

            <!-- 收费标准 -->
            <div v-show="isTabEnabled('fee')" id="block-fee" class="content-block">
              <h3 class="block-title">{{ config.feeTitle }}</h3>
              <ul class="condition-list">
                <li v-for="f in config.fees" :key="f.id">{{ f.text || '（未填写）' }}</li>
              </ul>
            </div>

            <!-- 设定依据（名称 + 附件/URL 二选一） -->
            <div v-show="isTabEnabled('basis')" id="block-basis" class="content-block">
              <h3 class="block-title">{{ config.basisTitle }}</h3>
              <ul class="condition-list">
                <li v-for="b in config.basisRows" :key="b.id">
                  <a
                    v-if="b.linkType === 'url' && b.url"
                    href="javascript:;"
                    class="table-link"
                    @click="openAttachment(b.url)"
                  >
                    {{ b.name || '（未填写）' }}
                  </a>
                  <span v-else>{{ b.name || '（未填写）' }}</span>
                  <a
                    v-if="b.linkType === 'attachment' && b.attachment"
                    href="javascript:;"
                    class="table-link"
                    @click="openAttachment(b.attachment, b.attachmentName)"
                  >
                    （查看附件）
                  </a>
                </li>
              </ul>
            </div>

            <!-- 办理地点 -->
            <div v-show="isTabEnabled('location')" id="block-location" class="content-block">
              <h3 class="block-title">{{ config.locationTitle }}</h3>
              <ul class="condition-list">
                <li v-for="l in config.locations" :key="l.id">{{ l.text || '（未填写）' }}</li>
              </ul>
            </div>

            <!-- 常见问题 -->
            <div v-show="isTabEnabled('faq')" id="block-faq" class="content-block">
              <h3 class="block-title">{{ tabTitle('faq') }}</h3>
              <!-- 问答内容来自配置页「常见问题」章节，逐条渲染 -->
              <div class="faq-list">
                <div v-for="f in config.faqs" :key="f.id" class="faq-item">
                  <div class="faq-q">Q：{{ f.q }}</div>
                  <div class="faq-a">A：{{ f.a }}</div>
                </div>
              </div>
            </div>

            <!-- 底部操作栏：配置页开关关闭时整排不渲染；右上快捷办理入口不受影响 -->
            <div v-if="config.footerButtonsEnabled" class="detail-footer-bar">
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
                <button class="btn-primary-lg" :disabled="applying" @click="applyNow">
                  {{ config.footerButtons.apply.label }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 人员选择器（仅分享，多选） -->
    <UserSelector ref="userSelectorRef" :limit="20" @confirm="onUserConfirm" />
  </div>
</template>

<!-- ============================ 样式 ============================ -->
<!-- 全部取自 wecom-hall.vue 的 .page-detail 段（含设计令牌），不做任何自定义改色 -->
<style scoped>
/* ========== 设计令牌（与 wecom-hall.vue 完全一致） ========== */
.hall-shell {
  --hall-primary: rgb(var(--primary-color, 22 93 255));
  --hall-primary-dark: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 80%, #000000);
  /* 主题色浅色变体：评分框渐变末端（亮色偏白、暗色偏深），全部由系统主题色派生 */
  --hall-primary-light: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 65%, var(--hall-white));
  --hall-primary-soft: rgb(var(--primary-color, 22 93 255) / 10%);
  --hall-danger: #f53f3f;
  --hall-warning: #ff7d00;
  --hall-text-1: #1d2129;
  --hall-text-2: #4e5969;
  --hall-text-3: #86909c;
  --hall-border: #e5e6eb;
  --hall-bg: #f7f8fa;
  --hall-white: #ffffff;
  --hall-on-accent: #ffffff;
  --hall-shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.06);
  --hall-radius-md: 8px;
  --hall-radius-lg: 12px;
  --hall-transition:
    transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    background-color 0.3s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    color 0.3s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  /* 撑满内容区，内部 .hall-content 唯一滚动容器；不限宽才能左右铺满屏幕 */
  height: 100%;
  min-height: 0;
  width: 100%;
  max-width: none;
  margin: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: var(--hall-text-1);
  line-height: 1.5;
  font-size: 14px;
}

/* 暗色主题令牌（同 wecom-hall.vue） */
:global(html.dark .hall-shell) {
  --hall-danger: #ff453a;
  --hall-warning: #ffd60a;
  --hall-text-1: #f5f5f7;
  --hall-text-2: #b8b8be;
  --hall-text-3: #8e8e93;
  --hall-border: rgba(255, 255, 255, 0.12);
  --hall-bg: #1c1c1e;
  --hall-white: #2c2c2e;
  --hall-shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.4);
}

.hall-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--hall-bg);
}
.hall-content::-webkit-scrollbar {
  width: 6px;
}
.hall-content::-webkit-scrollbar-thumb {
  background: #d8dce6;
  border-radius: 3px;
}
.hall-content::-webkit-scrollbar-track {
  background: transparent;
}

/* 预览页铺满屏幕宽度：不留左右内边距、不限宽、不居中 */
.container {
  width: 100%;
  max-width: none;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* 元素重置：与 wecom-hall.vue 同款，注意所有实体样式都要带 .hall-shell 前缀，
   否则会被 (0,1,1) 的重置规则压掉（按钮变透明的根因） */
.hall-shell ul {
  list-style: none;
}
.hall-shell button {
  cursor: pointer;
  border: none;
  background: none;
  font-family: inherit;
}
.hall-shell a {
  text-decoration: none;
  color: inherit;
}

.page-loading {
  display: flex;
  justify-content: center;
  padding: 80px 0;
}

/* ========== 事项详情页（与 wecom-hall.vue 的 .page-detail 段 1:1） ========== */
.hall-shell .page-detail {
  padding: 20px 0 40px;
}

.hall-shell .detail-header {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 16px;
  display: flex;
  justify-content: space-between;
  gap: 20px;
  box-shadow: var(--hall-shadow-sm);
  margin-bottom: 16px;
}
.hall-shell .detail-header-main {
  flex: 1;
}
/* 标题与标签同一行：标签跟在标题右侧，空间不足才换行 */
.hall-shell .detail-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.hall-shell .detail-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--hall-text-1);
  margin: 0;
}
.hall-shell .detail-tags {
  display: flex;
  gap: 8px;
  margin: 0;
}
.hall-shell .detail-tag {
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 13px;
  background: var(--hall-primary-soft);
  color: var(--hall-primary);
}
.hall-shell .detail-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.hall-shell .meta-item {
  background: #f8f9fa;
  padding: 12px 16px;
  border-radius: var(--hall-radius-md);
}
.hall-shell .meta-label {
  display: block;
  font-size: 12px;
  color: var(--hall-text-3);
  margin-bottom: 4px;
}
.hall-shell .meta-value {
  display: block;
  font-size: 14px;
  color: var(--hall-text-1);
  font-weight: 500;
}
.hall-shell .required-star {
  color: var(--hall-danger);
  margin-right: 2px;
}
.hall-shell .detail-header-side {
  width: 200px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hall-shell .score-box {
  background: linear-gradient(135deg, var(--hall-primary) 0%, var(--hall-primary-light) 100%);
  color: var(--hall-on-accent);
  border-radius: var(--hall-radius-lg);
  padding: 12px 16px;
  text-align: center;
}
.hall-shell .score-num {
  font-size: 24px;
  line-height: 1.2;
  font-weight: 700;
  margin-bottom: 2px;
}
.hall-shell .score-star {
  font-size: 12px;
  margin-bottom: 2px;
}
.hall-shell .score-label {
  font-size: 12px;
  opacity: 0.9;
}

/* Tab 栏：吸顶固定，滚动时始终贴在内容区顶部 */
.hall-shell .detail-tabs {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 0 20px;
  display: flex;
  gap: 24px;
  box-shadow: var(--hall-shadow-sm);
  margin-bottom: 20px;
}
.hall-shell .tab-item {
  padding: 16px 0;
  font-size: 14px;
  color: var(--hall-text-2);
  cursor: pointer;
  position: relative;
  transition: var(--hall-transition);
}
.hall-shell .tab-item.active {
  color: var(--hall-primary);
  font-weight: 500;
}
.hall-shell .tab-item.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 2px;
  background: var(--hall-primary);
}

.hall-shell .detail-content {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 24px;
  box-shadow: var(--hall-shadow-sm);
}
/* 点击 Tab 定位时预留吸顶 Tab 栏的高度（约 72px），标题不会被挡住。
   区块之间用细分隔线 + 对称留白区分，比整块卡片更轻，也与原详情页风格一致 */
.hall-shell .content-block {
  padding-bottom: 24px;
  scroll-margin-top: 72px;
}
.hall-shell .content-block:last-child {
  padding-bottom: 0;
}
.hall-shell .content-block + .content-block {
  padding-top: 24px;
  border-top: 1px solid var(--hall-border);
}
.hall-shell .block-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--hall-text-1);
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid var(--hall-primary);
}

/* 基本信息富文本。
   文字大小 / 颜色由编辑器输出为 <span style="font-size: …; color: …">，渲染前经
   sanitizeRichTextHtml 白名单清洗（DOMPurify 保留 style 属性）。这里父级的字号与颜色
   只作为「未单独设置」时的回落，切勿加 !important 覆盖内联排版。 */
.hall-shell .basic-html {
  font-size: 14px;
  color: var(--hall-text-2);
  line-height: 1.8;
}
.hall-shell .basic-html :deep(p) {
  margin: 0 0 8px 0;
}
.hall-shell .basic-html :deep(img) {
  max-width: 100%;
}
.hall-shell .basic-html :deep(table) {
  width: 100%;
  border-collapse: collapse;
}
.hall-shell .basic-html :deep(th),
.hall-shell .basic-html :deep(td) {
  border: 1px solid var(--hall-border);
  padding: 8px 12px;
}

/* 办理流程：横向步骤条 */
.hall-shell .flow-steps {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 0;
}
.hall-shell .step-item {
  flex: 1;
  text-align: center;
  position: relative;
}
.hall-shell .step-num {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 600;
  margin: 0 auto 12px;
  position: relative;
  z-index: 1;
}
.hall-shell .step-content h4 {
  font-size: 15px;
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--hall-text-1);
}
.hall-shell .step-content p {
  font-size: 13px;
  color: var(--hall-text-3);
  line-height: 1.6;
}
.hall-shell .step-line {
  position: absolute;
  top: 20px;
  left: 50%;
  width: 100%;
  height: 2px;
  background: var(--hall-border);
  z-index: 0;
}
.hall-shell .step-item:last-child .step-line {
  display: none;
}

/* 申请材料表 */
.hall-shell .material-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.hall-shell .material-table th,
.hall-shell .material-table td {
  border: 1px solid var(--hall-border);
  padding: 12px 16px;
  text-align: left;
}
.hall-shell .material-table th {
  background: #f8f9fa;
  color: var(--hall-text-2);
  font-weight: 500;
  white-space: nowrap;
}
.hall-shell .tag-required {
  color: var(--hall-danger);
  background: #fff5f5;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
}
.hall-shell .tag-optional {
  color: var(--hall-warning);
  background: #fff7e8;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
  white-space: nowrap;
  display: inline-block;
}
.hall-shell .tag-condition {
  color: var(--hall-primary);
  background: var(--hall-primary-soft);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
}
/* 必要性标签一律单行显示，不因列宽变窄折行 */
.hall-shell .tag-required,
.hall-shell .tag-optional,
.hall-shell .tag-condition {
  white-space: nowrap;
  display: inline-block;
}
.hall-shell .table-link {
  color: var(--hall-primary);
  text-decoration: none;
}
.hall-shell .table-link:hover {
  text-decoration: underline;
}
.hall-shell .empty-row {
  text-align: center;
  color: var(--hall-text-3);
  padding: 24px !important;
}

/* 办理条件 / 收费标准 / 设定依据 / 办理地点 */
.hall-shell .condition-list {
  padding-left: 20px;
  line-height: 1.8;
  font-size: 14px;
  color: var(--hall-text-2);
}
.hall-shell .condition-list li {
  list-style: disc;
  margin-bottom: 8px;
}

/* 常见问题 */
.hall-shell .faq-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.hall-shell .faq-item {
  padding: 12px 16px;
  background: #f8f9fa;
  border-radius: var(--hall-radius-md);
  border-left: 3px solid var(--hall-primary);
}
.hall-shell .faq-q {
  font-size: 14px;
  font-weight: 500;
  color: var(--hall-text-1);
  margin-bottom: 4px;
}
.hall-shell .faq-a {
  font-size: 13px;
  color: var(--hall-text-3);
  line-height: 1.6;
}

/* 底部操作栏 */
.hall-shell .detail-footer-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 20px;
  border-top: 1px solid var(--hall-border);
}
.hall-shell .footer-bar-left {
  display: flex;
  gap: 16px;
}
.hall-shell .btn-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  border: 1px solid var(--hall-border);
  border-radius: var(--hall-radius-md);
  font-size: 14px;
  color: var(--hall-text-2);
  cursor: pointer;
  transition: var(--hall-transition);
}
.hall-shell .btn-icon:hover {
  border-color: var(--hall-primary);
  color: var(--hall-primary);
}
.hall-shell .footer-bar-right {
  display: flex;
  gap: 12px;
}
.hall-shell .btn-outline-lg {
  border: 1px solid var(--hall-primary);
  color: var(--hall-primary);
  padding: 12px 24px;
  border-radius: var(--hall-radius-md);
  font-size: 15px;
  font-weight: 500;
  transition: var(--hall-transition);
  background: var(--hall-white);
}
.hall-shell .btn-outline-lg:hover {
  background: var(--hall-primary-soft);
}
.hall-shell .btn-primary-lg {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  padding: 12px 24px;
  border-radius: var(--hall-radius-md);
  font-size: 15px;
  font-weight: 500;
  transition: var(--hall-transition);
}
.hall-shell .btn-primary-lg:hover {
  background: var(--hall-primary-dark);
}
/* 发起在途时两个入口一起禁用，避免连点建出两条工单 */
.hall-shell .btn-primary-lg:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 评分框下方快捷按钮：分享/咨询并排一行，立即在线办理独占一行 */
.hall-shell .quick-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hall-shell .quick-actions-row {
  display: flex;
  gap: 8px;
}
/* 分享 / 咨询各占一半宽度，文字与图标居中，内边距收窄以适配 200px 右栏 */
.hall-shell .quick-half {
  flex: 1;
  justify-content: center;
  padding: 8px 6px;
  font-size: 13px;
}
/* 立即在线办理整行，字号略小于底部主按钮 */
.hall-shell .quick-apply {
  width: 100%;
  padding: 10px 12px;
  font-size: 14px;
}
</style>
