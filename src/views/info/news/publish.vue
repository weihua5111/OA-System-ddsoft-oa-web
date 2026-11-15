<script setup lang="ts">
/**
 * 信息平台 - 新建新闻（发布表单）
 * 20261104-按设计稿实现，字段对齐后端 InfoArticleSaveDTO
 * 依赖：saveInfoArticlePublish（新建）、saveInfoArticleUpdate（编辑）、loadPublishableColumns（配置驱动的栏目/子栏目）
 * 约束：发布人由后端 LoginHelper 自动取，前端不传；必填 articleTitle + articleContent
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NColorPicker,
  NDatePicker,
  NDynamicTags,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { fetchInfoArticleDetail, saveInfoArticlePublish, saveInfoArticleUpdate } from '@/service/api/info/article';
import { flattenColumnClasses, loadPublishableColumns } from '@/service/api/info/publishColumns';
import { fetchInfoSpecialList } from '@/service/api/info/special';
import type { InfoArticleSave, InfoClass, InfoSpecial } from '@/service/api/info/types';
import { uploadFile } from '@/service/api/system/personal-setting';
import { fetchGetUserListByIds } from '@/service/api/system/user';
import { fetchGetDeptListAll } from '@/service/api/system/dept';
import { fetchGetAllRoleList } from '@/service/api/system/role';
import { request } from '@/service/request';
import { fetchAllCarousels } from '@/service/api/carousel';
import type { CarouselDetail } from '@/service/api/carousel';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import { requestErrorText, settleRequest } from '@/utils/info';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { DeptItem, RoleItem } from '@/components/selector';
import { DeptSelectorModal, RoleSelectorModal } from '@/components/selector';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';

/**
 * 两种使用方式：
 * 1. 弹框（views/info/news/list.vue）：v-model:visible 控制显隐，articleId 指定编辑对象，成功后 @success；
 * 2. 路由页（/info/news/publish，门户首页「发布信息」按钮跳这里）：父组件不传 visible，
 *    编辑对象取 route.query.id，关闭或保存成功后退回上一页。
 * visible 缺省（undefined）就是「路由页模式」的信号——不能给它默认成 false，否则页面渲染出一个关着的弹框，
 * 表现为「点发布跳过来是空白」。
 */
interface Props {
  visible?: boolean;
  articleId?: string | number | null;
}

const props = withDefaults(defineProps<Props>(), { visible: undefined, articleId: null });

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  /**
   * 保存成功，携带文章 ID。
   * 20261108-chenweihua：超级表单实例的「信息」tab 只能在原表单保存成功后
   * 才知道业务 ID，再拿它去补挂实例关联，所以成功事件必须带上这个 ID。
   */
  (e: 'success', articleId: string): void;
}>();

/** 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到 */
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_news_publish），不能用 PascalCase
defineOptions({ name: 'info_news_publish' });

const route = useRoute();
const router = useRouter();

/** 路由页模式：没有外部传入的 visible，自己持有显隐 */
const isStandalone = computed(() => props.visible === undefined);
const standaloneVisible = ref(true);

/** 弹框显隐的双向出口：路由页模式改本地状态，弹框模式透传给父组件 */
const modalVisible = computed(() => (isStandalone.value ? standaloneVisible.value : props.visible === true));

function setModalVisible(val: boolean) {
  if (isStandalone.value) {
    standaloneVisible.value = val;
    return;
  }
  emit('update:visible', val);
}

/** 关闭弹框：弹框模式由父组件负责，路由页模式直接退回上一页，否则会停在一片空白上 */
function closeModal() {
  setModalVisible(false);
  if (isStandalone.value) {
    router.back();
  }
}

/** 编辑目标：弹框模式只认 props.articleId，路由页模式只认 ?id=，两者不能互相串（列表页 URL 上可能带别的 query） */
const editingId = computed(() => {
  if (isStandalone.value) return String(route.query.id ?? '');
  return props.articleId === null || props.articleId === undefined ? '' : String(props.articleId);
});

const message = useMessage();

/** 20261104-chenweihua-权限门控：仅 admin/superadmin 可「直接发布」，其余账号强制「待审核」（单选禁用实现） */
const auth = useAuth();
const authStore = useAuthStore();
const isAdmin = computed(() => auth.hasRole(['admin', 'superadmin']));
/** 预览里的发布人：后端 publish 取的就是 LoginHelper.getNickName()，这里用同一个来源 */
const publisherName = computed(() => authStore.userInfo.user?.nickName || '');

/** 栏目下拉选项（一级栏目） */
const columnOptions = ref<{ label: string; value: string }[]>([]);
/** 分类原始列表（新闻类型的级联数据源，按所选栏目过滤） */
const classOptions = ref<InfoClass[]>([]);

/**
 * 表单默认值（字段名与后端 InfoArticleSaveDTO 1:1 对齐）。
 * 新建与「重置」共用同一份：原先重置对象里漏了近 20 个键，重置后这些字段变成 undefined，
 * 提交时既丢默认值，又让「新建」发出的载荷和首次挂载时不一样。
 */
const FORM_DEFAULTS: InfoArticleSave = {
  articleTitle: '',
  articleContent: '',
  moduleId: undefined,
  columnId: undefined,
  classId: undefined,
  image: '',
  videoType: undefined,
  onlineVideo: '',
  videoUrl: '',
  newVideoType: '0',
  newVideoTypeContent: '',
  videoCover: '',
  videoDuration: undefined,
  videoIntro: '',
  needAudit: '1',
  bannerFlag: '0',
  isSticky: '0',
  auditUserList: '',
  releaseScope: 'public',
  showCompanyUser: '',
  showCompanyDept: '',
  showCompanyRole: '',
  link: '',
  color: '',
  keywords: '',
  description: '',
  weight: 0,
  weightDate: undefined,
  posid: '',
  beginDate: undefined,
  endDate: undefined,
  coverType: 'none',
  tags: '',
  appList: '',
  appType: '',
  activityFlag: '0',
  coverBgType: '1',
  coverBgColor: '',
  coverBgImage: '',
  selectArticle: '',
  files: '',
  activityName: '',
  activityLocation: '',
  activityStart: '',
  activityEnd: '',
  activityReward: '',
  activityMaxJoin: undefined,
  activityJoinDeadline: '',
  commentSwitch: '0',
  uploadWorksFlag: '0',
  layoutStyle: '样式1',
  selectedMenu: '',
  special: '',
  catalogue: '',
  classIfCation: '',
  customContentView: '',
  viewConfig: ''
};

const form = ref<InfoArticleSave>({ ...FORM_DEFAULTS });

/**
 * 标签：后端 info_article.tags 存 JSON 数组 [{id,name}]，id 是旧编辑器生成的随机串、没有业务含义，
 * 所以界面按字符串数组维护，提交时再补 id，避免让运营手写 JSON。
 */
const tagNames = ref<string[]>([]);

/** tags 既可能是合法 JSON 数组，也可能是历史脏数据；解析失败按「无标签」处理，不能拖垮整个回显 */
function parseTagNames(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [
      ...new Set(
        parsed
          .map(item => (typeof item === 'string' ? item : String((item as { name?: string })?.name ?? '')))
          .map(name => name.trim())
          .filter(Boolean)
      )
    ];
  } catch {
    return [];
  }
}

/** [{id,name}] —— 与旧编辑器写入口径保持一致 */
function toTagsJson(names: string[]): string {
  if (!names.length) return '';
  return JSON.stringify(names.map((name, i) => ({ id: `tag-${i + 1}`, name })));
}

/** 所属专题下拉（专题管理里已建好的专题，文章归入后专题页才能聚合到它） */
const specialOptions = ref<{ label: string; value: string }[]>([]);

async function loadSpecials() {
  try {
    const { data } = await fetchInfoSpecialList();
    specialOptions.value = (data || []).map((item: InfoSpecial) => ({
      label: item.specialName || item.title || item.id,
      value: item.id
    }));
  } catch {
    specialOptions.value = [];
  }
}

/** 富文本内容 */
const content = ref('');

/** 字数统计 */
const wordCount = computed(() => {
  const text = content.value.replace(/<[^>]+>/g, '');
  return text.length;
});

/** 发布范围选项 */
const scopeOptions = [
  { label: '所有人', value: 'public' },
  { label: '本组织', value: 'dept' },
  { label: '自定义', value: 'role' }
];

/** 职位字典数据接口 */
interface DictItem {
  dictValue: string;
  dictLabel: string;
}

/** 用户选择器返回项 */
interface UserItem {
  id: string | number;
  name: string;
  nickName?: string;
  photo?: string;
}

/** 自定义范围选择器状态 */
const selectedUsers = ref<UserItem[]>([]);
const userSelectorRef = ref<InstanceType<typeof UserSelector>>();
const selectedDepts = ref<DeptItem[]>([]);
const showDeptSelector = ref(false);
const selectedRoles = ref<RoleItem[]>([]);
const showRoleSelector = ref(false);
const positionOptions = ref<{ label: string; value: string }[]>([]);
const selectedPositions = ref<string[]>([]);

function onUserConfirm(users: UserItem[]) {
  selectedUsers.value = users;
  form.value.showCompanyUser = users.map(u => u.id).join(',');
}

/** 20261104-chenweihua-待审核时指定审核人员（后端字段 auditUserList，逗号分隔用户ID），不允许选自己 */
const selectedAuditUsers = ref<UserItem[]>([]);
const auditUserSelectorRef = ref<InstanceType<typeof UserSelector>>();

function onAuditUserConfirm(users: UserItem[]) {
  const currentUserId = authStore.userInfo.user?.userId;
  const filtered = users.filter(u => String(u.id) !== String(currentUserId));
  if (filtered.length !== users.length) message.warning('审核人员不能选择自己');
  selectedAuditUsers.value = filtered;
  form.value.auditUserList = filtered.map(u => u.id).join(',');
}

function removeAuditUser(id: string | number) {
  selectedAuditUsers.value = selectedAuditUsers.value.filter(i => i.id !== id);
  form.value.auditUserList = selectedAuditUsers.value.map(u => u.id).join(',');
}

function onDeptConfirm(depts: DeptItem[]) {
  selectedDepts.value = depts;
  form.value.showCompanyDept = depts.map(d => d.id).join(',');
}

function onRoleConfirm(roles: RoleItem[]) {
  selectedRoles.value = roles;
  form.value.showCompanyRole = roles.map(r => r.id).join(',');
}

/**
 * 移除已选人员/部门/角色。
 * 模板里原先写成 `@close="selectedX = selectedX.filter(i => i.id !== x.id)"`，
 * 内联箭头函数的参数在模板类型检查里被判为隐式 any，统一收敛到方法里。
 */
function removeUser(id: string | number) {
  selectedUsers.value = selectedUsers.value.filter(u => String(u.id) !== String(id));
  form.value.showCompanyUser = selectedUsers.value.map(u => u.id).join(',');
}

function removeDept(id: string | number) {
  selectedDepts.value = selectedDepts.value.filter(d => String(d.id) !== String(id));
  form.value.showCompanyDept = selectedDepts.value.map(d => d.id).join(',');
}

function removeRole(id: string | number) {
  selectedRoles.value = selectedRoles.value.filter(r => String(r.id) !== String(id));
  form.value.showCompanyRole = selectedRoles.value.map(r => r.id).join(',');
}

async function loadPositions() {
  try {
    const { data } = await request<DictItem[]>({
      url: '/system/dict/data/type/sys_user_position',
      method: 'get'
    });
    positionOptions.value = (data || []).map(d => ({ label: d.dictLabel, value: d.dictValue }));
  } catch {
    positionOptions.value = [];
  }
}

/**
 * 栏目/新闻类型下拉：数据一律来自信息系统配置的【新建文章栏目配置】。
 * 见 loadPublishableColumns —— 里面存的是应用分类（业务类型=信息）的栏目与子栏目。
 */
async function loadColumns() {
  const columns = await loadPublishableColumns();
  columnOptions.value = columns.map(c => ({ label: c.name || c.title || '', value: c.id }));
  classOptions.value = flattenColumnClasses(columns);
}

/** 分类下拉（根据选中栏目过滤，作为「新闻类型」选项） */
const filteredClassOptions = computed(() => {
  if (!form.value.columnId) return [];
  return (classOptions.value || [])
    .filter(c => c.columnId === form.value.columnId)
    .map(c => ({ label: c.name || c.title || '', value: c.id }));
});

/**
 * 回显标记：下面两个联动 watch 是为「手动切换」设计的（换栏目清新闻类型、换视频类型清内容），
 * 编辑回显是批量赋值，不挡住就会把刚回填的下游字段又抹成空 —— 表现正是「编辑时好多字段的值没有了」。
 */
let echoing = false;

/** 20261104-chenweihua-切换栏目时清空新闻类型，防止跨栏目的分类ID残留 */
watch(
  () => form.value.columnId,
  () => {
    if (echoing) return;
    form.value.classId = undefined;
  }
);

/** 封面图上传 */
async function handleCoverUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    if (info?.fileHref) {
      form.value.image = info.fileHref;
      message.success('封面图上传成功');
    }
  } catch {
    message.error('封面图上传失败');
  }
}

/** 20261104-chenweihua-轮播图选项（与门户 /portal/portal/carousel 同源：status=1 的启用轮播图） */
const carouselOptions = ref<{ label: string; value: string }[]>([]);

async function loadCarousels() {
  try {
    const list: CarouselDetail[] = await fetchAllCarousels({ status: 1 });
    carouselOptions.value = (list || []).map(c => ({ label: c.title || '', value: String(c.id) }));
  } catch {
    carouselOptions.value = [];
  }
}

/** 20261104-chenweihua-切换视频类型时清空内容，防止本地URL/嵌入代码/轮播图ID互相串数据 */
watch(
  () => form.value.newVideoType,
  () => {
    if (echoing) return;
    form.value.newVideoTypeContent = '';
  }
);

/** 20261104-chenweihua-视频本地上传：复用统一附件服务，fileHref 写入 newVideoTypeContent */
async function handleVideoUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    if (info?.fileHref) {
      form.value.newVideoTypeContent = info.fileHref;
      message.success('视频上传成功');
    }
  } catch {
    message.error('视频上传失败');
  }
}

/** 20261104-chenweihua-颜色选择器清空时回调为 null，统一归一化为空串（默认颜色） */
function onColorChange(v: string | null) {
  form.value.color = v || '';
}

/** 20261104-chenweihua-活动时间用独立 ref 绑时间戳：NDatePicker 的 value 只接受 number/null，
 *  直接绑后端字符串字段（初始值 ''）会使其内部解析异常、整个组件渲染空白；提交前再转字符串 */
const activityStartTs = ref<number | null>(null);
const activityEndTs = ref<number | null>(null);
const activityJoinDeadlineTs = ref<number | null>(null);

/**
 * 生效开始/结束时间同样用独立 ref 存时间戳。
 * 后端 beginDate/endDate 是 LocalDateTime（Jackson 按 'yyyy-MM-dd HH:mm:ss' 序列化），
 * 字符串直接喂给 NDatePicker 会让它内部解析异常、该表单项整个渲染不出来。
 */
const beginDateTs = ref<number | null>(null);
const endDateTs = ref<number | null>(null);

/** 时间戳转后端要求的 'YYYY-MM-DD HH:mm:ss' 字符串，空值返回空串 */
function tsToStr(ts: number | null): string {
  if (!ts) return '';
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 后端日期字符串转时间戳；解析失败返回 null（不抛错，避免回显整页崩） */
function strToTs(str?: string | null): number | null {
  if (!str) return null;
  const t = new Date(str.replace(' ', 'T')).getTime();
  return Number.isNaN(t) ? null : t;
}

/** 20261104-chenweihua-视频封面图上传：与新闻封面同一附件通道，fileHref 写入 videoCover */
async function handleVideoCoverUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    if (info?.fileHref) {
      form.value.videoCover = info.fileHref;
      message.success('视频封面图上传成功');
    }
  } catch {
    message.error('视频封面图上传失败');
  }
}

/** 数字型字段的输入处理：NInputNumber 的 value 是 number|null，表单里存 number|undefined */
function handleWeightInput(value: number | null) {
  form.value.weight = value ?? undefined;
}

function handleVideoDurationInput(value: number | null) {
  form.value.videoDuration = value ?? undefined;
}

function handleActivityMaxJoinInput(value: number | null) {
  form.value.activityMaxJoin = value ?? undefined;
}

/** 提交：新建走 /publish，编辑走 /update（同一篇文章必须留在同一个 article_id 上） */
async function handlePublish() {
  if (!form.value.articleTitle?.trim()) {
    message.warning('请输入新闻标题');
    return;
  }
  if (!content.value?.trim()) {
    message.warning('请输入新闻内容');
    return;
  }
  // 栏目必填：配置外的 column_id 在门户导航/栏目角标/统计三处都匹配不上，文章等于发布即失踪
  if (!form.value.columnId) {
    message.warning('请选择发布栏目');
    return;
  }
  form.value.articleContent = content.value;
  form.value.tags = toTagsJson(tagNames.value);
  form.value.beginDate = tsToStr(beginDateTs.value);
  form.value.endDate = tsToStr(endDateTs.value);
  form.value.activityStart = tsToStr(activityStartTs.value);
  form.value.activityEnd = tsToStr(activityEndTs.value);
  form.value.activityJoinDeadline = tsToStr(activityJoinDeadlineTs.value);
  // 以 editingId 为准而不是 form.id：取消编辑后再点「新建」，表单里残留的 id 会把新文章误当成编辑
  const submitId = editingId.value;
  if (submitId) {
    form.value.id = submitId;
  }
  try {
    // 20261108-chenweihua：新建与编辑分开取返回值 —— 编辑接口不返回 ID（ID 就是当前编辑对象），
    // 只有新建才拿得到新文章 ID，而调用方（实例 tab）需要它去补挂实例关联。
    let savedId = '';
    if (submitId) {
      const { error } = await saveInfoArticleUpdate(form.value);
      if (error) return;
      savedId = submitId;
    } else {
      const { data, error } = await saveInfoArticlePublish(form.value);
      if (error) return;
      savedId = String(data ?? '');
    }
    message.success(submitId ? '保存成功' : '发布成功');
    handleReset();
    emit('success', savedId);
    closeModal();
  } catch {
    message.error(submitId ? '保存失败' : '发布失败');
  }
}

function handleReset() {
  form.value = { ...FORM_DEFAULTS };
  content.value = '';
  tagNames.value = [];
  beginDateTs.value = null;
  endDateTs.value = null;
  activityStartTs.value = null;
  activityEndTs.value = null;
  activityJoinDeadlineTs.value = null;
  selectedUsers.value = [];
  selectedAuditUsers.value = [];
  selectedDepts.value = [];
  selectedRoles.value = [];
  selectedPositions.value = [];
}

/** 预览弹窗 */
const showPreview = ref(false);
function handlePreview() {
  showPreview.value = true;
}

onMounted(() => {
  loadColumns();
  loadPositions();
  loadCarousels();
  loadSpecials();
});

/** 每次真正打开时回显：弹框模式由 visible 翻转触发，路由页模式首帧即打开，用 immediate 覆盖 */
watch(
  modalVisible,
  async val => {
    if (!val) return;
    if (editingId.value) {
      await loadArticleDetail(editingId.value);
      return;
    }
    // 从「编辑」切回「新建」时要把上一次的回显清掉，否则旧文章字段会跟着提交成新文章
    handleReset();
  },
  { immediate: true }
);

/**
 * 后端全局把数字序列化成字符串（JacksonConfig 的 NumberAsStringSerializer），
 * 而 NInputNumber 的 value 只认数字（空值用 undefined 表示），直接塞字符串会显示成空。
 */
function toNum(value: unknown, fallback?: number): number | undefined {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isNaN(n) ? fallback : n;
}

/** 逗号分隔 id 串 → 去空、去重的字符串数组 */
function splitIds(value?: string | null): string[] {
  if (!value) return [];
  return [
    ...new Set(
      String(value)
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
    )
  ];
}

/**
 * 可见人员/部门/角色 + 指定审核人的回显。
 * 库里存的是逗号分隔 id，标签要显示姓名/名称，所以按 id 回查一次；
 * 查不到（用户已注销、部门已撤）就退回用 id 当显示名 —— 至少选择结果本身不会丢，
 * 否则保存时这些串会被空数组覆盖回去。
 */
async function restoreScopeLabels(data: any) {
  const userIds = splitIds(data.showCompanyUser);
  const auditIds = splitIds(data.auditUserList);
  const deptIds = splitIds(data.showCompanyDept);
  const roleIds = splitIds(data.showCompanyRole);

  const userMap = new Map<string, UserItem>();
  if (userIds.length || auditIds.length) {
    try {
      const { data: users } = await fetchGetUserListByIds([...new Set([...userIds, ...auditIds])]);
      (users || []).forEach((u: any) => {
        const id = String(u.userId ?? u.id);
        userMap.set(id, { id, name: u.nickName || u.userName || id, nickName: u.nickName, photo: u.photo });
      });
    } catch (e) {
      console.error('回显可见人员失败', e);
    }
  }
  selectedUsers.value = userIds.map(id => userMap.get(id) || { id, name: id });
  selectedAuditUsers.value = auditIds.map(id => userMap.get(id) || { id, name: id });

  if (deptIds.length) {
    try {
      const { data: depts } = await fetchGetDeptListAll();
      const map = new Map<string, any>((depts || []).map((d: any) => [String(d.deptId ?? d.id), d]));
      selectedDepts.value = deptIds.map(id => {
        const d = map.get(id);
        const name = d?.deptName || d?.name || id;
        return { id, key: id, name, title: name } as DeptItem;
      });
    } catch (e) {
      console.error('回显可见部门失败', e);
      selectedDepts.value = deptIds.map(id => ({ id, key: id, name: id, title: id }) as DeptItem);
    }
  } else {
    selectedDepts.value = [];
  }

  if (roleIds.length) {
    try {
      const { data: roles } = await fetchGetAllRoleList();
      const map = new Map<string, any>((roles || []).map((r: any) => [String(r.roleId ?? r.id), r]));
      selectedRoles.value = roleIds.map(id => {
        const r = map.get(id);
        // 查不到名称时退化成 ID 本身，配合下面的提示说明原因，不能让标签显示成空白
        return { id: Number(id), roleId: Number(id), roleName: r?.roleName || r?.name || id };
      });
    } catch (error) {
      message.error(requestErrorText(error, '可见角色名称加载失败，暂以角色 ID 显示'));
      selectedRoles.value = roleIds.map(id => ({ id: Number(id), roleId: Number(id), roleName: id }));
    }
  } else {
    selectedRoles.value = [];
  }
}

/**
 * 加载文章详情（编辑模式）：把表单里每个控件绑到的字段都回填一遍。
 * 之前只赋了 8 个字段，其余控件（发布范围、审核人、视频、活动、扩展设置等）一打开就是默认值，
 * 用户点保存又会把这些默认值整条覆盖回文章 —— 表现为「编辑时好多字段的值没有了」。
 */
async function loadArticleDetail(id: string | number) {
  try {
    const result = await settleRequest(() => fetchInfoArticleDetail(String(id)));
    // 失败/空返回都不能继续回填：以前的 `res?.data || res` 在失败时会拿到响应包装对象，
    // 把五十多个字段全刷成默认值，用户点保存等于用空表单覆盖掉那篇文章。
    const data: any = result.ok ? result.data : null;
    if (!data) {
      message.error(result.ok ? '文章详情为空，已停止回填' : requestErrorText(result.error, '文章详情加载失败'));
      return;
    }
    echoing = true;
    form.value = {
      ...form.value,
      articleTitle: data.articleTitle || '',
      articleContent: data.articleContent || '',
      moduleId: data.moduleId ?? undefined,
      columnId: data.columnId ?? undefined,
      classId: data.classId ?? undefined,
      image: data.image || '',
      videoType: data.videoType ?? undefined,
      onlineVideo: data.onlineVideo || '',
      videoUrl: data.videoUrl || '',
      newVideoType: data.newVideoType || '0',
      newVideoTypeContent: data.newVideoTypeContent || '',
      videoCover: data.videoCover || '',
      videoDuration: toNum(data.videoDuration),
      videoIntro: data.videoIntro || '',
      needAudit: data.needAudit || '1',
      bannerFlag: data.bannerFlag || '0',
      // 置顶走 isSticky；VO 里另有一个 topFlag 是管理端「置顶」，两者不同义，不能混用
      isSticky: data.isSticky || '0',
      auditUserList: data.auditUserList || '',
      releaseScope: data.releaseScope || 'public',
      showCompanyUser: data.showCompanyUser || '',
      showCompanyDept: data.showCompanyDept || '',
      showCompanyRole: data.showCompanyRole || '',
      link: data.link || '',
      color: data.color || '',
      keywords: data.keywords || '',
      description: data.description || '',
      weight: toNum(data.weight, 0) as number,
      weightDate: data.weightDate ?? undefined,
      posid: data.posid || '',
      coverType: data.coverType || 'none',
      tags: data.tags || '',
      appList: data.appList || '',
      appType: data.appType || '',
      activityFlag: data.activityFlag || '0',
      coverBgType: data.coverBgType || '1',
      coverBgColor: data.coverBgColor || '',
      coverBgImage: data.coverBgImage || '',
      selectArticle: data.selectArticle || '',
      files: data.files || '',
      activityName: data.activityName || '',
      activityLocation: data.activityLocation || '',
      activityReward: data.activityReward || '',
      activityMaxJoin: toNum(data.activityMaxJoin),
      commentSwitch: data.commentSwitch || '0',
      uploadWorksFlag: data.uploadWorksFlag || '0',
      layoutStyle: data.layoutStyle || '样式1',
      selectedMenu: data.selectedMenu || '',
      special: data.special || '',
      catalogue: data.catalogue || '',
      classIfCation: data.classIfCation || '',
      customContentView: data.customContentView || '',
      viewConfig: data.viewConfig || ''
    };
    // 正文编辑器绑的是 content（v-model），只写 form.articleContent 不会回填，
    // 提交时「请输入新闻内容」会直接拦下来，编辑等于没法保存
    content.value = data.articleContent || '';
    tagNames.value = parseTagNames(data.tags);
    beginDateTs.value = strToTs(data.beginDate);
    endDateTs.value = strToTs(data.endDate);
    activityStartTs.value = strToTs(data.activityStart);
    activityEndTs.value = strToTs(data.activityEnd);
    activityJoinDeadlineTs.value = strToTs(data.activityJoinDeadline);
    // 联动 watch 是异步 flush 的，等一个 tick 再放开，否则回填的 classId / 视频内容会被清掉
    await nextTick();
    echoing = false;
    await restoreScopeLabels(data);
  } catch (e) {
    echoing = false;
    console.error('加载文章详情失败', e);
  }
}
</script>

<template>
  <NModal
    :show="modalVisible"
    preset="card"
    style="width: 95vw; max-width: 1400px"
    :bordered="false"
    :closable="false"
    :mask-closable="false"
    @update:show="closeModal"
  >
    <div class="info-news-publish">
      <!-- 基础信息卡片（含扩展设置字段） -->
      <NCard :bordered="false" class="section-card" content-style="padding: 20px 24px;">
        <div class="section-title">基础信息</div>
        <NForm label-placement="left" label-width="110" size="medium" :show-feedback="false">
          <NGrid :cols="24" :x-gap="20" :y-gap="16" responsive="screen">
            <!-- 新闻标题 -->
            <NGridItem :span="8">
              <NFormItem label="新闻标题" required>
                <NInput v-model:value="form.articleTitle" placeholder="请输入新闻标题" maxlength="200" show-count />
              </NFormItem>
            </NGridItem>
            <!-- 栏目（20261104-chenweihua-新增一级栏目下拉，新闻类型随其级联） -->
            <NGridItem :span="8">
              <NFormItem label="栏目" required>
                <NSelect v-model:value="form.columnId" :options="columnOptions" placeholder="请选择栏目" />
              </NFormItem>
            </NGridItem>
            <!-- 新闻类型（20261104-chenweihua-选栏目下分类，与原"分类"项同字段 classId，已合并避免重复绑定） -->
            <NGridItem :span="8">
              <NFormItem label="新闻类型">
                <NSelect
                  v-model:value="form.classId"
                  :options="filteredClassOptions"
                  placeholder="请选择新闻类型"
                  clearable
                />
              </NFormItem>
            </NGridItem>
            <!-- 封面图 -->
            <NGridItem :span="8">
              <NFormItem label="新闻图片">
                <NUpload :custom-request="handleCoverUpload" :show-file-list="false" accept="image/*">
                  <NButton>上传封面</NButton>
                </NUpload>
                <div v-if="form.image" class="cover-tip">已上传封面图</div>
              </NFormItem>
            </NGridItem>
            <!-- 发布范围 -->
            <NGridItem :span="8">
              <NFormItem label="发布范围" required>
                <NRadioGroup v-model:value="form.releaseScope">
                  <NRadio v-for="opt in scopeOptions" :key="opt.value" :value="opt.value">
                    {{ opt.label }}
                  </NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGridItem>

            <!-- 自定义范围选择器（releaseScope === 'role' 时显示） -->
            <NGridItem v-if="form.releaseScope === 'role'" :span="24">
              <NFormItem label="自定义可见范围">
                <div class="custom-scope-grid">
                  <div class="scope-item">
                    <NButton size="small" @click="userSelectorRef?.show(selectedUsers)">
                      {{ selectedUsers.length > 0 ? `已选 ${selectedUsers.length} 人` : '选择人员' }}
                    </NButton>
                    <NTag
                      v-for="u in selectedUsers"
                      :key="u.id"
                      size="small"
                      closable
                      style="margin: 2px"
                      @close="removeUser(u.id)"
                    >
                      {{ u.nickName || u.name }}
                    </NTag>
                  </div>
                  <div class="scope-item">
                    <NButton size="small" @click="showDeptSelector = true">
                      {{ selectedDepts.length > 0 ? `已选 ${selectedDepts.length} 个部门` : '选择部门' }}
                    </NButton>
                    <NTag
                      v-for="d in selectedDepts"
                      :key="d.id"
                      size="small"
                      closable
                      style="margin: 2px"
                      @close="removeDept(d.id)"
                    >
                      {{ d.name }}
                    </NTag>
                  </div>
                  <div class="scope-item">
                    <NButton size="small" @click="showRoleSelector = true">
                      {{ selectedRoles.length > 0 ? `已选 ${selectedRoles.length} 个角色` : '选择角色' }}
                    </NButton>
                    <NTag
                      v-for="r in selectedRoles"
                      :key="r.id"
                      size="small"
                      closable
                      style="margin: 2px"
                      @close="removeRole(r.id)"
                    >
                      {{ r.roleName || r.name }}
                    </NTag>
                  </div>
                  <div class="scope-item">
                    <NSelect
                      v-model:value="selectedPositions"
                      :options="positionOptions"
                      multiple
                      placeholder="选择职位"
                      size="small"
                      style="width: 160px"
                    />
                  </div>
                </div>
              </NFormItem>
            </NGridItem>

            <!-- 描述/摘要 -->
            <NGridItem :span="8">
              <NFormItem label="描述/摘要">
                <NInput
                  v-model:value="form.description"
                  type="textarea"
                  placeholder="列表预览摘要"
                  :autosize="{ minRows: 1 }"
                />
              </NFormItem>
            </NGridItem>
            <!-- 外部链接 -->
            <NGridItem :span="8">
              <NFormItem label="外部链接">
                <NInput v-model:value="form.link" placeholder="填了则前端直接跳转" />
              </NFormItem>
            </NGridItem>
            <!-- 权重 -->
            <NGridItem :span="8">
              <NFormItem label="权重（越大越靠前）">
                <NInputNumber
                  :value="form.weight ?? null"
                  :show-button="false"
                  placeholder="0"
                  @update:value="handleWeightInput"
                />
              </NFormItem>
            </NGridItem>
            <!-- 推荐位 -->
            <NGridItem :span="8">
              <NFormItem label="推荐位">
                <NSelect
                  v-model:value="form.posid"
                  :options="[
                    { label: '首页焦点图', value: '1' },
                    { label: '栏目页推荐', value: '2' },
                    { label: '首页焦点图+栏目推荐', value: '1,2' }
                  ]"
                  placeholder="选择推荐位"
                  clearable
                />
              </NFormItem>
            </NGridItem>
            <!-- 标题颜色（20261104-chenweihua-改用颜色选择器，清空归一化为空串=默认色） -->
            <NGridItem :span="8">
              <NFormItem label="标题颜色">
                <NColorPicker
                  :value="form.color || null"
                  :modes="['hex']"
                  :show-alpha="false"
                  :swatches="['#FF3B30', '#34C759', '#007AFF', '#FFCC00', '#FF9500']"
                  placeholder="默认颜色"
                  style="width: 160px"
                  @update:value="onColorChange"
                />
              </NFormItem>
            </NGridItem>
            <!-- 生效开始时间 -->
            <NGridItem :span="8">
              <NFormItem label="生效开始时间">
                <NDatePicker v-model:value="beginDateTs" type="datetime" placeholder="选择时间" style="width: 100%" />
              </NFormItem>
            </NGridItem>
            <!-- 生效结束时间 -->
            <NGridItem :span="8">
              <NFormItem label="生效结束时间">
                <NDatePicker v-model:value="endDateTs" type="datetime" placeholder="选择时间" style="width: 100%" />
              </NFormItem>
            </NGridItem>
            <!-- 轮播图 -->
            <NGridItem :span="8">
              <NFormItem label="轮播图">
                <NRadioGroup v-model:value="form.bannerFlag">
                  <NRadio value="0">否</NRadio>
                  <NRadio value="1">是</NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGridItem>
            <!-- 置顶滚动 -->
            <NGridItem :span="8">
              <NFormItem label="置顶滚动">
                <NRadioGroup v-model:value="form.isSticky">
                  <NRadio value="0">否</NRadio>
                  <NRadio value="1">是</NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGridItem>
            <!-- 需要审核（20261104-chenweihua-非admin禁止直接发布；待审核时出现审核人员选择，不能选自己） -->
            <NGridItem :span="8">
              <NFormItem label="需要审核">
                <NRadioGroup v-model:value="form.needAudit">
                  <NRadio value="0" :disabled="!isAdmin">直接发布</NRadio>
                  <NRadio value="1">待审核</NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGridItem>
            <NGridItem v-if="form.needAudit === '1'" :span="8">
              <NFormItem label="审核人员">
                <div class="scope-item">
                  <NButton size="small" @click="auditUserSelectorRef?.show(selectedAuditUsers)">
                    {{ selectedAuditUsers.length > 0 ? `已选 ${selectedAuditUsers.length} 人` : '选择审核人' }}
                  </NButton>
                  <NTag
                    v-for="u in selectedAuditUsers"
                    :key="u.id"
                    size="small"
                    closable
                    style="margin: 2px"
                    @close="removeAuditUser(u.id)"
                  >
                    {{ u.nickName || u.name }}
                  </NTag>
                </div>
              </NFormItem>
            </NGridItem>
            <!-- 评论开关 -->
            <NGridItem :span="8">
              <NFormItem label="评论开关">
                <NRadioGroup v-model:value="form.commentSwitch">
                  <NRadio value="0">开启</NRadio>
                  <NRadio value="1">关闭</NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGridItem>
          </NGrid>
        </NForm>
      </NCard>

      <!-- 视频设置（默认折叠） -->
      <NCollapse class="section-collapse">
        <NCollapseItem title="视频设置" name="video">
          <NForm label-placement="left" label-width="110" size="medium" :show-feedback="false">
            <NGrid :cols="24" :x-gap="20" :y-gap="16" responsive="screen">
              <NGridItem :span="8">
                <NFormItem label="视频类型">
                  <NSelect
                    v-model:value="form.newVideoType"
                    :options="[
                      { label: '不启用视频', value: '0' },
                      { label: '本地上传', value: '1' },
                      { label: '第三方嵌入', value: '2' },
                      { label: '轮播图', value: '3' }
                    ]"
                    placeholder="选择视频类型"
                  />
                </NFormItem>
              </NGridItem>
              <!-- 20261104-chenweihua-视频类型联动：1本地上传→上传按钮 / 2第三方嵌入→链接输入 / 3轮播图→下拉选择 -->
              <NGridItem v-if="form.newVideoType === '1'" :span="8">
                <NFormItem label="视频文件">
                  <NUpload :custom-request="handleVideoUpload" :show-file-list="false" accept="video/*">
                    <NButton>选择文件上传</NButton>
                  </NUpload>
                  <div v-if="form.newVideoTypeContent" class="cover-tip">已上传视频</div>
                </NFormItem>
              </NGridItem>
              <NGridItem v-else-if="form.newVideoType === '2'" :span="8">
                <NFormItem label="视频地址/嵌入链接">
                  <NInput v-model:value="form.newVideoTypeContent" placeholder="视频URL或嵌入代码" />
                </NFormItem>
              </NGridItem>
              <NGridItem v-else-if="form.newVideoType === '3'" :span="8">
                <NFormItem label="选择轮播图">
                  <NSelect
                    v-model:value="form.newVideoTypeContent"
                    :options="carouselOptions"
                    placeholder="请选择轮播图"
                    clearable
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="视频封面图">
                  <NUpload :custom-request="handleVideoCoverUpload" :show-file-list="false" accept="image/*">
                    <NButton>上传封面图</NButton>
                  </NUpload>
                  <div v-if="form.videoCover" class="cover-tip">已上传封面图</div>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="视频时长（秒）">
                  <NInputNumber
                    :value="form.videoDuration ?? null"
                    :show-button="false"
                    placeholder="秒"
                    @update:value="handleVideoDurationInput"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="16">
                <NFormItem label="视频简介">
                  <NInput v-model:value="form.videoIntro" type="textarea" :autosize="{ minRows: 1 }" />
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NForm>
        </NCollapseItem>
      </NCollapse>

      <!-- 活动设置（默认折叠） -->
      <NCollapse class="section-collapse">
        <NCollapseItem title="活动设置" name="activity">
          <NForm label-placement="left" label-width="110" size="medium" :show-feedback="false">
            <NGrid :cols="24" :x-gap="20" :y-gap="16" responsive="screen">
              <NGridItem :span="8">
                <NFormItem label="活动标志">
                  <NRadioGroup v-model:value="form.activityFlag">
                    <NRadio value="0">否</NRadio>
                    <NRadio value="1">是</NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="活动名称">
                  <NInput v-model:value="form.activityName" placeholder="活动名称" />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="活动地点">
                  <NInput v-model:value="form.activityLocation" placeholder="活动地点" />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="活动开始时间">
                  <NDatePicker
                    v-model:value="activityStartTs"
                    type="datetime"
                    placeholder="选择时间"
                    style="width: 100%"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="活动结束时间">
                  <NDatePicker
                    v-model:value="activityEndTs"
                    type="datetime"
                    placeholder="选择时间"
                    style="width: 100%"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="活动奖励">
                  <NInput v-model:value="form.activityReward" placeholder="奖励说明" />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="最多参与人数">
                  <NInputNumber
                    :value="form.activityMaxJoin ?? null"
                    :show-button="false"
                    placeholder="0=不限"
                    @update:value="handleActivityMaxJoinInput"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="报名截止时间">
                  <NDatePicker
                    v-model:value="activityJoinDeadlineTs"
                    type="datetime"
                    placeholder="选择时间"
                    style="width: 100%"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="允许上传作品">
                  <NRadioGroup v-model:value="form.uploadWorksFlag">
                    <NRadio value="0">否</NRadio>
                    <NRadio value="1">是</NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NForm>
        </NCollapseItem>
      </NCollapse>

      <!-- 扩展设置（默认折叠）：专题归属、关键词、标签、汇编标识 -->
      <NCollapse class="section-collapse">
        <NCollapseItem title="扩展设置" name="extra">
          <NForm label-placement="left" label-width="110" size="medium" :show-feedback="false">
            <NGrid :cols="24" :x-gap="20" :y-gap="16" responsive="screen">
              <NGridItem :span="8">
                <NFormItem label="所属专题">
                  <NSelect v-model:value="form.special" :options="specialOptions" clearable placeholder="不归属专题" />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="关键词">
                  <NInput v-model:value="form.keywords" placeholder="多个关键词用空格分隔" clearable />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="8">
                <NFormItem label="汇编标识">
                  <NInput v-model:value="form.catalogue" placeholder="目录/汇编归类标识，可留空" clearable />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="24">
                <NFormItem label="标签">
                  <NDynamicTags v-model:value="tagNames" :max="10" />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="24">
                <NFormItem label="分类关键词">
                  <NInput
                    v-model:value="form.classIfCation"
                    placeholder="文章分类关键词，用于同主题文章推荐"
                    clearable
                  />
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NForm>
        </NCollapseItem>
      </NCollapse>

      <!-- 新闻内容 -->
      <NCard :bordered="false" class="section-card" content-style="padding: 20px 24px;">
        <div class="section-title">新闻内容</div>
        <div class="editor-wrap">
          <RichTextEditor v-model="content" />
        </div>
        <div class="word-count">{{ wordCount }}字</div>
      </NCard>

      <!-- 底部操作栏（20261104-chenweihua-原顶部按钮下移至内容区下方，操作项保持不变） -->
      <div class="publish-footer">
        <NButton @click="handleReset">重置</NButton>
        <NButton @click="handlePreview">预览</NButton>
        <NButton type="primary" @click="handlePublish">{{ editingId ? '保存' : '发布' }}</NButton>
        <NButton @click="closeModal">关闭</NButton>
      </div>

      <!-- 预览弹窗 -->
      <NModal v-model:show="showPreview" preset="card" title="预览" style="width: 80vw; max-width: 900px">
        <div class="preview-content">
          <div class="preview-title">{{ form.articleTitle || '（未填写标题）' }}</div>
          <div class="preview-meta">
            <span v-if="publisherName">发布人：{{ publisherName }}</span>
            <span v-if="form.description" class="preview-desc">{{ form.description }}</span>
          </div>
          <div v-if="content" class="preview-body" v-html="sanitizeRichTextHtml(content)" />
          <div v-else class="preview-body preview-empty">（未填写内容）</div>
        </div>
      </NModal>

      <!-- 选择器组件（20261104-chenweihua-z-index 显式提到 3000：默认层级低于外层全屏发布弹框，会被遮挡无法操作） -->
      <UserSelector ref="userSelectorRef" :z-index="3000" @confirm="onUserConfirm" />
      <UserSelector ref="auditUserSelectorRef" :z-index="3000" @confirm="onAuditUserConfirm" />
      <DeptSelectorModal
        v-model:visible="showDeptSelector"
        v-model="selectedDepts"
        :z-index="3000"
        @confirm="onDeptConfirm"
      />
      <RoleSelectorModal
        v-model:visible="showRoleSelector"
        v-model="selectedRoles"
        :z-index="3000"
        @confirm="onRoleConfirm"
      />
    </div>
  </NModal>
</template>

<style scoped>
.info-news-publish {
  padding: 16px;
  background: #f5f7fa;
  min-height: 100%;
}

/* 20261104-chenweihua-底部操作栏（原顶部栏删除后按钮下移至此） */
.publish-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  background: var(--surface-bg-color);
  padding: 16px 20px;
  border-radius: 8px;
}

.section-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 16px;
}

.section-collapse {
  margin-bottom: 16px;
  border-radius: 8px;
  background: var(--surface-bg-color);
}

/* 20261104-chenweihua-修正类名：折叠内容真实DOM为 content-inner，旧选择器从未命中导致无内边距 */
.section-collapse :deep(.n-collapse-item__content-inner) {
  padding: 16px 24px;
}

/* 20261104-chenweihua-折叠标题含展开箭头右移缩进对齐内容区，并加上下间距避免文字贴行顶行底 */
.section-collapse :deep(.n-collapse-item__header-main) {
  padding: 6px 0 6px 24px;
}

.cover-tip {
  font-size: 12px;
  color: #52c41a;
  margin-top: 4px;
}

.custom-scope-grid {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  align-items: flex-start;
}

.scope-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.editor-wrap {
  min-height: 300px;
}

.word-count {
  text-align: right;
  font-size: 13px;
  color: var(--text-3);
  margin-top: 12px;
}

/* 预览弹窗 */
.preview-content {
  max-height: 70vh;
  overflow-y: auto;
}

.preview-title {
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 8px;
}

.preview-meta {
  color: var(--text-3);
  font-size: 13px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-desc {
  color: var(--text-2);
}

.preview-body {
  line-height: 1.8;
}

.preview-empty {
  color: var(--text-3);
}
</style>
