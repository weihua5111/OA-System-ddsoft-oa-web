<script setup lang="ts">
// 20261126-chenweihua：提问页——标题(相似推荐)/分类标签/UMO正文/附件/悬赏 五节表单 + 编辑回填
// 裁决（T6）：编辑模式附件只读（后端 updateContent 不含 attachments）；悬赏已设不可改。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import dayjs from 'dayjs';
import { AttachOutline } from '@vicons/ionicons5';
import { createUploadRequest } from '@/service/api/unified-upload';
import UmoDocEditor from '@/components/custom/umo-doc-editor.vue';
import type { AttachmentVO, CategoryVO, QuestionBriefVO, QuestionPublishCmd } from '@/types/api/answer';
import {
  fetchCategoryList,
  fetchPublishQuestion,
  fetchQuestionDetail,
  fetchSetBounty,
  fetchSimilarQuestions,
  fetchUpdateQuestion
} from './demo/source';
import { safeHref } from './components/safe-href';
import AnswerDemoBar from './demo/AnswerDemoBar.vue';
import { demoMode } from './demo/mode';

defineOptions({ name: 'AnswerAsk' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

/* ==================== 模式与表单状态 ==================== */

const editId = computed(() => {
  const id = route.query.id;
  return typeof id === 'string' ? id : '';
});
const isEdit = computed(() => Boolean(editId.value));

const title = ref('');
const categoryId = ref<string | null>(null);
const tags = ref<string[]>([]);
/** UMO 的 v-model:value 是 HTML 字符串；点编辑器「保存」或提交前 saveContent() 时同步 */
const content = ref('');
const attachments = ref<AttachmentVO[]>([]);

const bountyEnabled = ref(false);
const bountyPoints = ref<number | null>(null);
/** NDatePicker 绑定时间戳 number|null。🔴 只用 v-model:value，不碰 formatted-value（空串会崩溃） */
const bountyDeadline = ref<number | null>(null);
/** 编辑模式下已设置的悬赏（后端一题一悬赏，不可改，只展示） */
const lockedBounty = ref<{ points: number; deadline: string } | null>(null);

const categories = ref<CategoryVO[]>([]);
const categoryOptions = computed(() => categories.value.map(c => ({ label: c.name, value: c.id })));

const pageLoading = ref(false);
const submitting = ref(false);
const editorRef = ref<InstanceType<typeof UmoDocEditor>>();

/** 各节校验错误（key=节名）；提交失败滚动到首个错误节 */
const errors = ref<Record<string, string>>({});
const SECTION_ORDER = ['title', 'category', 'content', 'bounty'];

/* ==================== 相似问题推荐（标题 debounce 500ms） ==================== */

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

/** 演示开关切换 → 已输入标题时按新数据源重查相似问题 */
watch(demoMode, () => {
  const keyword = title.value.trim();
  if (keyword) loadSimilar(keyword);
  else similar.value = [];
});

function openSimilar(id: string) {
  const { href } = router.resolve({ name: 'answer_detail', params: { id } });
  window.open(href, '_blank', 'noopener');
}

onBeforeUnmount(() => {
  if (similarTimer) clearTimeout(similarTimer);
});

/* ==================== 标签：≤5 个、每个 ≤20 字、去重去空白 ==================== */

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

/* ==================== 附件：统一上传入口包装 uploadToHref(file,'answer') ==================== */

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

/* ==================== 校验 ==================== */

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

/* ==================== 提交 ==================== */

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
  // UMO 的 value 只在 save 时回写：提交前先 saveContent() 把最新 HTML 冲刷进 v-model
  await editorRef.value?.saveContent();
  if (!validate()) return;
  submitting.value = true;
  try {
    if (isEdit.value) await submitEdit();
    else await submitPublish();
  } finally {
    submitting.value = false;
  }
}

/* ==================== 初始化：分类 + 编辑回填 ==================== */

async function loadCategories() {
  const { data, error } = await fetchCategoryList();
  if (!error) categories.value = data;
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
  if (isEdit.value) loadForEdit();
});
</script>

<template>
  <div class="ask-page">
    <AnswerDemoBar :title="isEdit ? '编辑问题' : '我要提问'" />
    <NSpin :show="pageLoading">
      <div class="ask-head">
        <h2 class="ask-title">{{ isEdit ? '编辑问题' : '我要提问' }}</h2>
        <NButton quaternary @click="router.back()">返回</NButton>
      </div>

      <!-- ① 标题 + 相似问题推荐 -->
      <NCard id="ask-sec-title" size="small" title="问题标题" class="ask-sec">
        <NInput v-model:value="title" :maxlength="200" show-count placeholder="一句话概括你的问题（200 字以内）" />
        <div v-if="errors.title" class="sec-error">{{ errors.title }}</div>
        <NAlert v-if="similar.length" type="info" title="已有相似问题，先看看是否已有人问过" class="similar-alert">
          <ul class="similar-list">
            <li v-for="q in similar" :key="q.id" class="similar-item">
              <NButton text type="primary" @click="openSimilar(q.id)">{{ q.title }}</NButton>
              <span class="similar-meta">{{ q.answerCount }} 回答</span>
            </li>
          </ul>
        </NAlert>
      </NCard>

      <!-- ② 分类 + 标签 -->
      <NCard id="ask-sec-category" size="small" title="分类与标签" class="ask-sec">
        <div class="form-row">
          <NSelect
            v-model:value="categoryId"
            :options="categoryOptions"
            filterable
            placeholder="请选择分类（必选）"
            class="cat-select"
          />
          <NDynamicTags :value="tags" :max="5" @update:value="onTagsUpdate" />
        </div>
        <div class="sec-hint">标签最多 5 个，每个不超过 20 字</div>
        <div v-if="errors.category" class="sec-error">{{ errors.category }}</div>
      </NCard>

      <!-- ③ 正文（UMO 富文本，图片上传内置走 OSS） -->
      <NCard id="ask-sec-content" size="small" title="问题描述" class="ask-sec">
        <div class="editor-box">
          <UmoDocEditor ref="editorRef" v-model:value="content" :toolbar="{ defaultMode: 'classic' }" />
        </div>
        <div class="sec-hint">支持图文混排；点击编辑器「保存」或提交问题时内容会同步</div>
        <div v-if="errors.content" class="sec-error">{{ errors.content }}</div>
      </NCard>

      <!-- ④ 附件（编辑模式只读：后端 updateContent 不含 attachments） -->
      <NCard id="ask-sec-attachment" size="small" title="附件" class="ask-sec">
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
      </NCard>

      <!-- ⑤ 悬赏（可选；已设不可改） -->
      <NCard id="ask-sec-bounty" size="small" title="悬赏（可选）" class="ask-sec">
        <NAlert v-if="lockedBounty" type="warning" :bordered="false">
          悬赏已设置，不可修改：{{ lockedBounty.points }} 积分，截止 {{ lockedBounty.deadline || '—' }}
        </NAlert>
        <template v-else>
          <NCheckbox v-model:checked="bountyEnabled">开启悬赏（发布时冻结对应积分）</NCheckbox>
          <div v-if="bountyEnabled" class="form-row bounty-row">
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
          <div v-if="errors.bounty" class="sec-error">{{ errors.bounty }}</div>
        </template>
      </NCard>

      <div class="ask-footer">
        <NButton @click="router.back()">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="onSubmit">
          {{ isEdit ? '保存修改' : '发布问题' }}
        </NButton>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.ask-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 16px;
}
.ask-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.ask-title {
  margin: 0;
  font-size: 20px;
}
.ask-sec {
  margin-bottom: 12px;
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
.sec-hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--n-text-color-3, #999);
}
.sec-error {
  margin-top: 8px;
  font-size: 13px;
  color: #d03050;
}
.similar-alert {
  margin-top: 10px;
}
.similar-list {
  margin: 0;
  padding-left: 18px;
}
.similar-item {
  display: flex;
  align-items: center;
  gap: 8px;
  line-height: 24px;
}
.similar-meta {
  flex: none;
  font-size: 12px;
  color: #999;
}
.editor-box {
  height: 480px;
  border: 1px solid var(--n-border-color, #efeff5);
  border-radius: 4px;
  overflow: hidden;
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
.bounty-row {
  margin-top: 10px;
}
.bounty-num {
  width: 180px;
}
.bounty-date {
  width: 260px;
}
.ask-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 8px 0 24px;
}
</style>
