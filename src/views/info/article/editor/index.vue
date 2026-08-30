<script setup lang="ts">
/**
 * 信息平台 - 文章发布/编辑页
 * 路由：/info/article/editor（新增）、/info/article/editor/:id（编辑）
 * 功能：标题 + 栏目/分类联动 + 富文本正文 + 视频（在线地址/本地上传）+
 *       轮播/审核开关 + 可见范围白名单 + 14 项 CMS 兼容字段（外链/封面/颜色/SEO/权重/推荐位/生效期/自定义视图）；
 *       有 id 走更新，无 id 走发布
 */
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NForm, NFormItem, NInput, NSelect, NInputNumber, NButton,
  NCheckbox, NCheckboxGroup, NRadioGroup, NRadio, NSpin, NUpload, NIcon, NAlert,
  NDatePicker, NTag, NAvatar, NSpace, NModal, NList, NListItem,
  NColorPicker, NGrid, NGridItem, NCard, NDivider, NTabs, NTabPane
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import Ckeditor from '@/components/Ckeditor.vue';
import {
  fetchInfoArticleDetail,
  fetchInfoArticlePage,
  saveInfoArticlePublish,
  saveInfoArticleUpdate
} from '@/service/api/info/article';
import { fetchInfoColumnTree, fetchInfoClassOptions } from '@/service/api/info/column';
import { uploadFile } from '@/service/api/system/personal-setting';
import { fetchGetMenuTreeSelect } from '@/service/api/system/menu';
import { fetchPublishedCarousels } from '@/service/api/carousel';
import {
  AppSelectorModal,
  ArticleSelectorModal,
  UserSelectorModal,
  DeptSelectorModal,
  RoleSelectorModal
} from '@/components/selector';
import type { AppItem, ArticleItem } from '@/components/selector';
import type { InfoColumn, InfoClass, InfoArticleSave } from '@/service/api/info/types';
import { resolveMediaUrl } from '@/utils/info';

defineOptions({ name: 'InfoArticleEditor' });

const route = useRoute();
const router = useRouter();
/** 编辑模式：路由带 :id 则为编辑，否则新增 */
const articleId = computed(() => (route.params.id as string) || '');
const isEdit = computed(() => !!articleId.value);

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
  set: (v: string[]) => { form.value.posid = v.join(','); }
});

/** 当前栏目下可选分类 */
const currentClasses = computed(() =>
  form.value.columnId ? classList.value.filter(c => c.columnId === form.value.columnId) : classList.value
);

/** 本地上传的视频预览地址（第三方嵌入取链接，轮播图无直链） */
const videoPreview = computed(() =>
  resolveMediaUrl(
    form.value.videoUrl ||
    (form.value.newVideoType === '2' ? form.value.newVideoTypeContent : '') ||
    ''
  )
);

/** 本地上传的封面图预览 */
const imagePreview = computed(() => resolveMediaUrl(form.value.image || ''));

// ========== 20260826-基础设置卡片状态（图布局 12 字段配套） ==========

/** 标签 inline 输入：点 +新标签 出输入框，回车提交 */
const tagInputVisible = ref(false);
const tagInputValue = ref('');

/** 标签列表（与 form.tags JSON 双向同步） */
interface TagItem { id: string; name: string }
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
watch(tagInputVisible, async (v) => {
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
watch(() => form.value.coverType, (v) => {
  if (v === 'none') {
    form.value.image = '';
    form.value.coverBgColor = '';
    form.value.coverBgImage = '';
    form.value.coverBgType = '1';
  }
});

/** 应用样式 → 选择应用列表的展示方式 */
const appListVariant = computed<'grid' | 'row' | 'inline'>(() => {
  if (form.value.appType === 'list') return 'row';
  if (form.value.appType === 'circle') return 'inline';
  return 'grid';
});

/** 附件列表（与 form.files JSON 双向同步） */
interface AttachmentItem { name: string; url: string; size?: number; type?: string }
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
  set: (v: string[]) => { form.value.appList = JSON.stringify(v); }
});

/** 真实模块下拉（从菜单树拉，作为文章归属模块） */
const moduleOptions = ref<Array<{ label: string; value: string }>>([]);

/** 选中的应用（AppSelectorModal 用） */
const selectedApps = ref<AppItem[]>([]);
/** 关联文章 */
const selectedArticles = ref<ArticleItem[]>([]);
/** 可看人员/部门/角色（DeptSelectorModal / UserSelectorModal / RoleSelectorModal 用） */
const selectedUsers = ref<Array<{ id: number; name: string; userName?: string }>>([]);
const selectedDepts = ref<Array<{ id: number; name: string }>>([]);
const selectedRoles = ref<Array<{ id: number; roleName?: string; name?: string }>>([]);
/** 审批人（评论审批场景，UserSelectorModal 用） */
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
const showUserSelector = ref(false);
const showDeptSelector = ref(false);
const showRoleSelector = ref(false);
/** 审批人选择器（评论审批场景） */
const showAuditorSelector = ref(false);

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
  if (!json) { target.value = []; return; }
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
    const [columns, classes] = await Promise.all([
      fetchInfoColumnTree(),
      fetchInfoClassOptions()
    ]);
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
    carouselOptions.value = (list || []).map((c) => ({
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
    syncJsonToList<TagItem>(detail.tags, tagList, (r) => ({ id: String(r.id || ''), name: String(r.name || r) }));
    syncJsonToList<AttachmentItem>(detail.files, attachmentList, (r) => ({ name: String(r.name || ''), url: String(r.url || ''), size: r.size, type: r.type }));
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
        ? parsedSelect.map((r) => ({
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
      window.$message.warning(
        form.value.newVideoType === '3' ? '请选择轮播图' : '请填写视频 URL 或上传视频文件'
      );
      return;
    }
  }
  // 构建提交载荷：列表类字段统一序列化为 JSON 后交给后端
  const payload: InfoArticleSave = {
    ...form.value,
    // 20260826-选择器选中的列表同步到 JSON
    tags: syncListToJson<TagItem>(tagList.value, (t) => ({ id: t.id, name: t.name })),
    showCompanyUser: selectedUsers.value.map(u => String(u.id)).join(','),
    showCompanyDept: selectedDepts.value.map(d => String(d.id)).join(','),
    showCompanyRole: selectedRoles.value.map(r => String(r.id)).join(','),
    appList: syncListToJson<AppItem>(selectedApps.value, (a) => ({
      id: a.id, name: a.appName, webIcon: a.webIcon, appName: a.appName
    })),
    files: syncListToJson<AttachmentItem>(attachmentList.value, (f) => ({ name: f.name, url: f.url, size: f.size, type: f.type })),
    // ========== 20260827-二次对齐旧 article_info 字段 ==========
    // 审批人：id 数组 JSON（与旧系统 auditUserList 一致）
    auditUserList: syncListToJson<{ id: number }>(selectedAuditors.value, (a) => ({ id: a.id })),
    // 关联文章多选：JSON 数组（含标题，供详情页聚合展示）
    selectArticle: syncListToJson<ArticleItem>(selectedArticles.value, (a) => ({
      id: a.id, articleTitle: a.articleTitle, userName: a.userName || ''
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
      const result = await saveInfoArticlePublish(payload) as any;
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
    content: form.value.articleContent,    coverType: form.value.coverType,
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
  form.value.newVideoType = v ? (form.value.newVideoType || '1') : '';
  if (!v) form.value.newVideoTypeContent = '';
}

/** 视频类型切换（1本地上传 2第三方嵌入 3轮播图）：清空旧内容避免类型错配 */
function onVideoTypeChange() {
  form.value.newVideoTypeContent = '';
}

/** 视频类型内容联动：本地上传→videoUrl、第三方嵌入→onlineVideo（详情页旧渲染兼容） */
watch(() => form.value.newVideoTypeContent, (v) => {
  if (!v) return;
  if (form.value.newVideoType === '1') form.value.videoUrl = v;
  else if (form.value.newVideoType === '2') form.value.onlineVideo = v;
});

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
    <n-spin :show="loading">
      <div class="editor-card">
        <header class="editor-header">
          <h1 class="editor-title">{{ isEdit ? '编辑文章' : '发布文章' }}</h1>
          <div class="admin-info">
            <n-avatar round size="small" :src="resolveMediaUrl(currentUserPhoto || '')" />
            <span class="admin-name">{{ currentUserName || '当前用户' }}</span>
            <n-tag size="small" type="info">管理员</n-tag>
          </div>
        </header>

        <n-form label-placement="top" size="medium" :show-feedback="false">
          <!-- ============ 卡片 1：封面与归属 ============ -->
          <n-card title="封面与归属" size="small" class="section-card">
            <n-grid :cols="24" :x-gap="16" :y-gap="12" responsive="screen">
              <!-- 封面类型 -->
              <n-grid-item :span="24">
                <n-form-item label="封面类型">
                  <n-radio-group v-model:value="form.coverType">
                    <n-radio value="none">无图</n-radio>
                    <n-radio value="attach">附图</n-radio>
                    <n-radio value="big">大图</n-radio>
                    <n-radio value="three">三图</n-radio>
                    <n-radio value="cover_big">封面大图</n-radio>
                    <n-radio value="title_h">标题横图</n-radio>
                  </n-radio-group>
                  <div v-if="needCoverImage && !form.image" class="field-hint">
                    当前封面类型需要上传封面图（见下方"封面图"字段）
                  </div>
                </n-form-item>
              </n-grid-item>

              <!-- 20260827-评论设置：关闭开关 + 审批人（对齐旧系统评论审批/评论关闭） -->
              <n-grid-item :span="24">
                <n-space align="center" :wrap-item="true">
                  <n-checkbox v-model:checked="form.commentSwitch" :checked-value="'1'" :unchecked-value="'0'">
                    评论关闭
                  </n-checkbox>
                  <span class="field-hint" style="margin: 0">
                    审批人（评论审批场景的审核人，可多选）：
                  </span>
                  <n-avatar
                    v-for="a in selectedAuditors"
                    :key="a.id"
                    round
                    size="small"
                    :src="resolveMediaUrl(a.photo || '')"
                    style="margin-right: 4px"
                  >
                    {{ a.name?.slice(0, 1) }}
                  </n-avatar>
                  <span v-if="selectedAuditors.length === 0" class="field-hint">未选择</span>
                  <n-button size="small" dashed @click="showAuditorSelector = true">
                    + 选择审批人
                  </n-button>
                </n-space>
              </n-grid-item>

              <!-- 模块 / 栏目 / 分类 -->
              <n-grid-item :span="8">
                <n-form-item label="所属模块">
                  <n-select
                    v-model:value="form.moduleId"
                    placeholder="选择模块"
                    :options="moduleOptions"
                    clearable
                  />
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="8">
                <n-form-item label="栏目" required>
                  <n-select
                    v-model:value="form.columnId"
                    placeholder="选择栏目"
                    :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                    clearable
                    @update:value="onColumnChange"
                  />
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="8">
                <n-form-item label="分类">
                  <n-select
                    v-model:value="form.classId"
                    placeholder="选择分类"
                    :options="currentClasses.map(c => ({ label: c.name, value: c.id }))"
                    clearable
                  />
                </n-form-item>
              </n-grid-item>

              <!-- 标签 inline 输入 -->
              <n-grid-item :span="24">
                <n-form-item label="标签">
                  <n-space :wrap-item="true" align="center">
                    <n-tag
                      v-for="(t, i) in tagList"
                      :key="t.id"
                      closable
                      type="info"
                      @close="tagList.splice(tagList.indexOf(t), 1)"
                    >
                      {{ t.name }}
                    </n-tag>
                    <n-input
                      v-if="tagInputVisible"
                      ref="tagInputRef"
                      v-model:value="tagInputValue"
                      placeholder="新标签 回车提交"
                      size="small"
                      style="width: 160px"
                      @blur="onTagInputConfirm"
                      @keyup.enter="onTagInputConfirm"
                    />
                    <n-button v-else size="small" dashed @click="onAddTag">
                      + 新标签
                    </n-button>
                  </n-space>
                </n-form-item>
              </n-grid-item>
            </n-grid>
          </n-card>

          <!-- ============ 卡片 2：标题与正文 ============ -->
          <n-card title="标题与正文" size="small" class="section-card">
            <n-form-item label="文章标题" required>
              <n-input
                v-model:value="form.articleTitle"
                placeholder="请输入文章标题"
                maxlength="200"
                show-count
              />
            </n-form-item>
            <n-form-item label="正文内容" required>
              <Ckeditor v-model="form.articleContent" placeholder="请输入文章正文" />
            </n-form-item>

            <!-- 标题颜色用颜色选择器 -->
            <n-grid :cols="3" :x-gap="16">
              <n-grid-item>
                <n-form-item label="标题颜色">
                  <n-color-picker
                    v-model:value="form.color"
                    :show-alpha="false"
                    :modes="['hex', 'rgb', 'hsl']"
                    placeholder="默认黑色"
                    clearable
                    style="width: 100%"
                  />
                </n-form-item>
              </n-grid-item>
              <n-grid-item>
                <n-form-item label="封面图">
                  <n-input v-model:value="form.image" placeholder="图片URL" />
                </n-form-item>
              </n-grid-item>
              <n-grid-item>
                <n-form-item label="上传封面图">
                  <n-upload :show-file-list="false" accept="image/*" :custom-request="handleImageUpload">
                    <n-button>选择图片</n-button>
                  </n-upload>
                </n-form-item>
              </n-grid-item>
            </n-grid>

            <n-image
              v-if="imagePreview"
              :src="imagePreview"
              width="180"
              style="margin-top: 8px; border-radius: 4px"
              preview-disabled
            />
          </n-card>

          <!-- ============ 卡片 3：扩展设置（外链 / SEO / 推荐位）============ -->
          <n-card title="扩展设置" size="small" class="section-card">
            <n-grid :cols="2" :x-gap="16" :y-gap="12">
              <n-grid-item>
                <n-form-item label="外部链接">
                  <n-input v-model:value="form.link" placeholder="https:// 优先级最高" clearable />
                  <n-alert v-if="form.link" type="warning" :show-icon="false" style="margin-top: 6px">
                    外部链接优先级最高
                  </n-alert>
                </n-form-item>
              </n-grid-item>
              <n-grid-item>
                <n-form-item label="SEO 关键字">
                  <n-input v-model:value="form.keywords" placeholder="多个用逗号分隔" maxlength="255" show-count />
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="2">
                <n-form-item label="描述/摘要">
                  <n-input
                    v-model:value="form.description"
                    type="textarea"
                    placeholder="用于 SEO 摘要与列表预览"
                    :autosize="{ minRows: 2, maxRows: 4 }"
                    maxlength="500"
                    show-count
                  />
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="2">
                <n-form-item label="推荐位">
                  <n-checkbox-group v-model:value="posidArray">
                    <n-space>
                      <n-checkbox v-for="opt in posidOptions" :key="opt.value" :value="opt.value">
                        {{ opt.label }}
                      </n-checkbox>
                    </n-space>
                  </n-checkbox-group>
                </n-form-item>
              </n-grid-item>
            </n-grid>
          </n-card>

          <!-- ============ 卡片 4：置顶 / 应用 / 活动 / 视频 ============ -->
          <n-card title="展示 & 互动" size="small" class="section-card">
            <n-grid :cols="24" :x-gap="16" :y-gap="12">
              <n-grid-item :span="6">
                <n-form-item label="置顶滚动">
                  <n-checkbox v-model:checked="form.isSticky" :checked-value="'1'" :unchecked-value="'0'">
                    启用
                  </n-checkbox>
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="9">
                <n-form-item label="选择应用">
                  <n-button size="small" type="primary" ghost @click="showAppSelector = true">
                    {{ selectedApps.length > 0 ? `已选 ${selectedApps.length} 个` : '选择应用' }}
                  </n-button>
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="9">
                <n-form-item label="应用样式">
                  <n-select
                    v-model:value="form.appType"
                    :options="appTypeOptions"
                    placeholder="选择展示样式"
                    clearable
                  />
                </n-form-item>
              </n-grid-item>

              <!-- 已选应用展示 -->
              <n-grid-item v-if="selectedApps.length > 0" :span="24">
                <n-form-item>
                  <n-space :wrap-item="true">
                    <n-tag
                      v-for="app in selectedApps"
                      :key="String(app.id)"
                      closable
                      type="success"
                      @close="removeSelectedApp(app.id)"
                    >
                      {{ app.appName }}
                    </n-tag>
                  </n-space>
                </n-form-item>
              </n-grid-item>

              <!-- 活动联动 -->
              <n-grid-item :span="24">
                <n-form-item>
                  <n-checkbox v-model:checked="form.activityFlag" :checked-value="'1'" :unchecked-value="'0'">
                    启用活动
                  </n-checkbox>
                  <span v-if="form.activityFlag === '1'" class="field-hint">
                    勾选后下方展开活动表单
                  </span>
                </n-form-item>
              </n-grid-item>

              <template v-if="form.activityFlag === '1'">
                <n-grid-item :span="8">
                  <n-form-item label="活动名称">
                    <n-input v-model:value="form.activityName" placeholder="例：党员座谈" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="活动地点">
                    <n-input v-model:value="form.activityLocation" placeholder="例：党员活动室" />
                  </n-form-item>
                </n-grid-item>
                <!-- 20260827-对齐旧系统：活动表单内的"允许上传作品"开关 -->
                <n-grid-item :span="8">
                  <n-form-item label="允许上传作品">
                    <n-checkbox v-model:checked="form.uploadWorksFlag" :checked-value="'1'" :unchecked-value="'0'">
                      允许
                    </n-checkbox>
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="活动奖励">
                    <n-input v-model:value="form.activityReward" placeholder="例：积分+10" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="活动开始时间">
                    <n-date-picker
                      v-model:formatted-value="form.activityStart"
                      value-format="yyyy-MM-dd HH:mm:ss"
                      type="datetime"
                      placeholder="开始时间"
                      clearable
                      style="width: 100%"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="活动结束时间">
                    <n-date-picker
                      v-model:formatted-value="form.activityEnd"
                      value-format="yyyy-MM-dd HH:mm:ss"
                      type="datetime"
                      placeholder="结束时间"
                      clearable
                      style="width: 100%"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="报名截止">
                    <n-date-picker
                      v-model:formatted-value="form.activityJoinDeadline"
                      value-format="yyyy-MM-dd HH:mm:ss"
                      type="datetime"
                      placeholder="报名截止"
                      clearable
                      style="width: 100%"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="最多参与人数">
                    <n-input-number
                      v-model:value="form.activityMaxJoin"
                      :min="0"
                      :max="9999"
                      placeholder="0=不限"
                      style="width: 100%"
                    />
                  </n-form-item>
                </n-grid-item>
              </template>

              <!-- 视频联动 -->
              <n-grid-item :span="24">
                <n-form-item>
                  <n-checkbox v-model:checked="hasVideo" @update:checked="onVideoToggle">
                    启用视频
                  </n-checkbox>
                </n-form-item>
              </n-grid-item>
              <template v-if="hasVideo">
                <!-- 20260827-视频级联（对齐旧系统）：详情样式 + 选择菜单 + 视频类型 -->
                <n-grid-item :span="8">
                  <n-form-item label="详情样式">
                    <n-select v-model:value="form.layoutStyle" :options="layoutStyleOptions" style="width: 100%" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="选择菜单">
                    <n-select
                      v-model:value="form.selectedMenu"
                      :options="moduleOptions"
                      placeholder="选择视频归属菜单"
                      clearable
                      filterable
                      style="width: 100%"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="8">
                  <n-form-item label="视频类型">
                    <n-select
                      v-model:value="form.newVideoType"
                      :options="videoTypeOptions"
                      @update:value="onVideoTypeChange"
                      style="width: 100%"
                    />
                  </n-form-item>
                </n-grid-item>
                <!-- 内容按类型级联：1本地上传 / 2第三方嵌入 / 3轮播图 -->
                <n-grid-item v-if="form.newVideoType === '1'" :span="12">
                  <n-form-item label="本地上传视频">
                    <n-space>
                      <n-upload :show-file-list="false" accept="video/*" :custom-request="handleVideoUpload">
                        <n-button>选择视频文件</n-button>
                      </n-upload>
                      <n-input
                        v-model:value="form.newVideoTypeContent"
                        placeholder="上传后自动回填URL"
                        clearable
                        style="width: 260px"
                      />
                    </n-space>
                  </n-form-item>
                </n-grid-item>
                <n-grid-item v-else-if="form.newVideoType === '2'" :span="12">
                  <n-form-item label="第三方嵌入链接">
                    <n-input v-model:value="form.newVideoTypeContent" placeholder="https:// 视频播放页或直链" clearable />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item v-else-if="form.newVideoType === '3'" :span="12">
                  <n-form-item label="选择轮播图">
                    <n-select
                      v-model:value="form.newVideoTypeContent"
                      :options="carouselOptions"
                      placeholder="选择已发布轮播"
                      clearable
                      filterable
                      style="width: 100%"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="6">
                  <n-form-item label="视频时长（秒）">
                    <n-input-number v-model:value="form.videoDuration" :min="0" :max="99999" style="width: 100%" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="6">
                  <n-form-item label="视频封面">
                    <n-input v-model:value="form.videoCover" placeholder="封面图URL" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item :span="12">
                  <n-form-item label="视频简介">
                    <n-input v-model:value="form.videoIntro" placeholder="用于视频卡片展示" maxlength="200" show-count />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item v-if="videoPreview" :span="24">
                  <video :src="videoPreview" controls style="max-width: 360px; max-height: 200px; border-radius: 4px" />
                </n-grid-item>
              </template>
            </n-grid>
          </n-card>

          <!-- ============ 卡片 5：发布范围与权限 ============ -->
          <n-card title="发布范围与权限" size="small" class="section-card">
            <n-grid :cols="24" :x-gap="16" :y-gap="12">
              <n-grid-item :span="6">
                <n-form-item label="需要审核">
                  <n-radio-group v-model:value="form.needAudit">
                    <n-radio value="1">需要</n-radio>
                    <n-radio value="0">免审</n-radio>
                  </n-radio-group>
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="6">
                <n-form-item label="首页轮播">
                  <n-checkbox v-model:checked="form.bannerFlag" :checked-value="'1'" :unchecked-value="'0'">
                    推荐到轮播
                  </n-checkbox>
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="6">
                <n-form-item label="权重">
                  <n-input-number v-model:value="form.weight" :min="0" :max="9999" style="width: 100%" />
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="6">
                <n-form-item label="权重期限">
                  <n-date-picker
                    v-model:formatted-value="form.weightDate"
                    value-format="yyyy-MM-dd HH:mm:ss"
                    type="datetime"
                    placeholder="自动失效时间"
                    clearable
                    style="width: 100%"
                  />
                </n-form-item>
              </n-grid-item>

              <n-grid-item :span="8">
                <n-form-item label="生效开始">
                  <n-date-picker
                    v-model:formatted-value="form.beginDate"
                    value-format="yyyy-MM-dd HH:mm:ss"
                    type="datetime"
                    clearable
                    style="width: 100%"
                  />
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="8">
                <n-form-item label="生效结束">
                  <n-date-picker
                    v-model:formatted-value="form.endDate"
                    value-format="yyyy-MM-dd HH:mm:ss"
                    type="datetime"
                    clearable
                    style="width: 100%"
                  />
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="8">
                <n-form-item label="发布范围">
                  <n-select
                    v-model:value="form.releaseScope"
                    :options="releaseScopeOptions"
                    placeholder="全部/部门/角色/用户"
                    clearable
                  />
                </n-form-item>
              </n-grid-item>

              <!-- 三种选择器按钮 -->
              <n-grid-item :span="8">
                <n-form-item label="可见用户">
                  <n-button size="small" @click="showUserSelector = true">
                    {{ selectedUsers.length > 0 ? `已选 ${selectedUsers.length} 人` : '选择用户' }}
                  </n-button>
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="8">
                <n-form-item label="可见部门">
                  <n-button size="small" @click="showDeptSelector = true">
                    {{ selectedDepts.length > 0 ? `已选 ${selectedDepts.length} 部门` : '选择部门' }}
                  </n-button>
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="8">
                <n-form-item label="可见角色">
                  <n-button size="small" @click="showRoleSelector = true">
                    {{ selectedRoles.length > 0 ? `已选 ${selectedRoles.length} 角色` : '选择角色' }}
                  </n-button>
                </n-form-item>
              </n-grid-item>

              <!-- 已选展示 -->
              <n-grid-item v-if="selectedUsers.length > 0" :span="24">
                <n-form-item label="已选用户">
                  <n-space :wrap-item="true">
                    <n-tag
                      v-for="u in selectedUsers"
                      :key="u.id"
                      closable
                      type="info"
                      @close="removeSelectedUser(u.id)"
                    >
                      {{ u.nickName || u.userName || u.name }}
                    </n-tag>
                  </n-space>
                </n-form-item>
              </n-grid-item>
              <n-grid-item v-if="selectedDepts.length > 0" :span="24">
                <n-form-item label="已选部门">
                  <n-space :wrap-item="true">
                    <n-tag
                      v-for="d in selectedDepts"
                      :key="d.id"
                      closable
                      type="info"
                      @close="removeSelectedDept(d.id)"
                    >
                      {{ d.deptName || d.name }}
                    </n-tag>
                  </n-space>
                </n-form-item>
              </n-grid-item>
              <n-grid-item v-if="selectedRoles.length > 0" :span="24">
                <n-form-item label="已选角色">
                  <n-space :wrap-item="true">
                    <n-tag
                      v-for="r in selectedRoles"
                      :key="r.id"
                      closable
                      type="info"
                      @close="removeSelectedRole(r.id)"
                    >
                      {{ r.roleName || r.name }}
                    </n-tag>
                  </n-space>
                </n-form-item>
              </n-grid-item>
            </n-grid>
          </n-card>

          <!-- ============ 卡片 6：专题关联 ============ -->
          <n-card title="专题关联" size="small" class="section-card">
            <n-grid :cols="24" :x-gap="16" :y-gap="12">
              <n-grid-item :span="6">
                <n-form-item label="封面背景">
                  <n-radio-group v-model:value="form.coverBgType">
                    <n-radio value="1">颜色</n-radio>
                    <n-radio value="2">图片</n-radio>
                  </n-radio-group>
                </n-form-item>
              </n-grid-item>
              <n-grid-item v-if="form.coverBgType === '1'" :span="9">
                <n-form-item label="背景颜色">
                  <n-space align="center" :wrap-item="true">
                    <n-checkbox v-model:checked="coverGradientOn">渐变</n-checkbox>
                    <!-- 20260827-渐变模式：角度 + 起止色合成 linear-gradient 写入 coverBgColor（对齐旧系统颜色设置） -->
                    <template v-if="coverGradientOn">
                      <n-input-number
                        v-model:value="coverGradientAngle"
                        :min="0"
                        :max="360"
                        size="small"
                        style="width: 80px"
                      />
                      <span class="field-hint" style="margin: 0">°</span>
                      <n-color-picker v-model:value="coverGradientStart" :show-alpha="false" size="small" style="width: 120px" />
                      <n-color-picker v-model:value="coverGradientEnd" :show-alpha="false" size="small" style="width: 120px" />
                    </template>
                    <n-color-picker
                      v-else
                      v-model:value="form.coverBgColor"
                      :show-alpha="false"
                      placeholder="选择背景色"
                      style="width: 160px"
                    />
                  </n-space>
                </n-form-item>
              </n-grid-item>
              <n-grid-item v-else :span="9">
                <n-form-item label="背景图片">
                  <n-upload :show-file-list="false" accept="image/*" :custom-request="handleCoverBgUpload">
                    <n-button>上传背景图</n-button>
                  </n-upload>
                </n-form-item>
              </n-grid-item>
              <n-grid-item :span="9">
                <n-form-item label="关联文章">
                  <n-button type="error" ghost size="small" @click="showArticleSelector = true">
                    {{ selectedArticles.length > 0 ? `已选 ${selectedArticles.length}` : '选择文章' }}
                  </n-button>
                </n-form-item>
              </n-grid-item>

              <n-grid-item v-if="selectedArticles.length > 0" :span="24">
                <n-form-item label="已选文章">
                  <n-space :wrap-item="true">
                    <n-tag
                      v-for="a in selectedArticles"
                      :key="String(a.id)"
                      closable
                      @close="removeSelectedArticle(a.id)"
                    >
                      {{ a.articleTitle }}
                    </n-tag>
                  </n-space>
                </n-form-item>
              </n-grid-item>
            </n-grid>
          </n-card>

          <!-- ============ 卡片 7：附件 ============ -->
          <n-card title="附件" size="small" class="section-card">
            <n-form-item>
              <n-upload :show-file-list="false" :custom-request="handleAttachmentUpload" multiple>
                <n-button type="primary" size="small">+ 上传附件</n-button>
              </n-upload>
            </n-form-item>
            <n-form-item v-if="attachmentList.length > 0">
              <n-space :wrap-item="true">
                <n-tag
                  v-for="(f, i) in attachmentList"
                  :key="`${f.url}-${i}`"
                  closable
                  @close="attachmentList.splice(i, 1)"
                >
                  {{ f.name }}
                </n-tag>
              </n-space>
            </n-form-item>
          </n-card>

          <!-- ============ 卡片 8：高级（自定义视图）============ -->
          <n-card title="高级（可选）" size="small" class="section-card">
            <n-grid :cols="2" :x-gap="16">
              <n-grid-item>
                <n-form-item label="自定义内容视图">
                  <n-input v-model:value="form.customContentView" placeholder="模板路径" />
                </n-form-item>
              </n-grid-item>
              <n-grid-item>
                <n-form-item label="视图参数">
                  <n-input
                    v-model:value="form.viewConfig"
                    type="textarea"
                    placeholder='JSON 例：{"showAuthor":true}'
                    :autosize="{ minRows: 2, maxRows: 4 }"
                  />
                </n-form-item>
              </n-grid-item>
            </n-grid>
          </n-card>

          <!-- ============ 操作 ============ -->
          <div class="form-actions">
            <n-button @click="router.back()">取消</n-button>
            <n-button @click="onMobilePreview">手机预览</n-button>
            <n-button type="error" :loading="submitting" @click="handleSubmit">
              {{ isEdit ? '保存修改' : '立即发布' }}
            </n-button>
          </div>
        </n-form>
      </div>
    </n-spin>

    <!-- 选择器弹窗 -->
    <AppSelectorModal
      v-model:visible="showAppSelector"
      v-model="selectedApps"
      :limit="20"
      @confirm="onAppConfirm"
    />
    <!-- 20260827-关联文章改为多选（对齐旧系统 selectArticle 存 JSON 数组） -->
    <ArticleSelectorModal
      v-model:visible="showArticleSelector"
      v-model="selectedArticles"
      @confirm="onArticleConfirm"
    />
    <UserSelectorModal
      v-model:visible="showUserSelector"
      v-model="selectedUsers"
      :limit="50"
      @confirm="(users) => window.$message.success(`已选 ${users.length} 名用户`)"
    />
    <DeptSelectorModal
      v-model:visible="showDeptSelector"
      v-model="selectedDepts"
      :limit="20"
      @confirm="(depts) => window.$message.success(`已选 ${depts.length} 个部门`)"
    />
    <RoleSelectorModal
      v-model:visible="showRoleSelector"
      v-model="selectedRoles"
      :limit="20"
      @confirm="(roles) => window.$message.success(`已选 ${roles.length} 个角色`)"
    />
    <!-- 20260827-审批人选择器（评论审批场景，不限数量） -->
    <UserSelectorModal
      v-model:visible="showAuditorSelector"
      v-model="selectedAuditors"
      :limit="0"
      @confirm="(users) => window.$message.success(`已选 ${users.length} 名审批人`)"
    />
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