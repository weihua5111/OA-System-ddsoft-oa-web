<script setup lang="tsx">
/**
 * 团队空间与模板分享协作。20261225：对接后端 AiTeamSpaceController（/ai/team-space）。
 * 覆盖空间/成员角色、模板生命周期、分享令牌与模板市场；
 * 内容安全由后端校验（仅结构化 JSON，拒绝脚本/HTML 片段），前端仅做结构化编辑与展示。
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  addAiSpaceMember,
  archiveAiTemplate,
  copyAiSharedTemplate,
  createAiSpace,
  createAiTemplate,
  deleteAiSpace,
  deleteAiTemplate,
  fetchAiSpaceMembers,
  fetchAiSpaces,
  fetchAiTemplateMarket,
  fetchAiTemplates,
  publishAiTemplate,
  removeAiSpaceMember,
  resolveAiSharedTemplate,
  revokeAiTemplateShare,
  shareAiTemplate,
  updateAiSpace,
  updateAiTemplate
} from '@/service/api/ai-native';
import { useAuth } from '@/hooks/business/auth';
import type { AiTeamMember, AiTeamSpace, AiTeamTemplate } from '@/types/api/ai-native';
import { copyText, errText, fmtTime, prettyJson, timestampToDateStr } from '../shared';
import { TEAM_SPACE_PERMS } from './perms';

defineOptions({ name: 'AiTeamSpacePage' });

type TagType = 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary';

const message = useMessage();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(TEAM_SPACE_PERMS.read.code));
const canEdit = computed(() => hasAuth(TEAM_SPACE_PERMS.edit.code));

const CATEGORY_OPTIONS = [
  { label: '智能体 AGENT', value: 'AGENT' },
  { label: '工作流 WORKFLOW', value: 'WORKFLOW' },
  { label: '提示词 PROMPT', value: 'PROMPT' },
  { label: '界面模式 UI_SCHEMA', value: 'UI_SCHEMA' },
  { label: '技能 SKILL', value: 'SKILL' }
];
const ROLE_OPTIONS = [
  { label: '管理员 ADMIN', value: 'ADMIN' },
  { label: '编辑者 EDITOR', value: 'EDITOR' },
  { label: '只读 VIEWER', value: 'VIEWER' }
];
const PERMISSION_OPTIONS = [
  { label: '仅查看 VIEW', value: 'VIEW' },
  { label: '可使用 USE', value: 'USE' },
  { label: '可复制 COPY', value: 'COPY' }
];
const VISIBILITY_OPTIONS = [
  { label: '团队可见 TEAM', value: 'TEAM' },
  { label: '同租户公开 PUBLIC', value: 'PUBLIC' }
];

function roleLabel(role?: string | null): string {
  const map: Record<string, string> = {
    OWNER: '创建者',
    ADMIN: '管理员',
    EDITOR: '编辑者',
    VIEWER: '只读'
  };
  return map[role || ''] || role || '-';
}
function roleType(role?: string | null): TagType {
  const map: Record<string, TagType> = {
    OWNER: 'primary',
    ADMIN: 'warning',
    EDITOR: 'info',
    VIEWER: 'default'
  };
  return map[role || ''] || 'default';
}
function categoryLabel(category?: string | null): string {
  const map: Record<string, string> = {
    AGENT: '智能体',
    WORKFLOW: '工作流',
    PROMPT: '提示词',
    UI_SCHEMA: '界面模式',
    SKILL: '技能'
  };
  return map[category || ''] || category || '-';
}
function statusLabel(status?: string | null): string {
  const map: Record<string, string> = { DRAFT: '草稿', PUBLISHED: '已发布', ARCHIVED: '已归档' };
  return map[status || ''] || status || '-';
}
function statusType(status?: string | null): TagType {
  const map: Record<string, TagType> = { DRAFT: 'default', PUBLISHED: 'success', ARCHIVED: 'warning' };
  return map[status || ''] || 'default';
}
function visibilityLabel(v?: string | null): string {
  return v === 'PUBLIC' ? '同租户公开' : '团队可见';
}
function permissionLabel(p?: string | null): string {
  const map: Record<string, string> = { VIEW: '仅查看', USE: '可使用', COPY: '可复制' };
  return map[p || ''] || p || '-';
}

function parseContent(text: string): { ok: boolean; value?: Record<string, unknown>; error?: string } {
  if (!text.trim()) return { ok: true, value: {} };
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      return { ok: true, value: parsed as Record<string, unknown> };
    }
    return { ok: false, error: '模板内容必须是 JSON 对象或数组' };
  } catch {
    return { ok: false, error: '模板内容不是合法 JSON' };
  }
}

// ==================== 空间 ====================
const activeTab = ref('spaces');
const spaces = ref<AiTeamSpace[]>([]);
const spacesLoading = ref(false);
const selectedSpaceId = ref<number | null>(null);
const selectedSpace = computed(() => spaces.value.find(s => s.spaceId === selectedSpaceId.value) || null);

async function loadSpaces(keepSelection = true): Promise<void> {
  spacesLoading.value = true;
  try {
    spaces.value = await fetchAiSpaces();
    const stillExists =
      keepSelection && selectedSpaceId.value !== null && spaces.value.some(s => s.spaceId === selectedSpaceId.value);
    if (!stillExists) {
      selectedSpaceId.value = spaces.value.length ? spaces.value[0].spaceId : null;
    }
  } catch (e) {
    message.error(errText(e));
  } finally {
    spacesLoading.value = false;
  }
}

function selectSpace(spaceId: number): void {
  if (selectedSpaceId.value === spaceId) return;
  selectedSpaceId.value = spaceId;
  if (activeTab.value === 'members') loadMembers();
  if (activeTab.value === 'templates') loadTemplates();
}

const spaceColumns: DataTableColumns<AiTeamSpace> = [
  {
    title: '空间',
    key: 'name',
    minWidth: 200,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, `${row.code} · #${row.spaceId}`)
      ])
  },
  { title: '可见性', key: 'visibility', width: 130, render: row => visibilityLabel(row.visibility) },
  {
    title: '我的角色',
    key: 'myRole',
    width: 110,
    render: row =>
      h(NTag, { size: 'small', round: true, type: roleType(row.myRole) }, { default: () => roleLabel(row.myRole) })
  },
  { title: '创建者', key: 'owner', width: 90, render: row => row.owner ?? '-' },
  { title: '更新时间', key: 'updatedAt', width: 165, render: row => fmtTime(row.updatedAt) },
  {
    title: '操作',
    key: 'actions',
    width: 250,
    render: row =>
      h(
        NSpace,
        { size: 6 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                onClick: () => {
                  selectSpace(row.spaceId);
                  activeTab.value = 'members';
                }
              },
              { default: () => '成员' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                onClick: () => {
                  selectSpace(row.spaceId);
                  activeTab.value = 'templates';
                }
              },
              { default: () => '模板' }
            ),
            canEdit.value
              ? h(NButton, { size: 'tiny', onClick: () => openSpaceForm(row) }, { default: () => '编辑' })
              : null,
            canEdit.value
              ? h(
                  NPopconfirm,
                  { onPositiveClick: () => removeSpace(row) },
                  {
                    trigger: () =>
                      h(NButton, { size: 'tiny', type: 'error', tertiary: true }, { default: () => '删除' }),
                    default: () => `确认删除空间「${row.name}」？需先清空该空间下的模板。`
                  }
                )
              : null
          ]
        }
      )
  }
];

const showSpaceModal = ref(false);
const savingSpace = ref(false);
const spaceForm = ref<{
  id: number | null;
  code: string;
  name: string;
  description: string;
  visibility: 'TEAM' | 'PUBLIC';
}>({ id: null, code: '', name: '', description: '', visibility: 'TEAM' });

function openSpaceForm(row?: AiTeamSpace): void {
  spaceForm.value = {
    id: row?.spaceId ?? null,
    code: row?.code ?? '',
    name: row?.name ?? '',
    description: row?.description ?? '',
    visibility: row?.visibility ?? 'TEAM'
  };
  showSpaceModal.value = true;
}
async function saveSpace(): Promise<void> {
  if (!spaceForm.value.name.trim()) {
    message.warning('请填写空间名称');
    return;
  }
  if (!spaceForm.value.id && !/^[A-Za-z0-9_.-]{2,64}$/.test(spaceForm.value.code.trim())) {
    message.warning('空间标识需为 2-64 位字母、数字或 _ . -');
    return;
  }
  savingSpace.value = true;
  try {
    if (spaceForm.value.id) {
      await updateAiSpace(spaceForm.value.id, {
        name: spaceForm.value.name.trim(),
        description: spaceForm.value.description.trim(),
        visibility: spaceForm.value.visibility
      });
    } else {
      const created = await createAiSpace({
        code: spaceForm.value.code.trim().toUpperCase(),
        name: spaceForm.value.name.trim(),
        description: spaceForm.value.description.trim(),
        visibility: spaceForm.value.visibility
      });
      selectedSpaceId.value = created.spaceId;
    }
    message.success('保存成功');
    showSpaceModal.value = false;
    await loadSpaces();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingSpace.value = false;
  }
}
async function removeSpace(row: AiTeamSpace): Promise<void> {
  try {
    await deleteAiSpace(row.spaceId);
    message.success('空间已删除');
    await loadSpaces();
  } catch (e) {
    message.error(errText(e));
  }
}

// ==================== 成员 ====================
const members = ref<AiTeamMember[]>([]);
const membersLoading = ref(false);

async function loadMembers(): Promise<void> {
  if (!selectedSpaceId.value) {
    members.value = [];
    return;
  }
  membersLoading.value = true;
  try {
    members.value = await fetchAiSpaceMembers(selectedSpaceId.value);
  } catch (e) {
    message.error(errText(e));
  } finally {
    membersLoading.value = false;
  }
}

const memberColumns: DataTableColumns<AiTeamMember> = [
  { title: '用户 ID', key: 'userId', width: 140 },
  {
    title: '空间角色',
    key: 'role',
    width: 130,
    render: row =>
      h(NTag, { size: 'small', round: true, type: roleType(row.role) }, { default: () => roleLabel(row.role) })
  },
  { title: '加入时间', key: 'createdAt', width: 170, render: row => fmtTime(row.createdAt) },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    render: row =>
      canEdit.value && row.role !== 'OWNER'
        ? h(
            NPopconfirm,
            { onPositiveClick: () => removeMember(row) },
            {
              trigger: () => h(NButton, { size: 'tiny', type: 'error', tertiary: true }, { default: () => '移除' }),
              default: () => `确认移除用户 ${row.userId}？`
            }
          )
        : h('span', { style: 'opacity:.45;font-size:12px' }, '创建者')
  }
];

const showMemberModal = ref(false);
const savingMember = ref(false);
const memberForm = ref<{ userId: number | null; role: string }>({ userId: null, role: 'VIEWER' });

function openMemberForm(): void {
  memberForm.value = { userId: null, role: 'VIEWER' };
  showMemberModal.value = true;
}
async function saveMember(): Promise<void> {
  if (!selectedSpaceId.value || !memberForm.value.userId) {
    message.warning('请填写成员用户 ID');
    return;
  }
  savingMember.value = true;
  try {
    await addAiSpaceMember(selectedSpaceId.value, {
      userId: Number(memberForm.value.userId),
      role: memberForm.value.role
    });
    message.success('成员已保存（已存在则更新角色）');
    showMemberModal.value = false;
    await loadMembers();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingMember.value = false;
  }
}
async function removeMember(row: AiTeamMember): Promise<void> {
  if (!selectedSpaceId.value) return;
  try {
    await removeAiSpaceMember(selectedSpaceId.value, row.userId);
    message.success('成员已移除');
    await loadMembers();
  } catch (e) {
    message.error(errText(e));
  }
}

// ==================== 模板 ====================
const templates = ref<AiTeamTemplate[]>([]);
const templatesLoading = ref(false);
const templateCategoryFilter = ref('');

async function loadTemplates(): Promise<void> {
  if (!selectedSpaceId.value) {
    templates.value = [];
    return;
  }
  templatesLoading.value = true;
  try {
    templates.value = await fetchAiTemplates(selectedSpaceId.value, templateCategoryFilter.value || undefined);
  } catch (e) {
    message.error(errText(e));
  } finally {
    templatesLoading.value = false;
  }
}

const templateColumns: DataTableColumns<AiTeamTemplate> = [
  {
    title: '模板',
    key: 'name',
    minWidth: 200,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, `${row.code} · #${row.templateId} · v${row.version}`)
      ])
  },
  {
    title: '分类',
    key: 'category',
    width: 100,
    render: row => categoryLabel(row.category)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', round: true, type: statusType(row.status) }, { default: () => statusLabel(row.status) })
  },
  {
    title: '分享',
    key: 'shareEnabled',
    width: 100,
    render: row =>
      row.shareEnabled
        ? h(NTag, { size: 'small', round: true, type: 'info' }, { default: () => '已分享' })
        : h('span', { style: 'opacity:.45;font-size:12px' }, '未分享')
  },
  { title: '更新时间', key: 'updatedAt', width: 165, render: row => fmtTime(row.updatedAt) },
  {
    title: '操作',
    key: 'actions',
    width: 330,
    render: row =>
      h(
        NSpace,
        { size: 5, wrap: true },
        {
          default: () => [
            h(NButton, { size: 'tiny', onClick: () => openContentPreview(row) }, { default: () => '内容' }),
            canEdit.value
              ? h(NButton, { size: 'tiny', onClick: () => openTemplateForm(row) }, { default: () => '编辑' })
              : null,
            canEdit.value && row.status !== 'PUBLISHED'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'success', onClick: () => doPublishTemplate(row) },
                  { default: () => '发布' }
                )
              : null,
            canEdit.value && row.status === 'PUBLISHED'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'primary', onClick: () => openShareForm(row) },
                  { default: () => '分享' }
                )
              : null,
            canEdit.value && row.shareEnabled
              ? h(
                  NButton,
                  { size: 'tiny', type: 'warning', onClick: () => doRevokeShare(row) },
                  { default: () => '撤销' }
                )
              : null,
            canEdit.value && row.status !== 'ARCHIVED'
              ? h(NButton, { size: 'tiny', onClick: () => doArchiveTemplate(row) }, { default: () => '归档' })
              : null,
            canEdit.value
              ? h(
                  NPopconfirm,
                  { onPositiveClick: () => doDeleteTemplate(row) },
                  {
                    trigger: () =>
                      h(NButton, { size: 'tiny', type: 'error', tertiary: true }, { default: () => '删除' }),
                    default: () => `确认删除模板「${row.name}」？`
                  }
                )
              : null
          ]
        }
      )
  }
];

const showTemplateModal = ref(false);
const savingTemplate = ref(false);
const templateFormError = ref('');
const templateForm = ref<{
  id: number | null;
  code: string;
  name: string;
  category: string;
  description: string;
  tags: string;
  contentText: string;
}>({
  id: null,
  code: '',
  name: '',
  category: 'AGENT',
  description: '',
  tags: '',
  contentText: '{\n  "type": "agent",\n  "config": {}\n}'
});

function openTemplateForm(row?: AiTeamTemplate): void {
  templateFormError.value = '';
  templateForm.value = {
    id: row?.templateId ?? null,
    code: row?.code ?? '',
    name: row?.name ?? '',
    category: row?.category ?? 'AGENT',
    description: row?.description ?? '',
    tags: row?.tags ?? '',
    contentText: prettyJson(row?.content ?? { type: 'agent', config: {} })
  };
  showTemplateModal.value = true;
}
async function saveTemplate(): Promise<void> {
  templateFormError.value = '';
  if (!selectedSpaceId.value) return;
  if (!templateForm.value.name.trim()) {
    message.warning('请填写模板名称');
    return;
  }
  if (!templateForm.value.id && !/^[A-Za-z0-9_.-]{2,64}$/.test(templateForm.value.code.trim())) {
    message.warning('模板标识需为 2-64 位字母、数字或 _ . -');
    return;
  }
  const parsed = parseContent(templateForm.value.contentText);
  if (!parsed.ok) {
    templateFormError.value = parsed.error || '内容格式错误';
    return;
  }
  savingTemplate.value = true;
  try {
    if (templateForm.value.id) {
      await updateAiTemplate(templateForm.value.id, {
        name: templateForm.value.name.trim(),
        category: templateForm.value.category,
        description: templateForm.value.description.trim(),
        tags: templateForm.value.tags.trim(),
        content: parsed.value ?? {}
      });
    } else {
      await createAiTemplate(selectedSpaceId.value, {
        code: templateForm.value.code.trim().toUpperCase(),
        name: templateForm.value.name.trim(),
        category: templateForm.value.category,
        description: templateForm.value.description.trim(),
        tags: templateForm.value.tags.trim(),
        content: parsed.value ?? {}
      });
    }
    message.success('模板已保存（更新会使既有分享失效）');
    showTemplateModal.value = false;
    await loadTemplates();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingTemplate.value = false;
  }
}

const showContentPreview = ref(false);
const contentPreview = ref<AiTeamTemplate | null>(null);
function openContentPreview(row: AiTeamTemplate): void {
  contentPreview.value = row;
  showContentPreview.value = true;
}

async function doPublishTemplate(row: AiTeamTemplate): Promise<void> {
  try {
    await publishAiTemplate(row.templateId);
    message.success('模板已发布');
    await loadTemplates();
  } catch (e) {
    message.error(errText(e));
  }
}
async function doArchiveTemplate(row: AiTeamTemplate): Promise<void> {
  try {
    await archiveAiTemplate(row.templateId);
    message.success('模板已归档');
    await loadTemplates();
  } catch (e) {
    message.error(errText(e));
  }
}
async function doDeleteTemplate(row: AiTeamTemplate): Promise<void> {
  try {
    await deleteAiTemplate(row.templateId);
    message.success('模板已删除');
    await loadTemplates();
  } catch (e) {
    message.error(errText(e));
  }
}

const showShareModal = ref(false);
const sharingTemplate = ref<AiTeamTemplate | null>(null);
const savingShare = ref(false);
const shareForm = ref<{ permission: 'VIEW' | 'USE' | 'COPY'; expiresAtTs: number | null }>({
  permission: 'VIEW',
  expiresAtTs: null
});
const lastShareUrl = ref('');

function openShareForm(row: AiTeamTemplate): void {
  sharingTemplate.value = row;
  shareForm.value = { permission: 'VIEW', expiresAtTs: null };
  lastShareUrl.value = '';
  showShareModal.value = true;
}
async function saveShare(): Promise<void> {
  if (!sharingTemplate.value) return;
  savingShare.value = true;
  try {
    const payload: { permission: 'VIEW' | 'USE' | 'COPY'; expiresAt?: string } = {
      permission: shareForm.value.permission
    };
    if (shareForm.value.expiresAtTs) {
      const text = timestampToDateStr(shareForm.value.expiresAtTs);
      if (text) payload.expiresAt = text.replace(' ', 'T');
    }
    const out = await shareAiTemplate(sharingTemplate.value.templateId, payload);
    const url = out.shareUrl || `/ai/team-space/shared/${out.shareToken}`;
    lastShareUrl.value = `${window.location.origin}${url}`;
    message.success('分享链接已生成（重新分享会使旧链接失效）');
    await loadTemplates();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingShare.value = false;
  }
}
async function copyShareUrl(): Promise<void> {
  if (!lastShareUrl.value) return;
  const ok = await copyText(lastShareUrl.value);
  message[ok ? 'success' : 'error'](ok ? '分享链接已复制' : '复制失败，请手动复制');
}
async function doRevokeShare(row: AiTeamTemplate): Promise<void> {
  try {
    await revokeAiTemplateShare(row.templateId);
    message.success('分享已撤销');
    await loadTemplates();
    if (contentPreview.value?.templateId === row.templateId) {
      contentPreview.value = { ...row, shareEnabled: false, shareToken: null };
    }
  } catch (e) {
    message.error(errText(e));
  }
}

// ==================== 分享令牌解析与复制 ====================
const sharedTokenInput = ref('');
const sharedLoading = ref(false);
const sharedResult = ref<AiTeamTemplate | null>(null);
const copyTargetSpaceId = ref<number | null>(null);
const copyingShare = ref(false);

async function doResolveShared(): Promise<void> {
  const token = sharedTokenInput.value.trim();
  if (!token) {
    message.warning('请输入分享令牌');
    return;
  }
  sharedLoading.value = true;
  sharedResult.value = null;
  try {
    sharedResult.value = await resolveAiSharedTemplate(token);
    const firstWritable = spaces.value.find(s => s.myRole !== 'VIEWER');
    copyTargetSpaceId.value = firstWritable?.spaceId ?? selectedSpaceId.value;
  } catch (e) {
    message.error(errText(e));
  } finally {
    sharedLoading.value = false;
  }
}
async function doCopyShared(): Promise<void> {
  const token = sharedTokenInput.value.trim();
  if (!token || !copyTargetSpaceId.value) {
    message.warning('请输入分享令牌并选择目标空间');
    return;
  }
  copyingShare.value = true;
  try {
    const copy = await copyAiSharedTemplate(token, copyTargetSpaceId.value);
    message.success(`已复制到目标空间，生成草稿「${copy.name}」`);
    await loadSpaces();
    await loadTemplates();
  } catch (e) {
    message.error(errText(e));
  } finally {
    copyingShare.value = false;
  }
}

// ==================== 模板市场 ====================
const market = ref<AiTeamTemplate[]>([]);
const marketLoading = ref(false);
const marketCategory = ref('');
const marketKeyword = ref('');

async function loadMarket(): Promise<void> {
  marketLoading.value = true;
  try {
    market.value = await fetchAiTemplateMarket({
      category: marketCategory.value || undefined,
      keyword: marketKeyword.value.trim() || undefined
    });
  } catch (e) {
    message.error(errText(e));
  } finally {
    marketLoading.value = false;
  }
}

const marketColumns: DataTableColumns<AiTeamTemplate> = [
  {
    title: '模板',
    key: 'name',
    minWidth: 200,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, `${row.code} · v${row.version}`)
      ])
  },
  { title: '分类', key: 'category', width: 100, render: row => categoryLabel(row.category) },
  { title: '所属空间', key: 'spaceName', width: 150, render: row => row.spaceName || '-' },
  { title: '标签', key: 'tags', width: 150, ellipsis: { tooltip: true }, render: row => row.tags || '-' },
  {
    title: '分享',
    key: 'shareEnabled',
    width: 100,
    render: row =>
      row.shareEnabled
        ? h(NTag, { size: 'small', round: true, type: 'info' }, { default: () => '可分享' })
        : h('span', { style: 'opacity:.45;font-size:12px' }, '否')
  },
  { title: '更新时间', key: 'updatedAt', width: 165, render: row => fmtTime(row.updatedAt) },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    render: row =>
      h(
        NSpace,
        { size: 6 },
        {
          default: () => [
            h(NButton, { size: 'tiny', onClick: () => openContentPreview(row) }, { default: () => '内容' }),
            row.shareEnabled && row.shareToken
              ? h(
                  NButton,
                  {
                    size: 'tiny',
                    type: 'primary',
                    onClick: () => {
                      sharedTokenInput.value = row.shareToken || '';
                      activeTab.value = 'shared';
                      doResolveShared();
                    }
                  },
                  { default: () => '凭令牌使用' }
                )
              : null
          ]
        }
      )
  }
];

function onTabChange(key: string): void {
  if (key === 'members') loadMembers();
  if (key === 'templates') loadTemplates();
  if (key === 'market') loadMarket();
}

onMounted(async () => {
  await loadSpaces(false);
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <h2 class="ai-page-title">团队空间与模板分享协作</h2>
      <p class="ai-page-desc">
        以「租户隔离 + 空间角色 + 分享令牌」三层边界组织协作；支持空间/成员治理、模板生命周期、受控分享与模板市场。
        模板内容仅作结构化 JSON 存储与校验，不执行其中脚本或 HTML。
      </p>
    </div>

    <NAlert v-if="!canRead" type="warning" show-icon>
      当前账号缺少
      <code>{{ TEAM_SPACE_PERMS.read.code }}</code>
      权限，无法读取团队空间数据。
    </NAlert>

    <NCard v-else>
      <NTabs v-model:value="activeTab" type="line" animated @update:value="onTabChange">
        <NTabPane name="spaces" tab="团队空间">
          <div class="tab-toolbar">
            <span class="tab-hint">创建者自动获得 OWNER 角色；TEAM 空间仅成员可见，PUBLIC 空间同租户可见。</span>
            <NButton v-if="canEdit" size="small" type="primary" @click="openSpaceForm()">新建空间</NButton>
          </div>
          <NDataTable :columns="spaceColumns" :data="spaces" :loading="spacesLoading" :bordered="false" size="small" />
        </NTabPane>

        <NTabPane name="members" tab="成员角色">
          <div class="space-banner">
            <div class="space-banner-main">
              <span class="space-banner-label">当前空间</span>
              <span class="space-banner-name">{{ selectedSpace?.name || '未选择' }}</span>
              <NTag v-if="selectedSpace" size="small" round :type="roleType(selectedSpace.myRole)">
                {{ roleLabel(selectedSpace.myRole) }}
              </NTag>
            </div>
            <NSpace>
              <NSelect
                :value="selectedSpaceId"
                :options="spaces.map(s => ({ label: s.name, value: s.spaceId }))"
                size="small"
                style="width: 220px"
                placeholder="切换空间"
                @update:value="selectSpace"
              />
              <NButton v-if="canEdit && selectedSpace" size="small" type="primary" @click="openMemberForm">
                添加/调整成员
              </NButton>
            </NSpace>
          </div>
          <p class="section-tip">
            角色层级：OWNER &gt; ADMIN &gt; EDITOR &gt; VIEWER。仅 ADMIN 及以上可管理成员，不能通过成员接口授予 OWNER
            或移除创建者。
          </p>
          <NDataTable
            :columns="memberColumns"
            :data="members"
            :loading="membersLoading"
            :bordered="false"
            size="small"
          />
        </NTabPane>

        <NTabPane name="templates" tab="模板管理">
          <div class="space-banner">
            <div class="space-banner-main">
              <span class="space-banner-label">当前空间</span>
              <span class="space-banner-name">{{ selectedSpace?.name || '未选择' }}</span>
              <NTag v-if="selectedSpace" size="small" round :type="roleType(selectedSpace.myRole)">
                {{ roleLabel(selectedSpace.myRole) }}
              </NTag>
            </div>
            <NSpace>
              <NSelect
                :value="selectedSpaceId"
                :options="spaces.map(s => ({ label: s.name, value: s.spaceId }))"
                size="small"
                style="width: 220px"
                placeholder="切换空间"
                @update:value="selectSpace"
              />
              <NButton v-if="canEdit && selectedSpace" size="small" type="primary" @click="openTemplateForm()">
                新建模板
              </NButton>
            </NSpace>
          </div>
          <div class="search-bar">
            <NSelect
              v-model:value="templateCategoryFilter"
              :options="[{ label: '全部分类', value: '' }, ...CATEGORY_OPTIONS]"
              size="small"
              style="width: 180px"
              @update:value="loadTemplates"
            />
            <span class="tab-hint">仅 PUBLISHED 模板可生成分享链接；模板更新/发布/归档会使既有分享失效。</span>
          </div>
          <NDataTable
            :columns="templateColumns"
            :data="templates"
            :loading="templatesLoading"
            :bordered="false"
            size="small"
          />
        </NTabPane>

        <NTabPane name="shared" tab="分享令牌">
          <p class="section-tip">
            凭后端签发的分享令牌读取模板详情；仅当分享权限为 COPY 时，才可复制到自己有 EDITOR 及以上角色的目标空间。
          </p>
          <div class="search-bar">
            <NInput
              v-model:value="sharedTokenInput"
              size="small"
              placeholder="输入分享令牌，例如 tpl_..."
              style="width: 380px"
              @keyup.enter="doResolveShared"
            />
            <NButton size="small" type="primary" :loading="sharedLoading" @click="doResolveShared">解析令牌</NButton>
          </div>
          <div v-if="sharedResult" class="result-box">
            <div class="tag-row">
              <NTag size="small" round type="success">{{ sharedResult.name }}</NTag>
              <NTag size="small" round>{{ categoryLabel(sharedResult.category) }}</NTag>
              <NTag size="small" round>v{{ sharedResult.version }}</NTag>
              <NTag size="small" round type="info">权限：{{ permissionLabel(sharedResult.permission) }}</NTag>
              <NTag size="small" round :type="statusType(sharedResult.status)">
                {{ statusLabel(sharedResult.status) }}
              </NTag>
            </div>
            <div v-if="sharedResult.description" class="section-tip">{{ sharedResult.description }}</div>
            <h3 class="section-title">模板内容</h3>
            <pre class="json-box">{{ prettyJson(sharedResult.content) }}</pre>
            <div v-if="sharedResult.permission === 'COPY' && canEdit" class="search-bar" style="margin-top: 12px">
              <NSelect
                v-model:value="copyTargetSpaceId"
                :options="spaces.map(s => ({ label: `${s.name} (${roleLabel(s.myRole)})`, value: s.spaceId }))"
                size="small"
                style="width: 280px"
                placeholder="选择目标空间"
              />
              <NButton size="small" type="primary" :loading="copyingShare" @click="doCopyShared">
                复制到该空间（生成草稿）
              </NButton>
            </div>
            <p v-else class="section-tip">当前分享未授权 COPY 权限或缺少编辑权限，无法复制。</p>
          </div>
        </NTabPane>

        <NTabPane name="market" tab="模板市场">
          <div class="search-bar">
            <NSelect
              v-model:value="marketCategory"
              :options="[{ label: '全部分类', value: '' }, ...CATEGORY_OPTIONS]"
              size="small"
              style="width: 180px"
              @update:value="loadMarket"
            />
            <NInput
              v-model:value="marketKeyword"
              size="small"
              placeholder="搜索名称 / 描述 / 标签"
              style="width: 260px"
              clearable
              @keyup.enter="loadMarket"
            />
            <NButton size="small" type="primary" :loading="marketLoading" @click="loadMarket">搜索</NButton>
            <span class="tab-hint">展示当前租户内所有已发布（PUBLISHED）模板。</span>
          </div>
          <NDataTable :columns="marketColumns" :data="market" :loading="marketLoading" :bordered="false" size="small" />
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 空间表单 -->
    <NModal
      v-model:show="showSpaceModal"
      preset="card"
      :title="spaceForm.id ? `编辑空间 #${spaceForm.id}` : '新建团队空间'"
      style="width: 520px"
    >
      <NForm label-placement="left" label-width="96">
        <NFormItem v-if="!spaceForm.id" label="空间标识" required>
          <NInput v-model:value="spaceForm.code" maxlength="64" placeholder="2-64 位字母、数字或 _ . -，如 TEAM_OPS" />
        </NFormItem>
        <NFormItem label="空间名称" required>
          <NInput v-model:value="spaceForm.name" maxlength="128" placeholder="空间名称" />
        </NFormItem>
        <NFormItem label="可见性">
          <NSelect v-model:value="spaceForm.visibility" :options="VISIBILITY_OPTIONS" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput
            v-model:value="spaceForm.description"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="空间用途说明"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSpaceModal = false">取消</NButton>
          <NButton type="primary" :loading="savingSpace" @click="saveSpace">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 成员表单 -->
    <NModal v-model:show="showMemberModal" preset="card" title="添加/调整成员" style="width: 460px">
      <p class="form-hint">成员已存在时更新其角色；新建成员自动赋权，OWNER 角色不可通过此接口授予。</p>
      <NForm label-placement="left" label-width="96">
        <NFormItem label="用户 ID" required>
          <NInputNumber v-model:value="memberForm.userId" placeholder="系统用户 ID" class="w-full" />
        </NFormItem>
        <NFormItem label="空间角色" required>
          <NSelect v-model:value="memberForm.role" :options="ROLE_OPTIONS" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showMemberModal = false">取消</NButton>
          <NButton type="primary" :loading="savingMember" @click="saveMember">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 模板表单 -->
    <NModal
      v-model:show="showTemplateModal"
      preset="card"
      :title="templateForm.id ? `编辑模板 #${templateForm.id}` : '新建模板'"
      style="width: 680px"
    >
      <p class="form-hint">
        模板内容须为合法 JSON 对象/数组（不超过 64KB），不得包含脚本或 HTML 片段；更新后版本 +1 并使既有分享失效。
      </p>
      <NForm label-placement="left" label-width="96">
        <NFormItem v-if="!templateForm.id" label="模板标识" required>
          <NInput v-model:value="templateForm.code" maxlength="64" placeholder="2-64 位字母、数字或 _ . -" />
        </NFormItem>
        <NFormItem label="模板名称" required>
          <NInput v-model:value="templateForm.name" maxlength="128" placeholder="模板名称" />
        </NFormItem>
        <NFormItem label="分类">
          <NSelect v-model:value="templateForm.category" :options="CATEGORY_OPTIONS" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="templateForm.description" type="textarea" :rows="2" maxlength="500" />
        </NFormItem>
        <NFormItem label="标签">
          <NInput v-model:value="templateForm.tags" placeholder="逗号分隔，用于市场检索" />
        </NFormItem>
        <NFormItem
          label="内容 JSON"
          required
          :feedback="templateFormError"
          :validation-status="templateFormError ? 'error' : undefined"
        >
          <NInput v-model:value="templateForm.contentText" type="textarea" :rows="10" placeholder="结构化 JSON" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showTemplateModal = false">取消</NButton>
          <NButton type="primary" :loading="savingTemplate" @click="saveTemplate">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 模板内容查看 -->
    <NModal
      v-model:show="showContentPreview"
      preset="card"
      :title="contentPreview ? `模板内容 · ${contentPreview.name}` : '模板内容'"
      style="width: 680px"
    >
      <div v-if="contentPreview" class="tag-row">
        <NTag size="small" round>{{ categoryLabel(contentPreview.category) }}</NTag>
        <NTag size="small" round :type="statusType(contentPreview.status)">
          {{ statusLabel(contentPreview.status) }}
        </NTag>
        <NTag size="small" round>v{{ contentPreview.version }}</NTag>
        <NTag v-if="contentPreview.shareEnabled" size="small" round type="info">已分享</NTag>
      </div>
      <pre v-if="contentPreview" class="json-box">{{ prettyJson(contentPreview.content) }}</pre>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showContentPreview = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 分享表单 -->
    <NModal
      v-model:show="showShareModal"
      preset="card"
      :title="sharingTemplate ? `分享模板 · ${sharingTemplate.name}` : '分享模板'"
      style="width: 560px"
    >
      <p class="form-hint">仅已发布模板可分享；重新分享会撤销旧令牌，模板更新/归档也会使分享失效。</p>
      <NForm label-placement="left" label-width="96">
        <NFormItem label="分享权限">
          <NSelect v-model:value="shareForm.permission" :options="PERMISSION_OPTIONS" />
        </NFormItem>
        <NFormItem label="过期时间">
          <NDatePicker v-model:value="shareForm.expiresAtTs" type="datetime" clearable style="width: 240px" />
        </NFormItem>
      </NForm>
      <div v-if="lastShareUrl" class="share-url-box">
        <span style="flex: 1">{{ lastShareUrl }}</span>
        <NButton size="tiny" type="primary" @click="copyShareUrl">复制</NButton>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showShareModal = false">关闭</NButton>
          <NButton type="primary" :loading="savingShare" @click="saveShare">生成分享链接</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped src="./index.css"></style>
