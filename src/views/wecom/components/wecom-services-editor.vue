<!--
  服务页配置管理 - 编辑器组件
  
  功能：
  - 列表展示所有服务页配置
  - 新建/编辑配置（包含头部、菜单、横幅、内容区等模块）
  - 删除配置
  - 预览配置：点击"预览"按钮会跳转到 /wecom/hall/{id} 实例页面
  
  配置结构：
  - 基础信息：pageKey（唯一标识）、pageName（页面名称）、remark（备注）
  - 头部设置：welcomeText、systemName、systemSubtitle、logoUrl、themeColor、headerLinks
  - 菜单设置：menuBinding（绑定菜单）、dynamicData（是否动态数据）
  - 横幅设置：bannerCarousel、bannerApp、bannerNoticeColumn
  - 内容区设置：contentRows（多个内容行，支持应用/资讯两种类型）
  
  使用方式：
  1. 在 /wecom/edit 新建配置并保存
  2. 点击"预览"按钮，会打开 /wecom/hall/{id} 页面
  3. /wecom/hall/{id} 会根据该配置渲染完整的大厅页面
-->

<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NDivider,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type ServicePageConfigDTO,
  type ServicePageConfigPayload,
  deleteServicePageConfig,
  fetchServicePageConfigById,
  fetchServicePageConfigList,
  saveServicePageConfig
} from '@/service/api/modules/servicePageConfig';
import { type MenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';
import { fetchActiveCarousels } from '@/service/api/carousel';
import { $t } from '@/locales';

const message = useMessage();
const router = useRouter();

defineOptions({ name: 'WecomServicesEditor' });

// ==================== 列表 ====================
interface TableRow {
  id: string;
  pageKey: string;
  pageName: string;
  updateTime: string;
  configJson?: string;
  remark?: string;
}

const loading = ref(false);
const tableData = ref<TableRow[]>([]);
const searchPageKey = ref('');
const searchPageName = ref('');

/** 加载配置列表 */
async function loadList() {
  loading.value = true;
  try {
    const res = await fetchServicePageConfigList({
      pageKey: searchPageKey.value || undefined,
      pageName: searchPageName.value || undefined,
      pageNum: 1,
      pageSize: 100
    });
    const raw = res as any;
    const rows = (raw?.rows || raw?.data?.rows || []) as TableRow[];
    // 历史数据可能没有 updateTime，按雪花 ID 倒序兜底，保证新建配置始终排在最上方。
    tableData.value = [...rows].sort((a, b) => {
      const timeA = a.updateTime ? new Date(a.updateTime).getTime() : 0;
      const timeB = b.updateTime ? new Date(b.updateTime).getTime() : 0;
      if (timeA !== timeB) return timeB - timeA;
      try {
        return BigInt(b.id) > BigInt(a.id) ? 1 : BigInt(b.id) < BigInt(a.id) ? -1 : 0;
      } catch {
        return String(b.id).localeCompare(String(a.id));
      }
    });
  } catch (e) {
    console.error('加载列表失败', e);
  } finally {
    loading.value = false;
  }
}

/** 表格列定义 */
const columns = computed<DataTableColumns<TableRow>>(() => [
  { title: $t('wecom.colPageKey'), key: 'pageKey', width: 220, ellipsis: { tooltip: true } },
  { title: $t('wecom.colPageName'), key: 'pageName', width: 220 },
  {
    title: $t('wecom.colUpdateTime'),
    key: 'updateTime',
    width: 200,
    render: row => row.updateTime || '—'
  },
  {
    title: $t('wecom.colActions'),
    key: 'actions',
    width: 280,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        {},
        {
          default: () => [
            // 预览按钮：跳转到 /wecom/hall/{id} 实例页面
            h(
              NButton,
              { size: 'small', type: 'info', onClick: () => handlePreview(row) },
              { default: () => $t('wecom.preview') }
            ),
            h(
              NButton,
              { size: 'small', type: 'primary', onClick: () => openEdit(row) },
              { default: () => $t('common.edit') }
            ),
            h(
              NPopconfirm,
              { onPositiveClick: () => handleDelete(row.id) },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
                default: () => $t('wecom.confirmDeleteConfig')
              }
            )
          ]
        }
      )
  }
]);

/** 删除配置 */
async function handleDelete(id: string) {
  await deleteServicePageConfig(id);
  message.success($t('common.deleteSuccess'));
  await loadList();
}

/** 预览配置：在新浏览器标签页打开实例页面，不离开当前配置列表 */
function handlePreview(row: TableRow) {
  const href = router.resolve({ path: `/wecom/hall/${row.id}` }).href;
  window.open(href, '_blank', 'noopener,noreferrer');
}

// ==================== 表单弹窗 ====================
const showModal = ref(false);
const formLoading = ref(false);
const isEdit = ref(false);

const formData = reactive({
  id: '',
  pageKey: '',
  pageName: '',
  remark: ''
});

// 编辑器内嵌字段（保存在 configJson 里）
const welcomeText = ref('');
const systemName = ref('');
const systemSubtitle = ref('');
const themeColor = ref('');
const logoUrl = ref('');
const menuBinding = ref('');
const dynamicData = ref(true);

/** 菜单设置下拉数据，来源与 /menu-admin/home 一致 */
const menuLoading = ref(false);
const menuOptions = ref<Array<{ label: string; value: string }>>([]);

/**
 * 文件服务需要走 Vite 的 /dev-api 代理；直接请求 /admin 会落到前端开发服务器而导致图片 404。
 */
function resolveFileUrl(path?: string) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  // 与登录页面 Logo 一致，直接使用统一附件返回的静态资源 fileHref。
  const normalized = path.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

/** 加载菜单管理中的菜单类型，保存字符串 ID，避免大整数精度丢失 */
async function loadMenuOptions() {
  menuLoading.value = true;
  try {
    const res = await fetchGetMenuTypeList();
    const raw = (res as any)?.data ?? res;
    const rows: MenuType[] = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
    menuOptions.value = rows
      .map(item => ({
        label: item.name || $t('wecom.menuFallback', { id: item.idStr || item.id || item.menuTypeId || '' }),
        value: String(item.idStr || item.id || item.menuTypeId || '')
      }))
      .filter(item => Boolean(item.value));
  } catch (e) {
    console.error('加载菜单列表失败', e);
    menuOptions.value = [];
  } finally {
    menuLoading.value = false;
  }
}
const bannerCarousel = ref('');
const bannerApp = ref('');
const bannerNoticeColumn = ref('');

interface LinkRow {
  id: number;
  name: string;
  url: string;
}
const headerLinks = ref<LinkRow[]>([{ id: 1, name: '', url: '' }]);

interface ContentRow {
  id: number;
  kind: 'app' | 'info';
  title: string;
  app: string;
  column: string;
  moreUrl: string;
  style: string;
  repeatable: boolean;
  label: string;
  appPlaceholder: string;
  columnPlaceholder: string;
  titlePlaceholder: string;
}

// 默认内容行配置
const defaultContentRows: ContentRow[] = [
  {
    id: 1,
    kind: 'app',
    title: '',
    app: '',
    column: '',
    moreUrl: '',
    style: $t('wecom.optValStyleSquare'),
    repeatable: true,
    label: $t('wecom.rowLabelHighFreq'),
    appPlaceholder: $t('wecom.rowAppPlaceholder'),
    columnPlaceholder: '',
    titlePlaceholder: $t('wecom.rowTitlePhHighFreq')
  },
  {
    id: 2,
    kind: 'app',
    title: '',
    app: '',
    column: '',
    moreUrl: '',
    style: $t('wecom.optValStyleSquare'),
    repeatable: true,
    label: $t('wecom.rowLabelTheme'),
    appPlaceholder: $t('wecom.rowAppPlaceholder'),
    columnPlaceholder: '',
    titlePlaceholder: $t('wecom.rowTitlePhTheme')
  },
  {
    id: 3,
    kind: 'info',
    title: '',
    app: '',
    column: '',
    moreUrl: '',
    style: '',
    repeatable: false,
    label: $t('wecom.rowLabelInfo'),
    appPlaceholder: '',
    columnPlaceholder: $t('wecom.rowColumnPhInfo'),
    titlePlaceholder: $t('wecom.rowTitlePhInfo')
  },
  {
    id: 4,
    kind: 'info',
    title: '',
    app: '',
    column: '',
    moreUrl: '',
    style: '',
    repeatable: false,
    label: $t('wecom.rowLabelPolicy'),
    appPlaceholder: '',
    columnPlaceholder: $t('wecom.rowColumnPhPolicy'),
    titlePlaceholder: $t('wecom.rowTitlePhPolicy')
  },
  {
    id: 5,
    kind: 'app',
    title: '',
    app: '',
    column: '',
    moreUrl: '',
    style: $t('wecom.optValStyleSquare'),
    repeatable: true,
    label: $t('wecom.rowLabelConvenience'),
    appPlaceholder: $t('wecom.rowAppPlaceholder'),
    columnPlaceholder: '',
    titlePlaceholder: $t('wecom.rowTitlePhConvenience')
  }
];
const contentRows = ref<ContentRow[]>(defaultContentRows.map(r => ({ ...r })));

// 选项数据
const appOptions = [
  { label: $t('wecom.appGovHall'), value: $t('wecom.optValGovHall') },
  { label: $t('wecom.appHighFreqEntry'), value: $t('wecom.optValHighFreqEntry') },
  { label: $t('wecom.appThemeService'), value: $t('wecom.optValThemeService') },
  { label: $t('wecom.appConvenience'), value: $t('wecom.optValConvenience') },
  { label: $t('wecom.appInfoCenter'), value: $t('wecom.optValInfoCenter') },
  { label: $t('wecom.appPolicyExpress'), value: $t('wecom.optValPolicyExpress') },
  { label: $t('wecom.appServiceSupport'), value: $t('wecom.optValServiceSupport') }
];
const columnOptions = [
  { label: $t('wecom.colNotice'), value: $t('wecom.optValNotice') },
  { label: $t('wecom.colInfoColumn'), value: $t('wecom.optValInfoColumn') },
  { label: $t('wecom.colPolicyColumn'), value: $t('wecom.optValPolicyColumn') },
  { label: $t('wecom.colGovDynamic'), value: $t('wecom.optValGovDynamic') },
  { label: $t('wecom.colGuide'), value: $t('wecom.optValGuide') }
];
const styleOptions = [
  { label: $t('wecom.styleSquare'), value: $t('wecom.optValStyleSquare') },
  { label: $t('wecom.styleRect'), value: $t('wecom.optValStyleRect') },
  { label: $t('wecom.styleCard'), value: $t('wecom.optValStyleCard') }
];
const carouselOptions = ref<Array<{ label: string; value: string }>>([]);
const carouselLoading = ref(false);

/** 加载轮播管理中的启用轮播；配置中保存轮播 ID，名称修改后绑定关系仍然有效。 */
async function loadCarouselOptions() {
  carouselLoading.value = true;
  try {
    const list = await fetchActiveCarousels();
    carouselOptions.value = list
      .filter(item => item.id !== undefined && item.id !== null)
      .map(item => ({
        label: item.title || item.name || $t('wecom.carouselFallback', { n: item.id }),
        value: String(item.id)
      }));
  } catch (e) {
    console.error('加载轮播图列表失败', e);
    carouselOptions.value = [];
  } finally {
    carouselLoading.value = false;
  }
}

let _idCounter = 1000;
function nextId() {
  return ++_idCounter;
}

function canRemoveContentRow(row: ContentRow): boolean {
  if (!row.repeatable) return false;
  return contentRows.value.filter(r => r.label === row.label).length > 1;
}

function addHeaderLink(index: number) {
  headerLinks.value.splice(index + 1, 0, { id: nextId(), name: '', url: '' });
}
function removeHeaderLink(index: number) {
  if (headerLinks.value.length === 1) return;
  headerLinks.value.splice(index, 1);
}
function addContentRow(index: number) {
  const source = contentRows.value[index];
  if (!source.repeatable) return;
  contentRows.value.splice(index + 1, 0, { ...source, id: nextId(), title: '', app: '', column: '', moreUrl: '' });
}
function removeContentRow(index: number) {
  if (contentRows.value.length === 1) return;
  contentRows.value.splice(index, 1);
}

// Logo 上传配置 - 使用统一附件上传接口
const logoUploading = ref(false);

/** 将统一上传返回值中的 fileHref 标准化为可直接作为 img src 的资源路径。 */
function getUploadedFileHref(payload: FileInfo | FileInfo[] | unknown): string {
  const fileInfo = Array.isArray(payload) ? payload[0] : payload;
  return fileInfo && typeof fileInfo === 'object' && 'fileHref' in fileInfo
    ? String((fileInfo as FileInfo).fileHref || '')
    : '';
}

const logoUploadProps = {
  accept: 'image/*',
  showFileList: false,
  customRequest: async ({
    file,
    onFinish,
    onError
  }: {
    file: { file: File | null };
    onFinish: () => void;
    onError: () => void;
  }) => {
    // 防止快速点击或上传组件状态未结束时重复提交同一文件。
    if (logoUploading.value || !file.file) return;
    logoUploading.value = true;
    try {
      // 与登录页面 Logo 完全复用同一个统一附件上传封装和 home 模块目录。
      const uploaded = await uploadFile(file.file, 'home');
      const fileHref = getUploadedFileHref(uploaded);
      if (!fileHref) {
        throw new Error($t('wecom.errUploadNoFileHref'));
      }
      logoUrl.value = fileHref;
      onFinish();
      message.success($t('wecom.logoUploadSuccess'));
    } catch (e) {
      console.error('logo上传失败', e);
      onError();
      message.error(e instanceof Error ? e.message : $t('wecom.logoUploadFailed'));
    } finally {
      logoUploading.value = false;
    }
  }
};

/** 构建配置 JSON */
function buildConfigJson() {
  return JSON.stringify(
    {
      welcomeText: welcomeText.value,
      systemName: systemName.value,
      systemSubtitle: systemSubtitle.value,
      themeColor: themeColor.value,
      logoUrl: logoUrl.value,
      menuBinding: menuBinding.value,
      dynamicData: dynamicData.value,
      bannerCarousel: bannerCarousel.value,
      bannerApp: bannerApp.value,
      bannerNoticeColumn: bannerNoticeColumn.value,
      headerLinks: headerLinks.value.map(({ id, ...rest }) => rest),
      contentRows: contentRows.value.map(({ id, ...rest }) => rest)
    },
    null,
    2
  );
}

/** HTML 实体解码 - 兼容旧数据中被 XSS 过滤器转义的字符 */
function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#xff1a;/g, '：')
    .replace(/&#xff08;/g, '（')
    .replace(/&#xff09;/g, '）')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)));
}

/** 解析配置 JSON */
function parseConfigJson(jsonText?: string) {
  if (!jsonText) return;
  try {
    let cleaned = jsonText.trim();
    // 兼容旧数据：如果包含 HTML 实体，先解码
    if (cleaned.includes('&#')) {
      cleaned = decodeHtmlEntities(cleaned);
    }
    const data = JSON.parse(cleaned) as Record<string, any>;
    welcomeText.value = data.welcomeText || '';
    systemName.value = data.systemName || '';
    systemSubtitle.value = data.systemSubtitle || '';
    themeColor.value = data.themeColor || '';
    logoUrl.value = data.logoUrl || '';
    menuBinding.value = data.menuBinding || '';
    dynamicData.value = data.dynamicData ?? true;
    bannerCarousel.value = data.bannerCarousel || '';
    bannerApp.value = data.bannerApp || '';
    bannerNoticeColumn.value = data.bannerNoticeColumn || '';

    // 解析头部链接
    if (Array.isArray(data.headerLinks) && data.headerLinks.length) {
      headerLinks.value = data.headerLinks.map((item: any) => ({
        id: nextId(),
        name: item.name || '',
        url: item.url || ''
      }));
    }

    // 解析内容行
    if (Array.isArray(data.contentRows) && data.contentRows.length) {
      contentRows.value = data.contentRows.map((item: any) => ({
        id: nextId(),
        kind: item.kind || 'app',
        title: item.title || '',
        app: item.app || '',
        column: item.column || '',
        moreUrl: item.moreUrl || '',
        style: item.style || '',
        repeatable: Boolean(item.repeatable),
        label: item.label || '',
        appPlaceholder: item.appPlaceholder || '',
        columnPlaceholder: item.columnPlaceholder || '',
        titlePlaceholder: item.titlePlaceholder || ''
      }));
    }
  } catch (e) {
    console.error('[parseConfigJson] parse failed:', e, 'raw:', jsonText?.substring(0, 200));
  }
}

/** 重置表单 */
function resetForm() {
  formData.id = '';
  formData.pageKey = '';
  formData.pageName = '';
  formData.remark = '';
  welcomeText.value = '';
  systemName.value = '';
  systemSubtitle.value = '';
  themeColor.value = '';
  logoUrl.value = '';
  menuBinding.value = '';
  dynamicData.value = true;
  bannerCarousel.value = '';
  bannerApp.value = '';
  bannerNoticeColumn.value = '';
  headerLinks.value = [{ id: 1, name: '', url: '' }];
  contentRows.value = defaultContentRows.map(r => ({ ...r }));
}

/** 打开新建 */
function openCreate() {
  isEdit.value = false;
  resetForm();
  showModal.value = true;
}

/** 打开编辑 */
async function openEdit(row: TableRow) {
  isEdit.value = true;
  resetForm();
  formData.id = row.id;
  formData.pageKey = row.pageKey;
  formData.pageName = row.pageName;
  formData.remark = row.remark || '';
  showModal.value = true;
  formLoading.value = true;
  try {
    const res = await fetchServicePageConfigById(row.id);
    const data = ((res as any)?.data ?? res) as ServicePageConfigDTO;
    if (data) {
      formData.remark = data.remark || formData.remark || '';
      parseConfigJson(data.configJson || row.configJson);
    }
  } catch (e) {
    console.error('加载配置详情失败', e);
  } finally {
    formLoading.value = false;
  }
}

/** 保存配置 */
async function handleSave() {
  if (!formData.pageKey || !formData.pageName) {
    message.warning($t('wecom.msgFillPageKeyAndName'));
    return;
  }
  formLoading.value = true;
  try {
    const payload: ServicePageConfigPayload = {
      id: formData.id || undefined,
      pageKey: formData.pageKey,
      pageName: formData.pageName,
      configJson: buildConfigJson(),
      remark: formData.remark
    };
    await saveServicePageConfig(payload);
    message.success(isEdit.value ? $t('common.updateSuccess') : $t('common.addSuccess'));
    showModal.value = false;
    await loadList();
  } catch (e) {
    console.error('保存配置失败', e);
    throw e;
  } finally {
    formLoading.value = false;
  }
}

// 页面加载时加载列表
onMounted(() => {
  loadList();
  loadMenuOptions();
  loadCarouselOptions();
});
</script>

<template>
  <div class="service-editor-page">
    <NCard :title="$t('wecom.configListTitle')" :bordered="false">
      <template #header-extra>
        <NSpace>
          <NInput
            v-model:value="searchPageKey"
            :placeholder="$t('wecom.searchByPageKey')"
            clearable
            style="width: 180px"
            @clear="loadList"
          />
          <NInput
            v-model:value="searchPageName"
            :placeholder="$t('wecom.searchByPageName')"
            clearable
            style="width: 180px"
            @clear="loadList"
          />
          <NButton @click="loadList">{{ $t('common.search') }}</NButton>
          <NButton type="primary" @click="openCreate">{{ $t('common.add') }}</NButton>
        </NSpace>
      </template>
      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :bordered="false"
        :single-line="false"
        size="small"
      />
    </NCard>

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="showModal"
      preset="card"
      :title="isEdit ? $t('wecom.editConfig') : $t('wecom.createConfig')"
      style="width: 1280px"
      :mask-closable="false"
    >
      <div class="modal-body">
        <!-- 基本信息 -->
        <div class="form-section">
          <div class="section-label">{{ $t('wecom.basicInformation') }}：</div>
          <div class="section-fields">
            <div class="grid-3">
              <NInput
                v-model:value="formData.pageKey"
                :placeholder="$t('wecom.pageKeyPlaceholder')"
                :disabled="isEdit"
              />
              <NInput v-model:value="formData.pageName" :placeholder="$t('wecom.pageNamePlaceholder')" />
              <NInput v-model:value="formData.remark" :placeholder="$t('wecom.remarkPlaceholder')" />
            </div>
          </div>
        </div>

        <NDivider />

        <!-- 头部设置 -->
        <div class="form-section">
          <div class="section-label">{{ $t('wecom.headerSettings') }}：</div>
          <div class="section-fields">
            <div class="grid-3">
              <NInput v-model:value="welcomeText" :placeholder="$t('wecom.welcomeTextPlaceholder')" />
              <NInput v-model:value="systemName" :placeholder="$t('wecom.systemNamePlaceholder')" />
              <NInput v-model:value="systemSubtitle" :placeholder="$t('wecom.systemSubtitlePlaceholder')" />
            </div>
            <div class="theme-row">
              <NColorPicker
                v-model:value="themeColor"
                :show-alpha="false"
                :placeholder="$t('wecom.themeColorPlaceholder')"
                style="width: 180px"
              />
              <NButton tertiary size="small" @click="themeColor = ''">{{ $t('common.clear') }}</NButton>
              <span class="theme-hint">{{ $t('wecom.themeHint') }}</span>
              <NUpload v-bind="logoUploadProps" :disabled="logoUploading">
                <NButton :loading="logoUploading" :disabled="logoUploading">{{ $t('wecom.uploadLogo') }}</NButton>
              </NUpload>
              <img v-if="logoUrl" :src="resolveFileUrl(logoUrl)" class="logo-preview" alt="logo" />
            </div>
            <div class="links-stack">
              <div v-for="(link, index) in headerLinks" :key="link.id" class="link-row">
                <NInput v-model:value="link.name" :placeholder="$t('wecom.linkNamePlaceholder')" style="width: 200px" />
                <NInput v-model:value="link.url" :placeholder="$t('wecom.linkUrlPlaceholder')" style="flex: 1" />
                <NButton circle quaternary @click="addHeaderLink(index)"><span class="plus-icon">+</span></NButton>
                <NButton v-if="headerLinks.length > 1" circle quaternary type="error" @click="removeHeaderLink(index)">
                  <span class="plus-icon">−</span>
                </NButton>
              </div>
            </div>
          </div>
        </div>

        <NDivider />

        <!-- 菜单设置 -->
        <div class="form-section">
          <div class="section-label">{{ $t('wecom.menuSettings') }}：</div>
          <div class="section-fields">
            <div class="menu-dynamic-row">
              <NSelect
                v-model:value="menuBinding"
                :options="menuOptions"
                :loading="menuLoading"
                :placeholder="$t('wecom.selectMenuPlaceholder')"
                filterable
                clearable
                style="flex: 1"
              />
              <div class="dynamic-inline">
                <span class="dynamic-label">{{ $t('wecom.dynamicData') }}：</span>
                <NSwitch v-model:value="dynamicData" />
              </div>
            </div>
          </div>
        </div>

        <NDivider />

        <!-- 横幅设置 -->
        <div class="form-section">
          <div class="section-label">{{ $t('wecom.bannerSettings') }}：</div>
          <div class="section-fields">
            <div class="grid-3">
              <NSelect
                v-model:value="bannerCarousel"
                :options="carouselOptions"
                :loading="carouselLoading"
                :placeholder="$t('wecom.selectCarouselPlaceholder')"
                clearable
              />
              <NSelect
                v-model:value="bannerApp"
                :options="appOptions"
                :placeholder="$t('wecom.selectAppPlaceholder')"
                clearable
              />
              <NSelect
                v-model:value="bannerNoticeColumn"
                :options="columnOptions"
                :placeholder="$t('wecom.selectNoticeColumnPlaceholder')"
                clearable
              />
            </div>
          </div>
        </div>

        <NDivider />

        <!-- 内容区设置 -->
        <div class="form-section">
          <div class="section-label">{{ $t('wecom.contentSettings') }}：</div>
          <div class="section-fields">
            <div class="content-stack">
              <div v-for="(row, index) in contentRows" :key="row.id" class="content-row">
                <div class="row-label-inline">{{ row.label }}</div>
                <NInput v-model:value="row.title" :placeholder="row.titlePlaceholder" style="width: 240px" />
                <NSelect
                  v-if="row.kind === 'app'"
                  v-model:value="row.app"
                  :options="appOptions"
                  :placeholder="row.appPlaceholder"
                  style="width: 200px"
                  clearable
                />
                <NSelect
                  v-else
                  v-model:value="row.column"
                  :options="columnOptions"
                  :placeholder="row.columnPlaceholder"
                  style="width: 200px"
                  clearable
                />
                <NInput
                  v-model:value="row.moreUrl"
                  :placeholder="$t('wecom.moreUrlPlaceholder')"
                  style="flex: 1; min-width: 160px"
                />
                <NSelect
                  v-if="row.kind === 'app'"
                  v-model:value="row.style"
                  :options="styleOptions"
                  style="width: 160px"
                />
                <NButton v-if="row.repeatable" circle quaternary type="primary" @click="addContentRow(index)">
                  <span class="plus-icon">+</span>
                </NButton>
                <div v-else style="width: 28px" />
                <NButton
                  v-if="canRemoveContentRow(row)"
                  circle
                  quaternary
                  type="error"
                  @click="removeContentRow(index)"
                >
                  <span class="plus-icon">−</span>
                </NButton>
                <div v-else style="width: 28px" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showModal = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="formLoading" @click="handleSave">{{ $t('common.save') }}</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.service-editor-page {
  min-height: 100%;
  background: var(--fill-3);
  padding: 0;
  color: var(--text-1);
}
.modal-body {
  max-height: 70vh;
  overflow-y: auto;
}
.form-section {
  display: grid;
  grid-template-columns: 110px 1fr;
  align-items: start;
}
.section-label {
  padding-top: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  text-align: right;
  padding-right: 14px;
  white-space: nowrap;
}
.section-fields {
  min-width: 0;
}
.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 12px;
}
.theme-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.theme-hint {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}
.logo-preview {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid var(--line-color);
}
.links-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.menu-dynamic-row {
  display: flex;
  align-items: center;
  gap: 16px;
}
.dynamic-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dynamic-label {
  font-size: 14px;
  color: var(--text-2);
}
.link-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.content-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.content-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.row-label-inline {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-2);
  white-space: nowrap;
  min-width: 120px;
}
.plus-icon {
  font-size: 20px;
  font-weight: 300;
  line-height: 1;
}
@media (max-width: 1280px) {
  .grid-3 {
    grid-template-columns: 1fr;
  }
  .form-section {
    grid-template-columns: 1fr;
  }
  .section-label {
    text-align: left;
    padding-right: 0;
    padding-bottom: 8px;
  }
  .content-row {
    flex-direction: column;
    align-items: stretch;
  }
  .row-label-inline {
    min-width: 0;
  }
}
</style>
