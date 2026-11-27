<script setup lang="ts">
// 20261127-chenweihua：提问页——标题(相似推荐)/分类标签/富文本正文/附件/悬赏 五节表单 + 编辑回填 + 草稿自动保存。
// 裁决（T6）：编辑模式附件只读（后端 updateContent 不含 attachments）；悬赏已设不可改，不参与草稿。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import dayjs from 'dayjs';
import { AttachOutline } from '@vicons/ionicons5';
import { createUploadRequest } from '@/service/api/unified-upload';
import { useAuthStore } from '@/store/modules/auth';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import type { AttachmentVO, CategoryVO, QuestionBriefVO, QuestionPublishCmd } from '@/types/api/answer';
import {
  fetchCategoryList,
  fetchPointsAccount,
  fetchPublishQuestion,
  fetchQuestionDetail,
  fetchSetBounty,
  fetchSimilarQuestions,
  fetchUpdateQuestion
} from './demo/source';
import { safeHref } from './components/safe-href';
import { demoMode } from './demo/mode';
import { formatCount } from './utils/time';
import './styles/answer.css';

defineOptions({ name: 'AnswerAsk' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

/* 模式与表单状态 */

const editId = computed(() => {
  const id = route.query.id;
  return typeof id === 'string' ? id : '';
});
const isEdit = computed(() => Boolean(editId.value));

const title = ref('');
const categoryId = ref<string | null>(null);
const tags = ref<string[]>([]);
/** 富文本 HTML，Tiptap v-model 实时回写 */
const content = ref('');
const attachments = ref<AttachmentVO[]>([]);

const bountyEnabled = ref(false);
const bountyPoints = ref<number | null>(null);
/** NDatePicker 绑定时间戳 number|null。 只用 v-model:value，不碰 formatted-value（空串会崩溃） */
const bountyDeadline = ref<number | null>(null);
/** 编辑模式下已设置的悬赏（后端一题一悬赏，不可改，只展示） */
const lockedBounty = ref<{ points: number; deadline: string } | null>(null);

const categories = ref<CategoryVO[]>([]);
const categoryOptions = computed(() => categories.value.map(c => ({ label: c.name, value: c.id })));

const pointsAvailable = ref<number | null>(null);

const pageLoading = ref(false);
const submitting = ref(false);

/** 各节校验错误（key=节名）；提交失败滚动到首个错误节 */
const errors = ref<Record<string, string>>({});
const SECTION_ORDER = ['title', 'category', 'content', 'bounty'];

/* 相似问题推荐（标题 debounce 500ms） */

const similar = ref<QuestionBriefVO[]>([]);
let similarTimer: ReturnType<typeof setTimeout> | undefined;
let similarSeq = 0;
/** 编辑回填会写 title，跳过那一次 watch，避免把「自己」推荐给自己 */
let suppressSimilar = false;

watch(title, val => {
  if (suppressSimilar) {
    suppressSimilar = false;
    return;
  }
  if (similarTimer) clearTimeout(similarTimer);
  similarSeq += 1;
  const keyword = val.trim();
  if (!keyword) {
    similar.value = [];
    return;
  }
  similarTimer = setTimeout(() => loadSimilar(keyword), 500);
});

async function loadSimilar(keyword: string) {
  similarSeq += 1;
  const seq = similarSeq;
  const { data, error } = await fetchSimilarQuestions(keyword);
  if (seq !== similarSeq || error) return;
  similar.value = data.filter(q => q.id !== editId.value);
}

/** 演示开关切换 → 元数据/积分/相似问题按新数据源重查 */
watch(demoMode, () => {
  loadCategories();
  loadPoints();
  const keyword = title.value.trim();
  if (keyword) loadSimilar(keyword);
  else similar.value = [];
});

function openSimilar(id: string) {
  const { href } = router.resolve({ name: 'answer_detail', params: { id } });
  window.open(href, '_blank', 'noopener');
}

/* 草稿：发布模式自动保存，失败可恢复 */

/** 草稿按用户隔离：同一浏览器多人登录不串稿；v2 避免继承旧版无隔离草稿 */
const draftKey = computed(() => `answer-ask-draft-v2:${authStore.userInfo.user?.userId ?? 'anon'}`);
/** 草稿 7 天过期：长期未提交的半成品自动清掉，避免下次提问被陈旧内容覆盖 */
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
let draftTimer: ReturnType<typeof setTimeout> | undefined;
let restoringDraft = false;

interface AskDraft {
  title: string;
  categoryId: string | null;
  tags: string[];
  content: string;
  attachments: AttachmentVO[];
  bountyEnabled: boolean;
  bountyPoints: number | null;
  bountyDeadline: number | null;
  savedAt: number;
}

const hasDraftContent = computed(
  () =>
    Boolean(title.value.trim() || categoryId.value || tags.value.length || attachments.value.length) ||
    Boolean(
      content.value
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .trim()
    )
);

function scheduleDraftSave() {
  if (isEdit.value || restoringDraft || pageLoading.value) return;
  if (draftTimer) clearTimeout(draftTimer);
  draftTimer = setTimeout(persistDraft, 800);
}

function persistDraft() {
  if (isEdit.value || pageLoading.value) return;
  if (!hasDraftContent.value) {
    localStorage.removeItem(draftKey.value);
    return;
  }
  const draft: AskDraft = {
    title: title.value,
    categoryId: categoryId.value,
    tags: tags.value,
    content: content.value,
    attachments: attachments.value,
    bountyEnabled: bountyEnabled.value,
    bountyPoints: bountyPoints.value,
    bountyDeadline: bountyDeadline.value,
    savedAt: Date.now()
  };
  try {
    localStorage.setItem(draftKey.value, JSON.stringify(draft));
  } catch {
    // 存储满/隐私模式：草稿是增强能力，失败不阻断提问
  }
}

watch([title, categoryId, tags, content, attachments, bountyEnabled, bountyPoints, bountyDeadline], scheduleDraftSave, {
  deep: true
});

function restoreDraft() {
  const raw = localStorage.getItem(draftKey.value);
  if (!raw) return;
  try {
    const draft = JSON.parse(raw) as Partial<AskDraft>;
    if (!draft || (!draft.title && !draft.content)) return;
    if (typeof draft.savedAt !== 'number' || Date.now() - draft.savedAt > DRAFT_TTL_MS) {
      localStorage.removeItem(draftKey.value);
      return;
    }
    restoringDraft = true;
    title.value = typeof draft.title === 'string' ? draft.title : '';
    categoryId.value = typeof draft.categoryId === 'string' ? draft.categoryId : null;
    tags.value = Array.isArray(draft.tags) ? draft.tags.slice(0, 5) : [];
    content.value = typeof draft.content === 'string' ? draft.content : '';
    attachments.value = Array.isArray(draft.attachments) ? draft.attachments : [];
    bountyEnabled.value = Boolean(draft.bountyEnabled);
    bountyPoints.value = typeof draft.bountyPoints === 'number' ? draft.bountyPoints : null;
    bountyDeadline.value = typeof draft.bountyDeadline === 'number' ? draft.bountyDeadline : null;
    nextTick(() => {
      restoringDraft = false;
    });
    message.info('已恢复上次未提交的草稿');
  } catch {
    localStorage.removeItem(draftKey.value);
  }
}

function clearDraft(notify = true) {
  localStorage.removeItem(draftKey.value);
  if (draftTimer) clearTimeout(draftTimer);
  if (!isEdit.value) {
    title.value = '';
    categoryId.value = null;
    tags.value = [];
    content.value = '';
    attachments.value = [];
    bountyEnabled.value = false;
    bountyPoints.value = null;
    bountyDeadline.value = null;
    similar.value = [];
    errors.value = {};
  }
  if (notify) message.success('草稿已清空');
}

/* 标签：≤5 个、每个 ≤20 字、去重去空白 */

function onTagsUpdate(value: string[]) {
  const cleaned: string[] = [];
  let rejected = false;
  for (const raw of value) {
    const tag = raw.trim();
    if (tag.length > 20) {
      rejected = true;
    } else if (tag && !cleaned.includes(tag)) {
      cleaned.push(tag);
    }
  }
  if (rejected) message.warning('每个标签最多 20 字');
  tags.value = cleaned.slice(0, 5);
}

/* 附件：统一上传入口包装 uploadToHref(file,'answer') */

const pendingUploads = ref(0);

const uploadRequest = createUploadRequest('answer', result => {
  attachments.value.push({ id: String(result.id ?? ''), fileName: result.fileName, fileHref: result.fileHref });
});

async function handleUpload(options: UploadCustomRequestOptions) {
  pendingUploads.value += 1;
  try {
    await uploadRequest(options);
  } finally {
    pendingUploads.value -= 1;
  }
}

function removeAttachment(att: AttachmentVO) {
  attachments.value = attachments.value.filter(a => a !== att);
}

/* 悬赏：快捷档位 + 可用积分提示 */

const bountyPresets = [20, 50, 100, 200];

const bountyInsufficient = computed(
  () =>
    bountyEnabled.value &&
    !lockedBounty.value &&
    bountyPoints.value !== null &&
    pointsAvailable.value !== null &&
    bountyPoints.value > pointsAvailable.value
);

function pickBounty(points: number) {
  bountyEnabled.value = true;
  bountyPoints.value = points;
  if (!bountyDeadline.value) {
    bountyDeadline.value = dayjs().add(7, 'day').second(0).millisecond(0).valueOf();
  }
}

/* 校验 */

/** 去标签取纯文本（&nbsp; 折算空格），用于判空 */
function htmlToText(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();
}

/**
 * 正文是否有效：去标签后有文本 或 HTML 含 <img。
 * 企业问答里「贴报错截图/界面截图直接提问」是合法场景，纯图片正文不应被文本判空拦截；
 * 发布与编辑共用 validate()，两条路径同口径。
 */
function isContentValid(html: string): boolean {
  return Boolean(htmlToText(html)) || /<img\b/i.test(html);
}

function validate(): boolean {
  const errs: Record<string, string> = {};
  if (!title.value.trim()) errs.title = '请输入问题标题';
  if (!categoryId.value) errs.category = '请选择分类';
  if (!isContentValid(content.value)) errs.content = '请填写问题正文（文字或图片均可）';
  if (bountyEnabled.value && !lockedBounty.value) {
    if (bountyPoints.value === null || bountyPoints.value < 1) errs.bounty = '悬赏分值至少 1 分';
    else if (bountyDeadline.value === null) errs.bounty = '请选择悬赏截止时间';
    else if (bountyDeadline.value <= Date.now()) errs.bounty = '悬赏截止时间必须晚于当前时间';
  }
  errors.value = errs;
  const first = SECTION_ORDER.find(key => errs[key]);
  if (first) {
    nextTick(() => {
      document.getElementById(`ask-sec-${first}`)?.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
    return false;
  }
  return true;
}

/* 提交 */

function goDetail(id: string) {
  router.push({ name: 'answer_detail', params: { id } });
}

async function submitPublish() {
  const cmd: QuestionPublishCmd = {
    title: title.value.trim(),
    content: content.value,
    categoryId: categoryId.value ?? '',
    tags: tags.value.length ? tags.value : undefined,
    attachments: attachments.value.length ? attachments.value : undefined
  };
  // 悬赏随发布一次事务冻结（后端 publish 内含 bounty 处理），空值不进 payload
  if (bountyEnabled.value && bountyPoints.value !== null && bountyDeadline.value !== null) {
    cmd.bountyPoints = bountyPoints.value;
    cmd.bountyDeadline = dayjs(bountyDeadline.value).format('YYYY-MM-DD HH:mm:ss');
  }
  const { data, error } = await fetchPublishQuestion(cmd);
  if (error) return; // 错误提示由统一 request 全局弹出
  clearDraft(false);
  message.success('问题已发布');
  goDetail(data);
}

async function submitEdit() {
  const { error } = await fetchUpdateQuestion(editId.value, {
    title: title.value.trim(),
    content: content.value,
    categoryId: categoryId.value ?? '',
    tags: tags.value
  });
  if (error) return;
  // 编辑时原本无悬赏才允许新设（走独立 bounty 端点）；已设的整区禁用，不会进这里
  if (bountyEnabled.value && bountyPoints.value !== null && bountyDeadline.value !== null) {
    const { error: bountyError } = await fetchSetBounty(
      editId.value,
      bountyPoints.value,
      dayjs(bountyDeadline.value).format('YYYY-MM-DD HH:mm:ss')
    );
    if (bountyError) message.warning('问题已保存，但悬赏设置失败，请稍后重试');
  }
  message.success('修改已保存');
  goDetail(editId.value);
}

async function onSubmit() {
  if (submitting.value) return;
  if (pendingUploads.value > 0) {
    message.warning('附件上传中，请稍候再提交');
    return;
  }
  if (!validate()) return;
  submitting.value = true;
  try {
    if (isEdit.value) await submitEdit();
    else await submitPublish();
  } finally {
    submitting.value = false;
  }
}

/* 初始化：分类/积分 + 草稿恢复 + 编辑回填 */

async function loadCategories() {
  const { data, error } = await fetchCategoryList();
  if (!error) categories.value = data;
}

async function loadPoints() {
  const { data, error } = await fetchPointsAccount();
  pointsAvailable.value = error ? null : data.availablePoints;
}

async function loadForEdit() {
  pageLoading.value = true;
  const { data, error } = await fetchQuestionDetail(editId.value);
  pageLoading.value = false;
  if (error) return;
  suppressSimilar = true;
  title.value = data.title;
  categoryId.value = data.categoryId;
  tags.value = data.tags;
  content.value = data.content;
  attachments.value = data.attachments;
  if (data.bountyPoints > 0) {
    lockedBounty.value = { points: data.bountyPoints, deadline: data.bountyDeadline ?? '' };
  }
}

onMounted(() => {
  loadCategories();
  loadPoints();
  if (isEdit.value) loadForEdit();
  else restoreDraft();
});

onBeforeUnmount(() => {
  if (similarTimer) clearTimeout(similarTimer);
  if (isEdit.value) return;
  if (draftTimer) clearTimeout(draftTimer);
  // 离开页面时用已同步内容兜底落盘，不阻塞导航
  persistDraft();
});
</script>

<template>
  <div class="answer-module ask-page">
    <NSpin :show="pageLoading">
      <header class="ask-head">
        <div class="ask-head__copy">
          <h1 class="ask-title">{{ isEdit ? '编辑问题' : '我要提问' }}</h1>
          <p class="answer-hero__desc">
            {{
              isEdit
                ? '修改标题、分类与正文；附件与已设悬赏发布后不可修改。'
                : '描述越具体，越容易得到有效回答；可附截图、日志与悬赏加速。'
            }}
          </p>
        </div>
        <div class="ask-head__right">
          <NPopconfirm v-if="!isEdit && hasDraftContent" @positive-click="clearDraft()">
            <template #trigger>
              <NButton quaternary size="small">清空草稿</NButton>
            </template>
            清空当前草稿与已填内容？
          </NPopconfirm>
          <NButton quaternary @click="router.back()">返回</NButton>
        </div>
      </header>

      <!-- ① 标题 + 相似问题推荐 -->
      <section id="ask-sec-title" class="answer-surface ask-sec">
        <div class="ask-sec__head">
          <span class="ask-sec__no">1</span>
          <h2 class="ask-sec__title">问题标题</h2>
          <span class="ask-sec__req">必填</span>
        </div>
        <NInput v-model:value="title" :maxlength="200" show-count placeholder="一句话概括你的问题（200 字以内）" />
        <div v-if="errors.title" class="sec-error">{{ errors.title }}</div>
        <div v-if="similar.length" class="ask-similar">
          <div class="ask-similar__title">已有相似问题，先看看是否已有人问过</div>
          <ul class="similar-list">
            <li v-for="q in similar" :key="q.id" class="similar-item">
              <NButton text type="primary" class="similar-link" @click="openSimilar(q.id)">{{ q.title }}</NButton>
              <span class="similar-meta">{{ formatCount(q.answerCount) }} 回答</span>
            </li>
          </ul>
        </div>
      </section>

      <!-- ② 分类 + 标签 -->
      <section id="ask-sec-category" class="answer-surface ask-sec">
        <div class="ask-sec__head">
          <span class="ask-sec__no">2</span>
          <h2 class="ask-sec__title">分类与标签</h2>
          <span class="ask-sec__req">分类必填</span>
        </div>
        <div class="form-row">
          <NSelect
            v-model:value="categoryId"
            :options="categoryOptions"
            filterable
            placeholder="请选择分类（必选）"
            class="cat-select"
          />
          <NDynamicTags :value="tags" :max="5" class="tag-input" @update:value="onTagsUpdate" />
        </div>
        <div class="sec-hint">标签最多 5 个，每个不超过 20 字，便于他人按标签检索</div>
        <div v-if="errors.category" class="sec-error">{{ errors.category }}</div>
      </section>

      <!-- ③ 正文（统一富文本 RichTextEditor） -->
      <section id="ask-sec-content" class="answer-surface ask-sec">
        <div class="ask-sec__head">
          <span class="ask-sec__no">3</span>
          <h2 class="ask-sec__title">问题描述</h2>
          <span class="ask-sec__req">必填</span>
        </div>
        <RichTextEditor
          v-model="content"
          :height="360"
          :text-style-tools="false"
          placeholder="描述背景、复现步骤与期望结果"
        />
        <div class="sec-hint">正文支持标题、列表、代码块等格式；截图与日志可上传到下方附件。</div>
        <div v-if="errors.content" class="sec-error">{{ errors.content }}</div>
      </section>

      <!-- ④ 附件（编辑模式只读：后端 updateContent 不含 attachments） -->
      <section id="ask-sec-attachment" class="answer-surface ask-sec">
        <div class="ask-sec__head">
          <span class="ask-sec__no">4</span>
          <h2 class="ask-sec__title">附件</h2>
          <span class="ask-sec__opt">可选</span>
        </div>
        <NAlert v-if="isEdit" type="warning" :bordered="false" class="att-readonly">附件发布后不可修改</NAlert>
        <NUpload v-else :custom-request="handleUpload" :show-file-list="false" multiple>
          <NButton :loading="pendingUploads > 0">上传附件</NButton>
        </NUpload>
        <div v-if="attachments.length" class="att-list">
          <div v-for="att in attachments" :key="att.id || att.fileHref" class="att-row">
            <NIcon :component="AttachOutline" />
            <!-- 协议白名单守卫（safeHref）：非法协议（javascript: 等）不渲染链接，降级纯文本文件名 -->
            <a
              v-if="safeHref(att.fileHref)"
              :href="safeHref(att.fileHref)"
              target="_blank"
              rel="noopener noreferrer"
              class="att-name"
            >
              {{ att.fileName }}
            </a>
            <span v-else class="att-name">{{ att.fileName }}</span>
            <NButton v-if="!isEdit" text type="error" @click="removeAttachment(att)">删除</NButton>
          </div>
        </div>
        <div v-else-if="isEdit" class="sec-hint">该问题没有附件</div>
      </section>

      <!-- ⑤ 悬赏（可选；已设不可改） -->
      <section id="ask-sec-bounty" class="answer-surface ask-sec">
        <div class="ask-sec__head">
          <span class="ask-sec__no">5</span>
          <h2 class="ask-sec__title">悬赏</h2>
          <span class="ask-sec__opt">可选</span>
        </div>
        <NAlert v-if="lockedBounty" type="warning" :bordered="false">
          悬赏已设置，不可修改：{{ lockedBounty.points }} 积分，截止 {{ lockedBounty.deadline || '—' }}
        </NAlert>
        <template v-else>
          <NCheckbox v-model:checked="bountyEnabled">开启悬赏（发布时冻结对应积分）</NCheckbox>
          <div v-if="bountyEnabled" class="bounty-body">
            <div class="bounty-presets">
              <button
                v-for="preset in bountyPresets"
                :key="preset"
                type="button"
                class="bounty-chip"
                :class="{ 'bounty-chip--on': bountyPoints === preset }"
                @click="pickBounty(preset)"
              >
                {{ preset }} 分
              </button>
              <span v-if="pointsAvailable !== null" class="bounty-available">
                当前可用 {{ formatCount(pointsAvailable) }} 分
              </span>
            </div>
            <div class="form-row bounty-row">
              <NInputNumber
                v-model:value="bountyPoints"
                :min="1"
                :precision="0"
                placeholder="悬赏分值"
                class="bounty-num"
              />
              <NDatePicker
                v-model:value="bountyDeadline"
                type="datetime"
                placeholder="悬赏截止时间"
                clearable
                class="bounty-date"
              />
            </div>
            <div class="sec-hint">发布即冻结悬赏积分；回答被采纳后结算给答主，到期未采纳自动退回。</div>
            <div v-if="bountyInsufficient" class="sec-warn">悬赏高于当前可用积分，发布前请先获取更多积分</div>
          </div>
          <div v-if="errors.bounty" class="sec-error">{{ errors.bounty }}</div>
        </template>
      </section>

      <footer class="ask-footer">
        <span class="ask-footer__hint">
          {{ isEdit ? '修改仅在点击保存后生效' : '草稿自动保存在本机浏览器，发布成功后清除' }}
        </span>
        <div class="ask-footer__actions">
          <NButton @click="router.back()">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="onSubmit">
            {{ isEdit ? '保存修改' : '发布问题' }}
          </NButton>
        </div>
      </footer>
    </NSpin>
  </div>
</template>

<style scoped>
/* 2026-11-27 chenweihua：不再限宽居中，铺满内容区（main）只留 16px 内边距，避免右侧大片空白 */
.ask-page {
  padding: 16px;
}
.ask-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 2px 14px;
}
/* 2026-11-27 chenweihua：标题与说明横向排在一行；宽度不够时按项换行，避免把右侧按钮挤出可视区 */
.ask-head__copy {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  min-width: 0;
}
.ask-title {
  /* 行内排版下标题自带的上下外边距会撑开行高，清零后由 .ask-head__copy 的 gap 统一控制间距 */
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-1);
}
.ask-head__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.ask-sec {
  margin-bottom: 12px;
  padding: 16px 18px;
}
.ask-sec__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.ask-sec__no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgb(var(--primary-color) / 0.1);
  font-size: 12px;
  font-weight: 700;
  color: rgb(var(--primary-color));
}
.ask-sec__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}
.ask-sec__req {
  padding: 1px 7px;
  border-radius: 999px;
  background: rgb(var(--primary-color) / 0.08);
  font-size: 11px;
  color: rgb(var(--primary-color));
}
.ask-sec__opt {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--fill-2);
  font-size: 11px;
  color: var(--text-3);
}
.form-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.cat-select {
  width: 240px;
}
.tag-input {
  flex: 1 1 260px;
  min-width: 220px;
}
.sec-hint {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-3);
}
.sec-error {
  margin-top: 8px;
  font-size: 13px;
  color: var(--answer-danger);
}
.sec-warn {
  margin-top: 6px;
  font-size: 12px;
  color: var(--answer-warning);
}
.ask-similar {
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid rgb(var(--primary-color) / 0.18);
  border-radius: calc(var(--app-radius) - 2px);
  background: rgb(var(--primary-color) / 0.05);
}
.ask-similar__title {
  margin-bottom: 4px;
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}
.similar-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.similar-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  line-height: 26px;
}
.similar-link {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.similar-meta {
  flex: none;
  font-size: 12px;
  color: var(--text-3);
}
.att-readonly {
  margin-bottom: 8px;
}
.att-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
}
.att-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.att-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: inherit;
}
.att-name:hover {
  text-decoration: underline;
}
.bounty-body {
  margin-top: 10px;
}
.bounty-presets {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.bounty-chip {
  height: 26px;
  padding: 0 12px;
  border: 1px solid var(--line-color);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  transition:
    color 0.15s,
    border-color 0.15s,
    background 0.15s;
}
.bounty-chip:hover {
  color: var(--answer-warning);
  border-color: color-mix(in srgb, var(--answer-warning) 45%, transparent);
}
.bounty-chip--on {
  color: var(--answer-warning);
  border-color: color-mix(in srgb, var(--answer-warning) 55%, transparent);
  background: color-mix(in srgb, var(--answer-warning) 10%, transparent);
}
.bounty-available {
  font-size: 12px;
  color: var(--text-3);
}
.bounty-row {
  margin-top: 2px;
}
.bounty-num {
  width: 180px;
}
.bounty-date {
  width: 260px;
}
.ask-footer {
  position: sticky;
  bottom: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 4px;
  padding: 12px 4px;
  background: rgb(var(--container-bg-color, 255 255 255) / 0.92);
  backdrop-filter: blur(6px);
  border-top: 1px solid var(--divider-soft);
}
.ask-footer__hint {
  font-size: 12px;
  color: var(--text-3);
}
.ask-footer__actions {
  display: flex;
  gap: 12px;
}
@media (max-width: 720px) {
  .ask-head {
    flex-direction: column;
  }
  .cat-select,
  .bounty-num,
  .bounty-date {
    width: 100%;
  }
  .ask-footer__hint {
    display: none;
  }
}
</style>
