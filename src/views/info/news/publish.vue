<script setup lang="ts">
/**
 * 信息平台 - 新建新闻（发布表单）
 * 20261104-按设计稿实现，字段对齐后端 InfoArticleSaveDTO
 * 依赖：saveInfoArticlePublish（发布）、fetchInfoColumnTree（栏目树）、fetchInfoClassOptions（分类）
 * 约束：发布人由后端 LoginHelper 自动取，前端不传；必填 articleTitle + articleContent
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NColorPicker,
  NDatePicker,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { fetchInfoArticleDetail, saveInfoArticlePublish } from '@/service/api/info/article';
import { fetchInfoSystemConfig } from '@/service/api/info/system';
import { fetchInfoClassOptions, fetchInfoColumnTree } from '@/service/api/info/column';
import type { InfoArticleSave, InfoClass } from '@/service/api/info/types';
import { uploadFile } from '@/service/api/system/personal-setting';
import { request } from '@/service/request';
import { fetchAllCarousels } from '@/service/api/carousel';
import type { CarouselDetail } from '@/service/api/carousel';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { DeptItem, RoleItem } from '@/components/selector';
import { DeptSelectorModal, RoleSelectorModal } from '@/components/selector';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';

/** 全屏模态窗口组件：v-model:visible 控制显隐，@success 提交成功回调 */
const props = defineProps<{
  visible: boolean;
  articleId?: string | number | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({ name: 'InfoNewsPublish' });

const message = useMessage();

/** 20261104-chenweihua-权限门控：仅 admin/superadmin 可「直接发布」，其余账号强制「待审核」（单选禁用实现） */
const auth = useAuth();
const authStore = useAuthStore();
const isAdmin = computed(() => auth.hasRole(['admin', 'superadmin']));

/** 栏目下拉选项（一级栏目） */
const columnOptions = ref<{ label: string; value: string }[]>([]);
/** 分类原始列表（新闻类型的级联数据源，按所选栏目过滤） */
const classOptions = ref<InfoClass[]>([]);

/** 表单数据（字段名与后端 InfoArticleSaveDTO 1:1 对齐） */
const form = ref<InfoArticleSave>({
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
  selectedMenu: ''
});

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

async function loadPositions() {
  try {
    const res = await request<DictItem[]>({
      url: '/system/dict/data/type/sys_user_position',
      method: 'get'
    });
    positionOptions.value = (res || []).map(d => ({ label: d.dictLabel, value: d.dictValue }));
  } catch {
    positionOptions.value = [];
  }
}

async function loadColumns() {
  try {
    // 先读取后台配置
    const res = await fetchInfoSystemConfig();
    const configData = (res as any)?.data ?? {};
    if (configData.publish_config) {
      const config = JSON.parse(configData.publish_config);
      // 根据配置生成栏目下拉选项
      columnOptions.value = config.map((item: any) => ({ label: item.columnName, value: item.columnId }));
      // 获取所有分类列表，用于查找子栏目名称
      const classRes: any = await fetchInfoClassOptions();
      const allClasses = Array.isArray(classRes) ? classRes : (classRes as any)?.data || [];
      // 根据配置生成分类选项（子栏目）
      const classes: InfoClass[] = [];
      config.forEach((item: any) => {
        item.subIds?.forEach((subId: any) => {
          // 查找子栏目名称
          const sub = allClasses.find((c: any) => String(c.id) === String(subId));
          classes.push({ id: subId, columnId: item.columnId, name: sub?.name || sub?.title || '' } as any);
        });
      });
      classOptions.value = classes;
      return;
    }
  } catch {
    // 配置读取失败，回退到默认接口
  }
  // 默认：从栏目树接口读取
  try {
    const columns = await fetchInfoColumnTree();
    columnOptions.value = (columns || []).map(c => ({ label: c.name || c.title || '', value: c.id }));
    // 同时加载分类选项
    try {
      classOptions.value = await fetchInfoClassOptions();
    } catch {
      classOptions.value = [];
    }
  } catch {}
}

async function loadClasses() {
  try {
    classOptions.value = await fetchInfoClassOptions();
  } catch {
    classOptions.value = [];
  }
}

/** 分类下拉（根据选中栏目过滤，作为「新闻类型」选项） */
const filteredClassOptions = computed(() => {
  if (!form.value.columnId) return [];
  return (classOptions.value || [])
    .filter(c => c.columnId === form.value.columnId)
    .map(c => ({ label: c.name || c.title || '', value: c.id }));
});

/** 20261104-chenweihua-切换栏目时清空新闻类型，防止跨栏目的分类ID残留 */
watch(
  () => form.value.columnId,
  () => {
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

/** 时间戳转后端要求的 'YYYY-MM-DD HH:mm:ss' 字符串，空值返回空串 */
function tsToStr(ts: number | null): string {
  if (!ts) return '';
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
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

/** 提交：发布 */
async function handlePublish() {
  if (!form.value.articleTitle?.trim()) {
    message.warning('请输入新闻标题');
    return;
  }
  if (!content.value?.trim()) {
    message.warning('请输入新闻内容');
    return;
  }
  form.value.articleContent = content.value;
  form.value.activityStart = tsToStr(activityStartTs.value);
  form.value.activityEnd = tsToStr(activityEndTs.value);
  form.value.activityJoinDeadline = tsToStr(activityJoinDeadlineTs.value);
  try {
    await saveInfoArticlePublish(form.value);
    message.success('发布成功');
    handleReset();
    emit('success');
    emit('update:visible', false);
  } catch {
    message.error('发布失败');
  }
}

function handleSaveDraft() {
  message.info('暂存功能开发中');
}

function handleReset() {
  form.value = {
    articleTitle: '',
    articleContent: '',
    columnId: undefined,
    classId: undefined,
    image: '',
    releaseScope: 'public',
    needAudit: '1',
    bannerFlag: '0',
    isSticky: '0',
    keywords: '',
    description: '',
    link: '',
    color: '',
    weight: 0,
    posid: '',
    beginDate: undefined,
    endDate: undefined,
    commentSwitch: '0',
    newVideoType: '0',
    newVideoTypeContent: '',
    videoCover: '',
    videoDuration: undefined,
    videoIntro: '',
    activityFlag: '0',
    activityName: '',
    activityLocation: '',
    activityStart: '',
    activityEnd: '',
    activityReward: '',
    activityMaxJoin: undefined,
    activityJoinDeadline: '',
    uploadWorksFlag: '0'
  };
  content.value = '';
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
});

/** 监听 visible，打开弹框时如果有 articleId 就加载原数据 */
watch(
  () => props.visible,
  async val => {
    if (val && props.articleId) {
      await loadArticleDetail(props.articleId);
    }
  }
);

/** 加载文章详情（编辑模式） */
async function loadArticleDetail(id: string | number) {
  try {
    const res: any = await fetchInfoArticleDetail(String(id));
    const data = res?.data || res;
    if (data) {
      form.value = {
        ...form.value,
        articleTitle: data.articleTitle || '',
        articleContent: data.articleContent || '',
        columnId: data.columnId,
        classId: data.classId,
        image: data.image || '',
        summary: data.summary || '',
        topFlag: data.topFlag || '0',
        status: data.status || '0'
      };
    }
  } catch (e) {
    console.error('加载文章详情失败', e);
  }
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    style="width: 95vw; max-width: 1400px"
    :bordered="false"
    :title="null"
    :closable="false"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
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
              <NFormItem label="栏目">
                <NSelect v-model:value="form.columnId" :options="columnOptions" placeholder="请选择栏目" clearable />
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
                      @close="selectedUsers = selectedUsers.filter(i => i.id !== u.id)"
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
                      @close="selectedDepts = selectedDepts.filter(i => i.id !== d.id)"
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
                      @close="selectedRoles = selectedRoles.filter(i => i.id !== r.id)"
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
                <NInput v-model:value="form.weight" type="number" placeholder="0" />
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
                <NDatePicker
                  v-model:value="form.beginDate"
                  type="datetime"
                  placeholder="选择时间"
                  style="width: 100%"
                />
              </NFormItem>
            </NGridItem>
            <!-- 生效结束时间 -->
            <NGridItem :span="8">
              <NFormItem label="生效结束时间">
                <NDatePicker v-model:value="form.endDate" type="datetime" placeholder="选择时间" style="width: 100%" />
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
                  <NInput v-model:value="form.videoDuration" type="number" placeholder="秒" />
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
                  <NInput v-model:value="form.activityMaxJoin" type="number" placeholder="0=不限" />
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
        <NButton @click="handleSaveDraft">暂存</NButton>
        <NButton type="primary" @click="handlePublish">发布</NButton>
        <NButton @click="emit('update:visible', false)">关闭</NButton>
      </div>

      <!-- 预览弹窗 -->
      <NModal v-model:show="showPreview" preset="card" title="预览" style="width: 80vw; max-width: 900px">
        <div class="preview-content">
          <div class="preview-title">{{ form.articleTitle || '（未填写标题）' }}</div>
          <div class="preview-meta">
            <span>发布人：当前用户</span>
            <span v-if="form.description" class="preview-desc">{{ form.description }}</span>
          </div>
          <div class="preview-body" v-html="content || '<p style=\'color:#999\'>（未填写内容）</p>'" />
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
  background: #fff;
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
  color: #333;
  margin-bottom: 16px;
}

.section-collapse {
  margin-bottom: 16px;
  border-radius: 8px;
  background: #fff;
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
  color: #999;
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
  color: #999;
  font-size: 13px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-desc {
  color: #666;
}

.preview-body {
  line-height: 1.8;
}
</style>
