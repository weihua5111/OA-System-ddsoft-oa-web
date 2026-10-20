<script setup lang="ts">
/**
 * 信息平台 - 文章发布/编辑页
 * 路由：/info/article/editor（新增）、/info/article/editor/:id（编辑）
 * 功能：标题 + 栏目/分类联动 + 富文本正文 + 视频（在线地址/本地上传）+
 *       轮播/审核开关 + 可见范围白名单 + 14 项 CMS 兼容字段（外链/封面/颜色/SEO/权重/推荐位/生效期/自定义视图）；
 *       有 id 走更新，无 id 走发布
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NColorPicker,
  NDatePicker,
  NDivider,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NList,
  NListItem,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NUpload
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  fetchInfoArticleDetail,
  fetchInfoArticlePage,
  saveInfoArticlePublish,
  saveInfoArticleUpdate
} from '@/service/api/info/article';
import { fetchInfoClassOptions, fetchInfoColumnTree } from '@/service/api/info/column';
import { uploadFile } from '@/service/api/system/personal-setting';
import { fetchGetMenuTreeSelect } from '@/service/api/system/menu';
import { fetchPublishedCarousels } from '@/service/api/carousel';
import type { InfoArticleSave, InfoClass, InfoColumn } from '@/service/api/info/types';
import { resolveMediaUrl } from '@/utils/info';
import { AppSelectorModal, ArticleSelectorModal, DeptSelectorModal, RoleSelectorModal } from '@/components/selector';
import type { AppItem, ArticleItem } from '@/components/selector';
// 20261015 迁移：旧版全局 UserSelectorModal 已删除，用户/审批人选择统一改用 design 版 UserSelector
// （命令式 ref.show(已选) 打开并回填勾选态，@confirm 取结果；nickName/userName 为后端原始字段透传）
import UserSelector from '@/views/design/components/UserSelector/index.vue';
// 20261019-安全整改：原 CKEditor 5（GPL-2.0+ 双授权 + CVE-2025-58064/CVE-2026-28343 两个编辑器内 XSS）
// 改为项目内已有的 RichTextEditor（tiptap 3.32.0，MIT，GHSA-cp6q-959q-f8rh 修复线之上）。
// 报告编号：SEC-16-04（P1 GPL 授权）/ SEC-12-06（P2 粘贴型 XSS）。
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';

defineOptions({ name: 'InfoArticleEditor' });

const route = useRoute();
const router = useRouter();
/** 编辑模式：路由带 :id 则为编辑，否则新增 */
const articleId = computed(() => (route.params.id as string) || '');
const isEdit = computed(() => Boolean(articleId.value));

const loading = ref(false);
const submitting = ref(false);

/** 栏目 / 分类数据 */
const columnList = ref<InfoColumn[]>([]);
const classOptions = ref<InfoClass[]>([]);
const classList = ref<InfoClass[]>([]);

/** 表单数据 */
const form = ref<InfoArticleSave>({
  articleTitle: '',
  articleContent: '',
  columnId: '',
  classId: '',
  videoType: '',
  onlineVideo: '',
  videoUrl: '',
  bannerFlag: '0',
  needAudit: '1',
  showCompanyUser: '',
  showCompanyDept: '',
  showCompanyRole: '',
  // 20260826-对齐旧 cms_article 字段默认值
  link: '',
  color: '',
  image: '',
  keywords: '',
  description: '',
  weight: 0,
  weightDate: '',
  hits: 0,
  posid: '',
  customContentView: '',
  viewConfig: '',
  beginDate: '',
  endDate: '',
  // 20260826 新增联动字段
  activityName: '',
  activityLocation: '',
  activityStart: '',
  activityEnd: '',
  activityReward: '',
  activityMaxJoin: 0,
  activityJoinDeadline: '',
  videoCover: '',
  videoDuration: 0,
  videoIntro: '',
  // 20260827-二次对齐旧 article_info 字段（评论/活动作品/视频级联）
  commentSwitch: '0',
  uploadWorksFlag: '0',
  layoutStyle: '样式1',
  selectedMenu: '',
  newVideoType: '1',
  newVideoTypeContent: ''
});

/** 推荐位多选（与旧 cms_article.posid 一致：1首页焦点图 2栏目页文章推荐） */
const posidOptions = [
  { label: '1 - 首页焦点图', value: '1' },
  { label: '2 - 栏目页文章推荐', value: '2' }
];

/** posid 双向同步：选中数组 ↔ 逗号分隔字符串 */
const posidArray = computed<string[]>({
  get: () => (form.value.posid ? form.value.posid.split(',').filter(Boolean) : []),
  set: (v: string[]) => {
    form.value.posid = v.join(',');
  }
});

/** 当前栏目下可选分类 */
const currentClasses = computed(() =>
  form.value.columnId ? classList.value.filter(c => c.columnId === form.value.columnId) : classList.value
);

/** 本地上传的视频预览地址（第三方嵌入取链接，轮播图无直链） */
const videoPreview = computed(() =>
  resolveMediaUrl(form.value.videoUrl || (form.value.newVideoType === '2' ? form.value.newVideoTypeContent : '') || '')
);

/** 本地上传的封面图预览 */
const imagePreview = computed(() => resolveMediaUrl(form.value.image || ''));

// ========== 20260826-基础设置卡片状态（图布局 12 字段配套） ==========

/** 标签 inline 输入：点 +新标签 出输入框，回车提交 */
const tagInputVisible = ref(false);
const tagInputValue = ref('');

/** 标签列表（与 form.tags JSON 双向同步） */
interface TagItem {
  id: string;
  name: string;
}
const tagList = ref<TagItem[]>([]);

/** 显示标签输入框 */
function onAddTag() {
  tagInputVisible.value = true;
}

/** 标签提交（回车或失焦） */
function onTagInputConfirm() {
  const v = tagInputValue.value.trim();
  if (v && !tagList.value.some(t => t.name === v)) {
    tagList.value.push({ id: `tag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: v });
  }
  tagInputVisible.value = false;
  tagInputValue.value = '';
}

/** 标签输入框引用，用于自动聚焦 */
const tagInputRef = ref<InstanceType<typeof NInput> | null>(null);
watch(tagInputVisible, async v => {
  if (v) {
    await nextTick();
    tagInputRef.value?.focus();
  }
});

/** 可见人员/部门/角色选择器弹窗 */

// ========== 联动逻辑 ==========

/** 封面类型 → 是否需要封面图（仅"无图"不需要，评论开关已独立成 commentSwitch） */
const needCoverImage = computed(() => form.value.coverType !== 'none');

/** 封面类型切换联动：无图自动清空封面图/封面背景 */
watch(
  () => form.value.coverType,
  v => {
    if (v === 'none') {
      form.value.image = '';
      form.value.coverBgColor = '';
      form.value.coverBgImage = '';
      form.value.coverBgType = '1';
    }
  }
);

/** 应用样式 → 选择应用列表的展示方式 */
const appListVariant = computed<'grid' | 'row' | 'inline'>(() => {
  if (form.value.appType === 'list') return 'row';
  if (form.value.appType === 'circle') return 'inline';
  return 'grid';
});

/** 附件列表（与 form.files JSON 双向同步） */
interface AttachmentItem {
  name: string;
  url: string;
  size?: number;
  type?: string;
}
const attachmentList = ref<AttachmentItem[]>([]);

/** 当前管理员（从全局 userStore 读取） */
const currentUserName = ref('');
const currentUserPhoto = ref('');

/** appList 双向同步：选中数组 ↔ JSON 字符串 */
const appListArray = computed<string[]>({
  get: () => {
    if (!form.value.appList) return [];
    try {
      const parsed = JSON.parse(form.value.appList);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  set: (v: string[]) => {
    form.value.appList = JSON.stringify(v);
  }
});

/** 真实模块下拉（从菜单树拉，作为文章归属模块） */
const moduleOptions = ref<Array<{ label: string; value: string }>>([]);

/** 选中的应用（AppSelectorModal 用） */
const selectedApps = ref<AppItem[]>([]);
/** 关联文章 */
const selectedArticles = ref<ArticleItem[]>([]);
/** 可看人员/部门/角色（design 版 UserSelector / DeptSelectorModal / RoleSelectorModal 用） */
const selectedUsers = ref<Array<{ id: string | number; name: string; nickName?: string; userName?: string }>>([]);
const selectedDepts = ref<Array<{ id: number; name: string }>>([]);
const selectedRoles = ref<Array<{ id: number; roleName?: string; name?: string }>>([]);
/** 审批人（评论审批场景，design 版 UserSelector 用） */
const selectedAuditors = ref<Array<{ id: number; name: string; photo?: string }>>([]);
/** 轮播图选项（视频类型=3 时下拉数据源） */
const carouselOptions = ref<Array<{ label: string; value: string }>>([]);
/** 封面背景渐变状态（开启后 coverBgColor 存 linear-gradient(...) 供详情页渲染） */
const coverGradientOn = ref(false);
const coverGradientAngle = ref(90);
const coverGradientStart = ref('#4c9cff');
const coverGradientEnd = ref('#ffffff');

/** 渐变配置变化时合成 CSS 渐变字符串写入 coverBgColor；关闭时回落为起始色 */
watch([coverGradientOn, coverGradientAngle, coverGradientStart, coverGradientEnd], () => {
  if (coverGradientOn.value) {
    form.value.coverBgColor = `linear-gradient(${coverGradientAngle.value}deg, ${coverGradientStart.value}, ${coverGradientEnd.value})`;
  } else if (!form.value.coverBgColor || form.value.coverBgColor.startsWith('linear-gradient(')) {
    // 关闭渐变：避免残留 linear-gradient 字符串，回落为起始色
    form.value.coverBgColor = coverGradientStart.value;
  }
});

/** 加载模块下拉 */
async function loadModuleOptions() {
  try {
    const res: any = await fetchGetMenuTreeSelect();
    // 后端可能返回 { data: [...] } 或直接 [...]
    const list = res?.data || res || [];
    moduleOptions.value = flattenMenuToOptions(list);
  } catch {
    // 静默失败，给演示值兜底
    moduleOptions.value = [
      { label: '信息系统', value: 'info' },
      { label: '党建应用', value: 'party' },
      { label: 'OA 办公', value: 'oa' },
      { label: '学习中心', value: 'study' }
    ];
  }
}

/** 把菜单树压平成 [{label, value}]，按层级缩进 */
function flattenMenuToOptions(list: any[], depth = 0): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = [];
  for (const m of list) {
    if (m.id === undefined || m.id === null) continue;
    out.push({
      label: '─'.repeat(depth) + (m.label || m.menuName || m.name || `模块${m.id}`),
      value: String(m.id)
    });
    if (Array.isArray(m.children) && m.children.length) {
      out.push(...flattenMenuToOptions(m.children, depth + 1));
    }
  }
  return out;
}

/** 模态显隐 */
const showAppSelector = ref(false);
const showArticleSelector = ref(false);
const showDeptSelector = ref(false);
const showRoleSelector = ref(false);
/**
 * 20261015 迁移：可见用户 / 审批人选择器改用 design 版 UserSelector（命令式 ref.show()），
 * 不再需要 showUserSelector / showAuditorSelector 显隐状态。
 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const auditorSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 可见用户选择确认：整组存下选择器载荷（nickName/userName 为后端原始字段透传，供标签展示兜底） */
function handleUserConfirm(users: Array<{ id: string | number; name: string; nickName?: string; userName?: string }>) {
  selectedUsers.value = users;
  window.$message.success(`已选 ${users.length} 名用户`);
}

/**
 * 审批人选择确认：id 经 Number 还原为数值，保持 auditUserList 持久化格式（纯数值 id 数组 JSON）
 * 与旧系统及既有编辑回填逻辑（Number(r.id)）完全一致。
 */
function handleAuditorConfirm(users: Array<{ id: string | number; name: string; photo?: string }>) {
  selectedAuditors.value = users.map(u => ({ id: Number(u.id), name: u.name, photo: u.photo }));
  window.$message.success(`已选 ${users.length} 名审批人`);
}

/** 应用样式 */
const appTypeOptions = [
  { label: '方样式', value: 'square' },
  { label: '圆样式', value: 'circle' },
  { label: '列表样式', value: 'list' }
];

/** 视频详情样式（对齐旧系统 layoutStyle：样式1/样式2） */
const layoutStyleOptions = [
  { label: '样式1', value: '样式1' },
  { label: '样式2', value: '样式2' }
];

/** 视频类型（对齐旧系统 newVideoType：1本地上传 2第三方嵌入 3轮播图） */
const videoTypeOptions = [
  { label: '本地上传', value: '1' },
  { label: '第三方嵌入', value: '2' },
  { label: '轮播图', value: '3' }
];

/** 发布范围 */
const releaseScopeOptions = [
  { label: '公开', value: 'public' },
  { label: '部门', value: 'dept' },
  { label: '角色', value: 'role' },
  { label: '用户', value: 'user' }
];

/** 同步 JSON 字符串到本地列表（表单回填用） */
function syncJsonToList<T>(json: string | undefined, target: Ref<T[]>, parse: (raw: any) => T) {
  if (!json) {
    target.value = [];
    return;
  }
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) {
      target.value = parsed.map(parse);
    } else {
      target.value = [];
    }
  } catch {
    target.value = [];
  }
}

/** 同步本地列表到 JSON 字符串（提交时用） */
function syncListToJson<T>(list: T[], toJson: (item: T) => any) {
  return JSON.stringify(list.map(toJson));
}

/** 标签：新增/删除（inline 输入 + 回车提交） — onAddTag 已在上方定义 */

/** 封面背景图片上传 */
async function handleCoverBgUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const href = fileInfo?.fileHref || '';
    if (href) {
      form.value.coverBgImage = href;
      window.$message.success('封面背景图上传成功');
    }
  } catch {
    window.$message.error('封面背景图上传失败');
  }
}

/** 附件上传 */
async function handleAttachmentUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    if (fileInfo?.fileHref) {
      attachmentList.value.push({
        name: fileInfo.name || rawFile.name,
        url: fileInfo.fileHref,
        size: fileInfo.size || rawFile.size,
        type: fileInfo.fileType || rawFile.type
      });
      window.$message.success('附件上传成功');
    }
  } catch {
    window.$message.error('附件上传失败');
  }
}

/** 加载栏目与分类选项 */
async function loadOptions() {
  try {
    const [columns, classes] = await Promise.all([fetchInfoColumnTree(), fetchInfoClassOptions()]);
    columnList.value = columns || [];
    classOptions.value = classes || [];
    // 分类选项中含 columnId，用于联动过滤
    classList.value = classes || [];
  } catch (error) {
    console.error('栏目/分类加载失败', error);
    window.$message.error('栏目/分类加载失败');
  }
}

/** 加载已发布的轮播图（视频类型=3 轮播图的数据源） */
async function loadCarouselOptions() {
  try {
    const list = await fetchPublishedCarousels();
    carouselOptions.value = (list || []).map(c => ({
      label: c.title || c.imageUrl || `轮播${c.id}`,
      value: String(c.id)
    }));
  } catch {
    carouselOptions.value = [];
  }
}

/** 编辑模式：回填文章数据 */
async function loadArticle() {
  if (!isEdit.value) return;
  loading.value = true;
  try {
    const detail = await fetchInfoArticleDetail(articleId.value);
    form.value = {
      id: detail.id,
      articleTitle: detail.articleTitle || '',
      articleContent: detail.articleContent || '',
      columnId: detail.columnId,
      classId: detail.classId,
      videoType: detail.videoType,
      onlineVideo: detail.onlineVideo,
      videoUrl: detail.videoUrl,
      bannerFlag: detail.bannerFlag || '0',
      needAudit: detail.needAudit || '1',
      showCompanyUser: detail.showCompanyUser,
      showCompanyDept: detail.showCompanyDept,
      showCompanyRole: detail.showCompanyRole,
      // 20260826-回填旧 cms_article 字段
      link: detail.link || '',
      color: detail.color || '',
      image: detail.image || '',
      keywords: detail.keywords || '',
      description: detail.description || '',
      weight: detail.weight ?? 0,
      weightDate: detail.weightDate || '',
      hits: detail.hits ?? 0,
      posid: detail.posid || '',
      customContentView: detail.customContentView || '',
      viewConfig: detail.viewConfig || '',
      beginDate: detail.beginDate || '',
      endDate: detail.endDate || '',
      // 20260826-回填 article_info 12 字段（按发布文章图 1:1 还原）
      coverType: detail.coverType || 'none',
      isSticky: detail.isSticky || '0',
      appList: detail.appList || '',
      appType: detail.appType || '',
      activityFlag: detail.activityFlag || '0',
      releaseScope: detail.releaseScope || 'public',
      coverBgType: detail.coverBgType || '1',
      coverBgColor: detail.coverBgColor || '',
      coverBgImage: detail.coverBgImage || '',
      selectArticle: detail.selectArticle || '',
      files: detail.files || '',
      // ========== 20260827-二次对齐旧 article_info 字段（评论/活动作品/视频级联）==========
      commentSwitch: detail.commentSwitch ?? '0',
      uploadWorksFlag: detail.uploadWorksFlag ?? '0',
      layoutStyle: detail.layoutStyle || '样式1',
      selectedMenu: detail.selectedMenu || '',
      newVideoType: detail.newVideoType || '1',
      newVideoTypeContent: detail.newVideoTypeContent || ''
    };
    // JSON 字段同步到本地列表（UI 操作后回写 form）
    syncJsonToList<TagItem>(detail.tags, tagList, r => ({ id: String(r.id || ''), name: String(r.name || r) }));
    syncJsonToList<AttachmentItem>(detail.files, attachmentList, r => ({
      name: String(r.name || ''),
      url: String(r.url || ''),
      size: r.size,
      type: r.type
    }));
    // 审批人回填：auditUserList 可能是 [{id,name,photo}]、纯 id 数组或旧版单 ID，统一归一化
    try {
      const parsedAudit = JSON.parse(detail.auditUserList || '');
      // 数组直接用；单个对象/数字包成数组；空值归空
      const list: any[] = Array.isArray(parsedAudit) ? parsedAudit : parsedAudit ? [parsedAudit] : [];
      selectedAuditors.value = list.map((r: any) => {
        if (typeof r === 'object' && r !== null) {
          return { id: Number(r.id), name: String(r.name || r.userName || r.nickName || r.id), photo: r.photo || '' };
        }
        return { id: Number(r), name: String(r), photo: '' };
      });
    } catch {
      selectedAuditors.value = detail.auditUserList
        ? [{ id: Number(detail.auditUserList), name: String(detail.auditUserList), photo: '' }]
        : [];
    }
    // 关联文章回填：兼容 JSON 数组（旧系统）与旧版单 ID（本系统前版）两种存量数据
    try {
      const parsedSelect = JSON.parse(detail.selectArticle || '');
      selectedArticles.value = Array.isArray(parsedSelect)
        ? parsedSelect.map(r => ({
            id: r.id,
            articleTitle: String(r.articleTitle || r.name || r.id),
            userName: r.userName || ''
          }))
        : [];
    } catch {
      selectedArticles.value = detail.selectArticle
        ? [{ id: detail.selectArticle, articleTitle: `文章${detail.selectArticle}` }]
        : [];
    }
    // 封面背景渐变回填：coverBgColor 若为 linear-gradient(...)，拆回渐变控件编辑
    const bgColor = detail.coverBgColor || '';
    const gradientMatch = bgColor.match(/^linear-gradient\(\s*(\d+)deg\s*,\s*([^,]+)\s*,\s*([^)]+)\)$/);
    if (gradientMatch) {
      coverGradientOn.value = true;
      coverGradientAngle.value = Number(gradientMatch[1]) || 90;
      coverGradientStart.value = gradientMatch[2].trim();
      coverGradientEnd.value = gradientMatch[3].trim();
    }
    // 当前管理员信息（取发布人）
    currentUserName.value = detail.userName || '';
    currentUserPhoto.value = detail.userPhoto || '';
  } catch (error) {
    console.error('文章回填失败', error);
    window.$message.error('文章加载失败');
  } finally {
    loading.value = false;
  }
}

/** 本地上传视频，成功后回填 videoUrl（并同步到视频类型=1 的内容字段） */
async function handleVideoUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const href = fileInfo?.fileHref || '';
    if (href) {
      form.value.videoUrl = href;
      form.value.videoType = 'local';
      // 视频类型=本地上传时同步内容字段（详情页直接取 URL 渲染 <video>）
      if (form.value.newVideoType === '1') {
        form.value.newVideoTypeContent = href;
      }
      window.$message.success('视频上传成功');
    }
  } catch {
    window.$message.error('视频上传失败');
  }
}

/** 本地上传封面图（用于旧 cms_article.image 字段，与正文内图片独立） */
async function handleImageUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const href = fileInfo?.fileHref || '';
    if (href) {
      form.value.image = href;
      window.$message.success('封面图上传成功');
    }
  } catch {
    window.$message.error('封面图上传失败');
  }
}

/** 提交：新增走 publish，编辑走 update */
async function handleSubmit() {
  if (!form.value.articleTitle.trim()) {
    window.$message.warning('请输入文章标题');
    return;
  }
  if (!form.value.columnId) {
    window.$message.warning('请选择栏目');
    return;
  }
  if (!form.value.articleContent?.trim()) {
    window.$message.warning('请输入文章内容');
    return;
  }
  // 视频校验：启用视频时，按类型要求内容（本地上传/第三方嵌入填 URL，轮播图选轮播）
  // 兼容旧数据：仅 videoUrl 有值（newVideoTypeContent 为空）也放行
  if (hasVideo.value) {
    const vc = (form.value.newVideoTypeContent || '').trim();
    const legacyUrl = (form.value.videoUrl || '').trim();
    if (!vc && !legacyUrl) {
      window.$message.warning(form.value.newVideoType === '3' ? '请选择轮播图' : '请填写视频 URL 或上传视频文件');
      return;
    }
  }
  // 构建提交载荷：列表类字段统一序列化为 JSON 后交给后端
  const payload: InfoArticleSave = {
    ...form.value,
    // 20260826-选择器选中的列表同步到 JSON
    tags: syncListToJson<TagItem>(tagList.value, t => ({ id: t.id, name: t.name })),
    showCompanyUser: selectedUsers.value.map(u => String(u.id)).join(','),
    showCompanyDept: selectedDepts.value.map(d => String(d.id)).join(','),
    showCompanyRole: selectedRoles.value.map(r => String(r.id)).join(','),
    appList: syncListToJson<AppItem>(selectedApps.value, a => ({
      id: a.id,
      name: a.appName,
      webIcon: a.webIcon,
      appName: a.appName
    })),
    files: syncListToJson<AttachmentItem>(attachmentList.value, f => ({
      name: f.name,
      url: f.url,
      size: f.size,
      type: f.type
    })),
    // ========== 20260827-二次对齐旧 article_info 字段 ==========
    // 审批人：id 数组 JSON（与旧系统 auditUserList 一致）
    auditUserList: syncListToJson<{ id: number }>(selectedAuditors.value, a => ({ id: a.id })),
    // 关联文章多选：JSON 数组（含标题，供详情页聚合展示）
    selectArticle: syncListToJson<ArticleItem>(selectedArticles.value, a => ({
      id: a.id,
      articleTitle: a.articleTitle,
      userName: a.userName || ''
    }))
  };
  submitting.value = true;
  try {
    let savedId = articleId.value;
    if (isEdit.value) {
      await saveInfoArticleUpdate(payload);
      window.$message.success('保存成功');
    } else {
      // 发布返回新文章 id（后端返回 { id, ... }），有 id 则直接跳详情页
      const result = (await saveInfoArticlePublish(payload)) as any;
      savedId = result?.id || result?.data?.id || savedId;
      window.$message.success('发布成功');
    }
    // 优先跳详情页（用户能在落地页看到刚发布的文章），无 id 才回退到我的文章列表
    if (savedId) {
      router.push(`/info/article/detail?infoId=${savedId}`);
    } else {
      router.push('/info/my');
    }
  } catch (error) {
    console.error('提交失败', error);
    window.$message.error('提交失败');
  } finally {
    submitting.value = false;
  }
}

/** 手机预览：当前表单数据生成预览（占位，后续可对接后端预览服务或新开标签页渲染） */
function onMobilePreview() {
  if (!form.value.articleTitle.trim()) {
    window.$message.warning('请先填写文章标题');
    return;
  }
  // 占位：把当前表单 JSON 写入 sessionStorage，新窗口读取渲染
  const previewData = {
    title: form.value.articleTitle,
    content: form.value.articleContent,
    coverType: form.value.coverType,
    image: form.value.image,
    color: form.value.color,
    author: currentUserName.value || '当前用户',
    createTime: new Date().toISOString()
  };
  window.sessionStorage.setItem('info-article-preview', JSON.stringify(previewData));
  window.open('/info/article/preview?from=editor', '_blank');
  window.$message.info('已在新窗口打开预览');
}

// ========== 选择器/联动辅助方法 ==========

/** 视频勾选状态（独立 ref，与 form.videoType 解耦） */
const hasVideo = ref(false);

/** 切换视频勾选：开启默认"本地上传"，关闭清空级联字段 */
function onVideoToggle(v: boolean) {
  hasVideo.value = v;
  // 兼容旧字段：videoType 非空时详情页 isVideo 才成立
  form.value.videoType = v ? 'local' : '';
  // 新级联字段：newVideoType 为空表示整段视频未启用
  form.value.newVideoType = v ? form.value.newVideoType || '1' : '';
  if (!v) form.value.newVideoTypeContent = '';
}

/** 视频类型切换（1本地上传 2第三方嵌入 3轮播图）：清空旧内容避免类型错配 */
function onVideoTypeChange() {
  form.value.newVideoTypeContent = '';
}

/** 视频类型内容联动：本地上传→videoUrl、第三方嵌入→onlineVideo（详情页旧渲染兼容） */
watch(
  () => form.value.newVideoTypeContent,
  v => {
    if (!v) return;
    if (form.value.newVideoType === '1') form.value.videoUrl = v;
    else if (form.value.newVideoType === '2') form.value.onlineVideo = v;
  }
);

/** 栏目切换联动清空分类 */
function onColumnChange() {
  if (form.value.classId) {
    form.value.classId = '';
  }
}

/** 应用选择器确认 */
function onAppConfirm(apps: AppItem[]) {
  selectedApps.value = apps;
  window.$message.success(`已选 ${apps.length} 个应用`);
}

/** 文章选择器确认 */
function onArticleConfirm(articles: ArticleItem[]) {
  selectedArticles.value = articles;
  window.$message.success(`已选 ${articles.length} 篇文章`);
}

/** 移除已选项 */
function removeSelectedApp(id: string | number) {
  selectedApps.value = selectedApps.value.filter(a => String(a.id) !== String(id));
}

function removeSelectedArticle(id: string | number) {
  selectedArticles.value = selectedArticles.value.filter(a => String(a.id) !== String(id));
}

function removeSelectedUser(id: number | string) {
  selectedUsers.value = selectedUsers.value.filter(u => String(u.id) !== String(id));
}

function removeSelectedDept(id: number | string) {
  selectedDepts.value = selectedDepts.value.filter(d => String(d.id) !== String(id));
}

function removeSelectedRole(id: number | string) {
  selectedRoles.value = selectedRoles.value.filter(r => String(r.id) !== String(id));
}

onMounted(async () => {
  await Promise.all([loadOptions(), loadModuleOptions(), loadCarouselOptions()]);
  await loadArticle();
  // 编辑回填时同步 hasVideo（兼容旧 videoType 与新 newVideoType 两种数据）
  if (form.value.videoType || form.value.newVideoType) hasVideo.value = true;
});
</script>

<template>
  <div class="editor-page">
    <NSpin :show="loading">
      <div class="editor-card">
        <header class="editor-header">
          <h1 class="editor-title">{{ isEdit ? '编辑文章' : '发布文章' }}</h1>
          <div class="admin-info">
            <NAvatar round size="small" :src="resolveMediaUrl(currentUserPhoto || '')" />
            <span class="admin-name">{{ currentUserName || '当前用户' }}</span>
            <NTag size="small" type="info">管理员</NTag>
          </div>
        </header>

        <NForm label-placement="top" size="medium" :show-feedback="false">
          <!-- ============ 卡片 1：封面与归属 ============ -->
          <NCard title="封面与归属" size="small" class="section-card">
            <NGrid :cols="24" :x-gap="16" :y-gap="12" responsive="screen">
              <!-- 封面类型 -->
              <NGridItem :span="24">
                <NFormItem label="封面类型">
                  <NRadioGroup v-model:value="form.coverType">
                    <NRadio value="none">无图</NRadio>
                    <NRadio value="attach">附图</NRadio>
                    <NRadio value="big">大图</NRadio>
                    <NRadio value="three">三图</NRadio>
                    <NRadio value="cover_big">封面大图</NRadio>
                    <NRadio value="title_h">标题横图</NRadio>
                  </NRadioGroup>
                  <div v-if="needCoverImage && !form.image" class="field-hint">
                    当前封面类型需要上传封面图（见下方"封面图"字段）
                  </div>
                </NFormItem>
              </NGridItem>

              <!-- 20260827-评论设置：关闭开关 + 审批人（对齐旧系统评论审批/评论关闭） -->
              <NGridItem :span="24">
                <NSpace align="center" :wrap-item="true">
                  <NCheckbox v-model:checked="form.commentSwitch" checked-value="1" unchecked-value="0">
                    评论关闭
                  </NCheckbox>
                  <span class="field-hint" style="margin: 0">审批人（评论审批场景的审核人，可多选）：</span>
                  <NAvatar
                    v-for="a in selectedAuditors"
                    :key="a.id"
                    round
                    size="small"
                    :src="resolveMediaUrl(a.photo || '')"
                    style="margin-right: 4px"
                  >
                    {{ a.name?.slice(0, 1) }}
                  </NAvatar>
                  <span v-if="selectedAuditors.length === 0" class="field-hint">未选择</span>
                  <NButton size="small" dashed @click="auditorSelectorRef?.show(selectedAuditors)">
                    + 选择审批人
                  </NButton>
                </NSpace>
              </NGridItem>

              <!-- 模块 / 栏目 / 分类 -->
              <NGridItem :span="8">
                <NFormItem label="所属模块">
                  <NSelect v-model:value="form.moduleId" placeholder="选择模块" :options="moduleOptions" clearable />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="栏目" required>
                  <NSelect
                    v-model:value="form.columnId"
                    placeholder="选择栏目"
                    :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                    clearable
                    @update:value="onColumnChange"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="分类">
                  <NSelect
                    v-model:value="form.classId"
                    placeholder="选择分类"
                    :options="currentClasses.map(c => ({ label: c.name, value: c.id }))"
                    clearable
                  />
                </NFormItem>
              </NGridItem>

              <!-- 标签 inline 输入 -->
              <NGridItem :span="24">
                <NFormItem label="标签">
                  <NSpace :wrap-item="true" align="center">
                    <NTag
                      v-for="(t, i) in tagList"
                      :key="t.id"
                      closable
                      type="info"
                      @close="tagList.splice(tagList.indexOf(t), 1)"
                    >
                      {{ t.name }}
                    </NTag>
                    <NInput
                      v-if="tagInputVisible"
                      ref="tagInputRef"
                      v-model:value="tagInputValue"
                      placeholder="新标签 回车提交"
                      size="small"
                      style="width: 160px"
                      @blur="onTagInputConfirm"
                      @keyup.enter="onTagInputConfirm"
                    />
                    <NButton v-else size="small" dashed @click="onAddTag">+ 新标签</NButton>
                  </NSpace>
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- ============ 卡片 2：标题与正文 ============ -->
          <NCard title="标题与正文" size="small" class="section-card">
            <NFormItem label="文章标题" required>
              <NInput v-model:value="form.articleTitle" placeholder="请输入文章标题" maxlength="200" show-count />
            </NFormItem>
            <NFormItem label="正文内容" required>
              <RichTextEditor v-model="form.articleContent" :height="360" placeholder="请输入文章正文" />
            </NFormItem>

            <!-- 标题颜色用颜色选择器 -->
            <NGrid :cols="3" :x-gap="16">
              <NGridItem>
                <NFormItem label="标题颜色">
                  <NColorPicker
                    v-model:value="form.color"
                    :show-alpha="false"
                    :modes="['hex', 'rgb', 'hsl']"
                    placeholder="默认黑色"
                    clearable
                    style="width: 100%"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="封面图">
                  <NInput v-model:value="form.image" placeholder="图片URL" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="上传封面图">
                  <NUpload :show-file-list="false" accept="image/*" :custom-request="handleImageUpload">
                    <NButton>选择图片</NButton>
                  </NUpload>
                </NFormItem>
              </NGridItem>
            </NGrid>

            <NImage
              v-if="imagePreview"
              :src="imagePreview"
              width="180"
              style="margin-top: 8px; border-radius: 4px"
              preview-disabled
            />
          </NCard>

          <!-- ============ 卡片 3：扩展设置（外链 / SEO / 推荐位）============ -->
          <NCard title="扩展设置" size="small" class="section-card">
            <NGrid :cols="2" :x-gap="16" :y-gap="12">
              <NGridItem>
                <NFormItem label="外部链接">
                  <NInput v-model:value="form.link" placeholder="https:// 优先级最高" clearable />
                  <NAlert v-if="form.link" type="warning" :show-icon="false" style="margin-top: 6px">
                    外部链接优先级最高
                  </NAlert>
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="SEO 关键字">
                  <NInput v-model:value="form.keywords" placeholder="多个用逗号分隔" maxlength="255" show-count />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="2">
                <NFormItem label="描述/摘要">
                  <NInput
                    v-model:value="form.description"
                    type="textarea"
                    placeholder="用于 SEO 摘要与列表预览"
                    :autosize="{ minRows: 2, maxRows: 4 }"
                    maxlength="500"
                    show-count
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="2">
                <NFormItem label="推荐位">
                  <NCheckboxGroup v-model:value="posidArray">
                    <NSpace>
                      <NCheckbox v-for="opt in posidOptions" :key="opt.value" :value="opt.value">
                        {{ opt.label }}
                      </NCheckbox>
                    </NSpace>
                  </NCheckboxGroup>
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- ============ 卡片 4：置顶 / 应用 / 活动 / 视频 ============ -->
          <NCard title="展示 & 互动" size="small" class="section-card">
            <NGrid :cols="24" :x-gap="16" :y-gap="12">
              <NGridItem :span="6">
                <NFormItem label="置顶滚动">
                  <NCheckbox v-model:checked="form.isSticky" checked-value="1" unchecked-value="0">启用</NCheckbox>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="9">
                <NFormItem label="选择应用">
                  <NButton size="small" type="primary" ghost @click="showAppSelector = true">
                    {{ selectedApps.length > 0 ? `已选 ${selectedApps.length} 个` : '选择应用' }}
                  </NButton>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="9">
                <NFormItem label="应用样式">
                  <NSelect
                    v-model:value="form.appType"
                    :options="appTypeOptions"
                    placeholder="选择展示样式"
                    clearable
                  />
                </NFormItem>
              </NGridItem>

              <!-- 已选应用展示 -->
              <NGridItem v-if="selectedApps.length > 0" :span="24">
                <NFormItem>
                  <NSpace :wrap-item="true">
                    <NTag
                      v-for="app in selectedApps"
                      :key="String(app.id)"
                      closable
                      type="success"
                      @close="removeSelectedApp(app.id)"
                    >
                      {{ app.appName }}
                    </NTag>
                  </NSpace>
                </NFormItem>
              </NGridItem>

              <!-- 活动联动 -->
              <NGridItem :span="24">
                <NFormItem>
                  <NCheckbox v-model:checked="form.activityFlag" checked-value="1" unchecked-value="0">
                    启用活动
                  </NCheckbox>
                  <span v-if="form.activityFlag === '1'" class="field-hint">勾选后下方展开活动表单</span>
                </NFormItem>
              </NGridItem>

              <template v-if="form.activityFlag === '1'">
                <NGridItem :span="8">
                  <NFormItem label="活动名称">
                    <NInput v-model:value="form.activityName" placeholder="例：党员座谈" />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="活动地点">
                    <NInput v-model:value="form.activityLocation" placeholder="例：党员活动室" />
                  </NFormItem>
                </NGridItem>
                <!-- 20260827-对齐旧系统：活动表单内的"允许上传作品"开关 -->
                <NGridItem :span="8">
                  <NFormItem label="允许上传作品">
                    <NCheckbox v-model:checked="form.uploadWorksFlag" checked-value="1" unchecked-value="0">
                      允许
                    </NCheckbox>
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="活动奖励">
                    <NInput v-model:value="form.activityReward" placeholder="例：积分+10" />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="活动开始时间">
                    <NDatePicker
                      v-model:formatted-value="form.activityStart"
                      value-format="yyyy-MM-dd HH:mm:ss"
                      type="datetime"
                      placeholder="开始时间"
                      clearable
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="活动结束时间">
                    <NDatePicker
                      v-model:formatted-value="form.activityEnd"
                      value-format="yyyy-MM-dd HH:mm:ss"
                      type="datetime"
                      placeholder="结束时间"
                      clearable
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="报名截止">
                    <NDatePicker
                      v-model:formatted-value="form.activityJoinDeadline"
                      value-format="yyyy-MM-dd HH:mm:ss"
                      type="datetime"
                      placeholder="报名截止"
                      clearable
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="最多参与人数">
                    <NInputNumber
                      v-model:value="form.activityMaxJoin"
                      :min="0"
                      :max="9999"
                      placeholder="0=不限"
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGridItem>
              </template>

              <!-- 视频联动 -->
              <NGridItem :span="24">
                <NFormItem>
                  <NCheckbox v-model:checked="hasVideo" @update:checked="onVideoToggle">启用视频</NCheckbox>
                </NFormItem>
              </NGridItem>
              <template v-if="hasVideo">
                <!-- 20260827-视频级联（对齐旧系统）：详情样式 + 选择菜单 + 视频类型 -->
                <NGridItem :span="8">
                  <NFormItem label="详情样式">
                    <NSelect v-model:value="form.layoutStyle" :options="layoutStyleOptions" style="width: 100%" />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="选择菜单">
                    <NSelect
                      v-model:value="form.selectedMenu"
                      :options="moduleOptions"
                      placeholder="选择视频归属菜单"
                      clearable
                      filterable
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="8">
                  <NFormItem label="视频类型">
                    <NSelect
                      v-model:value="form.newVideoType"
                      :options="videoTypeOptions"
                      style="width: 100%"
                      @update:value="onVideoTypeChange"
                    />
                  </NFormItem>
                </NGridItem>
                <!-- 内容按类型级联：1本地上传 / 2第三方嵌入 / 3轮播图 -->
                <NGridItem v-if="form.newVideoType === '1'" :span="12">
                  <NFormItem label="本地上传视频">
                    <NSpace>
                      <NUpload :show-file-list="false" accept="video/*" :custom-request="handleVideoUpload">
                        <NButton>选择视频文件</NButton>
                      </NUpload>
                      <NInput
                        v-model:value="form.newVideoTypeContent"
                        placeholder="上传后自动回填URL"
                        clearable
                        style="width: 260px"
                      />
                    </NSpace>
                  </NFormItem>
                </NGridItem>
                <NGridItem v-else-if="form.newVideoType === '2'" :span="12">
                  <NFormItem label="第三方嵌入链接">
                    <NInput
                      v-model:value="form.newVideoTypeContent"
                      placeholder="https:// 视频播放页或直链"
                      clearable
                    />
                  </NFormItem>
                </NGridItem>
                <NGridItem v-else-if="form.newVideoType === '3'" :span="12">
                  <NFormItem label="选择轮播图">
                    <NSelect
                      v-model:value="form.newVideoTypeContent"
                      :options="carouselOptions"
                      placeholder="选择已发布轮播"
                      clearable
                      filterable
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="6">
                  <NFormItem label="视频时长（秒）">
                    <NInputNumber v-model:value="form.videoDuration" :min="0" :max="99999" style="width: 100%" />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="6">
                  <NFormItem label="视频封面">
                    <NInput v-model:value="form.videoCover" placeholder="封面图URL" />
                  </NFormItem>
                </NGridItem>
                <NGridItem :span="12">
                  <NFormItem label="视频简介">
                    <NInput v-model:value="form.videoIntro" placeholder="用于视频卡片展示" maxlength="200" show-count />
                  </NFormItem>
                </NGridItem>
                <NGridItem v-if="videoPreview" :span="24">
                  <video :src="videoPreview" controls style="max-width: 360px; max-height: 200px; border-radius: 4px" />
                </NGridItem>
              </template>
            </NGrid>
          </NCard>

          <!-- ============ 卡片 5：发布范围与权限 ============ -->
          <NCard title="发布范围与权限" size="small" class="section-card">
            <NGrid :cols="24" :x-gap="16" :y-gap="12">
              <NGridItem :span="6">
                <NFormItem label="需要审核">
                  <NRadioGroup v-model:value="form.needAudit">
                    <NRadio value="1">需要</NRadio>
                    <NRadio value="0">免审</NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="6">
                <NFormItem label="首页轮播">
                  <NCheckbox v-model:checked="form.bannerFlag" checked-value="1" unchecked-value="0">
                    推荐到轮播
                  </NCheckbox>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="6">
                <NFormItem label="权重">
                  <NInputNumber v-model:value="form.weight" :min="0" :max="9999" style="width: 100%" />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="6">
                <NFormItem label="权重期限">
                  <NDatePicker
                    v-model:formatted-value="form.weightDate"
                    value-format="yyyy-MM-dd HH:mm:ss"
                    type="datetime"
                    placeholder="自动失效时间"
                    clearable
                    style="width: 100%"
                  />
                </NFormItem>
              </NGridItem>

              <NGridItem :span="8">
                <NFormItem label="生效开始">
                  <NDatePicker
                    v-model:formatted-value="form.beginDate"
                    value-format="yyyy-MM-dd HH:mm:ss"
                    type="datetime"
                    clearable
                    style="width: 100%"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="生效结束">
                  <NDatePicker
                    v-model:formatted-value="form.endDate"
                    value-format="yyyy-MM-dd HH:mm:ss"
                    type="datetime"
                    clearable
                    style="width: 100%"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="发布范围">
                  <NSelect
                    v-model:value="form.releaseScope"
                    :options="releaseScopeOptions"
                    placeholder="全部/部门/角色/用户"
                    clearable
                  />
                </NFormItem>
              </NGridItem>

              <!-- 三种选择器按钮 -->
              <NGridItem :span="8">
                <NFormItem label="可见用户">
                  <NButton size="small" @click="userSelectorRef?.show(selectedUsers)">
                    {{ selectedUsers.length > 0 ? `已选 ${selectedUsers.length} 人` : '选择用户' }}
                  </NButton>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="可见部门">
                  <NButton size="small" @click="showDeptSelector = true">
                    {{ selectedDepts.length > 0 ? `已选 ${selectedDepts.length} 部门` : '选择部门' }}
                  </NButton>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="可见角色">
                  <NButton size="small" @click="showRoleSelector = true">
                    {{ selectedRoles.length > 0 ? `已选 ${selectedRoles.length} 角色` : '选择角色' }}
                  </NButton>
                </NFormItem>
              </NGridItem>

              <!-- 已选展示 -->
              <NGridItem v-if="selectedUsers.length > 0" :span="24">
                <NFormItem label="已选用户">
                  <NSpace :wrap-item="true">
                    <NTag v-for="u in selectedUsers" :key="u.id" closable type="info" @close="removeSelectedUser(u.id)">
                      {{ u.nickName || u.userName || u.name }}
                    </NTag>
                  </NSpace>
                </NFormItem>
              </NGridItem>
              <NGridItem v-if="selectedDepts.length > 0" :span="24">
                <NFormItem label="已选部门">
                  <NSpace :wrap-item="true">
                    <NTag v-for="d in selectedDepts" :key="d.id" closable type="info" @close="removeSelectedDept(d.id)">
                      {{ d.deptName || d.name }}
                    </NTag>
                  </NSpace>
                </NFormItem>
              </NGridItem>
              <NGridItem v-if="selectedRoles.length > 0" :span="24">
                <NFormItem label="已选角色">
                  <NSpace :wrap-item="true">
                    <NTag v-for="r in selectedRoles" :key="r.id" closable type="info" @close="removeSelectedRole(r.id)">
                      {{ r.roleName || r.name }}
                    </NTag>
                  </NSpace>
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- ============ 卡片 6：专题关联 ============ -->
          <NCard title="专题关联" size="small" class="section-card">
            <NGrid :cols="24" :x-gap="16" :y-gap="12">
              <NGridItem :span="6">
                <NFormItem label="封面背景">
                  <NRadioGroup v-model:value="form.coverBgType">
                    <NRadio value="1">颜色</NRadio>
                    <NRadio value="2">图片</NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGridItem>
              <NGridItem v-if="form.coverBgType === '1'" :span="9">
                <NFormItem label="背景颜色">
                  <NSpace align="center" :wrap-item="true">
                    <NCheckbox v-model:checked="coverGradientOn">渐变</NCheckbox>
                    <!-- 20260827-渐变模式：角度 + 起止色合成 linear-gradient 写入 coverBgColor（对齐旧系统颜色设置） -->
                    <template v-if="coverGradientOn">
                      <NInputNumber
                        v-model:value="coverGradientAngle"
                        :min="0"
                        :max="360"
                        size="small"
                        style="width: 80px"
                      />
                      <span class="field-hint" style="margin: 0">°</span>
                      <NColorPicker
                        v-model:value="coverGradientStart"
                        :show-alpha="false"
                        size="small"
                        style="width: 120px"
                      />
                      <NColorPicker
                        v-model:value="coverGradientEnd"
                        :show-alpha="false"
                        size="small"
                        style="width: 120px"
                      />
                    </template>
                    <NColorPicker
                      v-else
                      v-model:value="form.coverBgColor"
                      :show-alpha="false"
                      placeholder="选择背景色"
                      style="width: 160px"
                    />
                  </NSpace>
                </NFormItem>
              </NGridItem>
              <NGridItem v-else :span="9">
                <NFormItem label="背景图片">
                  <NUpload :show-file-list="false" accept="image/*" :custom-request="handleCoverBgUpload">
                    <NButton>上传背景图</NButton>
                  </NUpload>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="9">
                <NFormItem label="关联文章">
                  <NButton type="error" ghost size="small" @click="showArticleSelector = true">
                    {{ selectedArticles.length > 0 ? `已选 ${selectedArticles.length}` : '选择文章' }}
                  </NButton>
                </NFormItem>
              </NGridItem>

              <NGridItem v-if="selectedArticles.length > 0" :span="24">
                <NFormItem label="已选文章">
                  <NSpace :wrap-item="true">
                    <NTag
                      v-for="a in selectedArticles"
                      :key="String(a.id)"
                      closable
                      @close="removeSelectedArticle(a.id)"
                    >
                      {{ a.articleTitle }}
                    </NTag>
                  </NSpace>
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- ============ 卡片 7：附件 ============ -->
          <NCard title="附件" size="small" class="section-card">
            <NFormItem>
              <NUpload :show-file-list="false" :custom-request="handleAttachmentUpload" multiple>
                <NButton type="primary" size="small">+ 上传附件</NButton>
              </NUpload>
            </NFormItem>
            <NFormItem v-if="attachmentList.length > 0">
              <NSpace :wrap-item="true">
                <NTag
                  v-for="(f, i) in attachmentList"
                  :key="`${f.url}-${i}`"
                  closable
                  @close="attachmentList.splice(i, 1)"
                >
                  {{ f.name }}
                </NTag>
              </NSpace>
            </NFormItem>
          </NCard>

          <!-- ============ 卡片 8：高级（自定义视图）============ -->
          <NCard title="高级（可选）" size="small" class="section-card">
            <NGrid :cols="2" :x-gap="16">
              <NGridItem>
                <NFormItem label="自定义内容视图">
                  <NInput v-model:value="form.customContentView" placeholder="模板路径" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="视图参数">
                  <NInput
                    v-model:value="form.viewConfig"
                    type="textarea"
                    placeholder='JSON 例：{"showAuthor":true}'
                    :autosize="{ minRows: 2, maxRows: 4 }"
                  />
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- ============ 操作 ============ -->
          <div class="form-actions">
            <NButton @click="router.back()">取消</NButton>
            <NButton @click="onMobilePreview">手机预览</NButton>
            <NButton type="error" :loading="submitting" @click="handleSubmit">
              {{ isEdit ? '保存修改' : '立即发布' }}
            </NButton>
          </div>
        </NForm>
      </div>
    </NSpin>

    <!-- 选择器弹窗 -->
    <AppSelectorModal v-model:visible="showAppSelector" v-model="selectedApps" :limit="20" @confirm="onAppConfirm" />
    <!-- 20260827-关联文章改为多选（对齐旧系统 selectArticle 存 JSON 数组） -->
    <ArticleSelectorModal
      v-model:visible="showArticleSelector"
      v-model="selectedArticles"
      @confirm="onArticleConfirm"
    />
    <!-- 20261015 迁移：可见用户选择器改用 design 版 UserSelector，show(selectedUsers) 回填勾选态 -->
    <UserSelector ref="userSelectorRef" :limit="50" @confirm="handleUserConfirm" />
    <DeptSelectorModal
      v-model:visible="showDeptSelector"
      v-model="selectedDepts"
      :limit="20"
      @confirm="depts => window.$message.success(`已选 ${depts.length} 个部门`)"
    />
    <RoleSelectorModal
      v-model:visible="showRoleSelector"
      v-model="selectedRoles"
      :limit="20"
      @confirm="roles => window.$message.success(`已选 ${roles.length} 个角色`)"
    />
    <!-- 20260827-审批人选择器（评论审批场景，不限数量）；20261015 迁移为 design 版 UserSelector -->
    <UserSelector ref="auditorSelectorRef" :limit="0" @confirm="handleAuditorConfirm" />
  </div>
</template>

<style scoped>
.editor-page {
  width: 100%;
  max-width: none;
  margin: 0;
  padding: 16px 24px;
  box-sizing: border-box;
}

.editor-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 24px 32px;
}

.editor-title {
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 20px;
}

/* 字段下方的灰色提示文字 */
.field-hint {
  margin-top: 4px;
  font-size: 12px;
  color: #999;
  line-height: 1.5;
}

/* 20260826-封面行/管理员（按图布局） */
.cover-label {
  font-weight: 600;
  margin-right: 4px;
}
.cover-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #d9534f;
  margin-left: 2px;
  vertical-align: middle;
}
.cover-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  width: 100%;
}
.cover-radio-group {
  flex: 1;
  min-width: 0;
}
.admin-info {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 12px;
  border-left: 1px dashed #dcdfe6;
  margin-left: 8px;
}
.admin-name {
  font-size: 13px;
  color: #606266;
}
.selected-article-id {
  margin-left: 12px;
  color: #909399;
  font-size: 13px;
}

.column-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.video-preview {
  width: 100%;
  max-height: 300px;
  margin-top: 12px;
  border-radius: 8px;
  background: #000;
}

.whitelist-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 8px;
  width: 100%;
}

.whitelist-item {
  flex: 1;
  min-width: 220px;
}

.whitelist-label {
  font-size: 12px;
  color: #888;
  margin-bottom: 6px;
}

.form-actions {
  display: flex;
  justify-content: flex-start;
  gap: 12px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #ebeef5;
}
</style>
