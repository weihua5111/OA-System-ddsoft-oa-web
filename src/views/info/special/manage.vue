<script setup lang="ts">
/**
 * 信息平台 - 专题管理页（管理员）
 * 路由：/info/special/manage
 * 依赖：/fe/info-c/special/{page,detail,save,delete,status}（后端 InfoSpecialController，写操作按 LoginHelper 管理员口径拦截）。
 * 约束：
 * 1) 后端全局 Jackson 开了 write-numbers-as-strings，sort/font_size 下发为字符串，绑 NInputNumber 前必须 Number()；
 * 2) status 与 is_display 是同一运营口径的冗余双列（门户口径要求两者同时为 1），页面只给一个「启用」开关，
 *    两者同步由后端 save/setStatus 负责；
 * 3) 编辑时以详情接口的全字段记录作表单底稿——关联应用、选栏配置等本页不渲染的配置会原样回传，
 *    避免出现「改个名字把门户配置清空」的隐性丢数据。
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NColorPicker,
  NDataTable,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import {
  deleteInfoSpecial,
  fetchInfoSpecialDetail,
  fetchInfoSpecialPage,
  saveInfoSpecial,
  saveInfoSpecialStatus
} from '@/service/api/info/special';
import type { InfoSpecial, InfoSpecialSave } from '@/service/api/info/types';
import { uploadFile } from '@/service/api/system/personal-setting';
import { useAuth } from '@/hooks/business/auth';
import { formatTime, requestErrorText, resolveMediaUrl, settleRequest } from '@/utils/info';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_special_manage），不能用 PascalCase
defineOptions({ name: 'info_special_manage' });

const auth = useAuth();
const message = useMessage();

/** 后端写接口按管理员口径拦截，非管理员只给只读视图 */
const canManage = computed(() => auth.hasRole(['admin', 'superadmin']));

const list = ref<InfoSpecial[]>([]);
const loading = ref(false);
const keyword = ref('');
const statusFilter = ref<string | null>(null);
const pageNo = ref(1);
const pageSize = ref(20);
const total = ref(0);

const showModal = ref(false);
const saving = ref(false);
/** 表单底稿：完整记录，未渲染的字段原样保留 */
const form = ref<InfoSpecialSave>(createEmptyForm());
/** 非空表示编辑已有专题 */
const editingId = ref('');
/** 封面图存库为逗号分隔串，编辑时以数组维护 */
const coverImages = ref<string[]>([]);

const statusOptions = [
  { label: '启用', value: '1' },
  { label: '停用', value: '0' }
];

/** 背景类型取值来自 DDL 注释：0无 1色 2图 */
const backgroundTypeOptions = [
  { label: '无', value: '0' },
  { label: '颜色', value: '1' },
  { label: '图片', value: '2' }
];

function createEmptyForm(): InfoSpecialSave {
  return {
    specialName: '',
    topicCategory: '',
    title: '',
    description: '',
    color: '#2080f0',
    fontSize: '16',
    style: '1',
    titleBackground: '2',
    titleBackgroundColor: '',
    titleBackgroundImageUrl: '',
    coverImageUrl: '',
    logoImageUrl: '',
    sort: 0,
    status: '1'
  };
}

async function loadList() {
  loading.value = true;
  try {
    const { data, error } = await fetchInfoSpecialPage({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      status: statusFilter.value || undefined,
      keyword: keyword.value.trim() || undefined
    });
    if (error) {
      message.error(error.message || '专题列表加载失败');
      return;
    }
    list.value = data?.list ?? [];
    total.value = Number(data?.total) || 0;
  } catch {
    message.error('专题列表加载失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pageNo.value = 1;
  loadList();
}

function handleReset() {
  keyword.value = '';
  statusFilter.value = null;
  pageNo.value = 1;
  loadList();
}

function handlePageChange(page: number) {
  pageNo.value = page;
  loadList();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNo.value = 1;
  loadList();
}

function handleCreate() {
  editingId.value = '';
  form.value = createEmptyForm();
  coverImages.value = [];
  showModal.value = true;
}

async function handleEdit(row: InfoSpecial) {
  const result = await settleRequest(() => fetchInfoSpecialDetail(row.id));
  const data = result.ok ? result.data : null;
  if (!data) {
    message.error(result.ok ? '后端未返回专题详情' : requestErrorText(result.error, '专题详情加载失败'));
    return;
  }
  editingId.value = String(data.id);
  form.value = {
    ...data,
    specialName: data.specialName ?? '',
    // 数值字段以字符串下发：sort 绑 NInputNumber 要 number，font_size 存的是 varchar 要回字符串
    sort: Number(data.sort ?? 0),
    fontSize: data.fontSize === undefined || data.fontSize === null ? '' : String(data.fontSize)
  };
  coverImages.value = (data.coverImageUrl || '').split(',').filter(Boolean);
  showModal.value = true;
}

function closeModal() {
  showModal.value = false;
}

/** 图片上传与文章封面同源：文件管理器目录，取返回的 fileHref 入库 */
async function uploadImage(rawFile: File): Promise<string> {
  const uploaded = await uploadFile(rawFile, 'filemanager');
  const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  return info?.fileHref ? String(info.fileHref) : '';
}

async function handleCoverUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File | null;
  if (!rawFile) return;
  try {
    const href = await uploadImage(rawFile);
    if (!href) {
      message.error('封面图上传失败');
      return;
    }
    coverImages.value = [...coverImages.value, href];
    message.success('封面图上传成功');
  } catch {
    message.error('封面图上传失败');
  }
}

async function handleSingleImageUpload(
  field: 'logoImageUrl' | 'titleBackgroundImageUrl',
  { file }: { file: UploadFileInfo }
) {
  const rawFile = file.file as File | null;
  if (!rawFile) return;
  try {
    const href = await uploadImage(rawFile);
    if (!href) {
      message.error('图片上传失败');
      return;
    }
    form.value[field] = href;
    message.success('图片上传成功');
  } catch {
    message.error('图片上传失败');
  }
}

function onCoverUploadRequest(options: { file: UploadFileInfo }) {
  handleCoverUpload(options);
}

function onLogoUploadRequest(options: { file: UploadFileInfo }) {
  handleSingleImageUpload('logoImageUrl', options);
}

function onTitleBgUploadRequest(options: { file: UploadFileInfo }) {
  handleSingleImageUpload('titleBackgroundImageUrl', options);
}

async function handleSave() {
  if (!form.value.specialName?.trim()) {
    message.warning('请填写专题名称');
    return;
  }
  saving.value = true;
  try {
    const payload: InfoSpecialSave = {
      ...form.value,
      specialName: form.value.specialName.trim(),
      coverImageUrl: coverImages.value.join(',')
    };
    if (editingId.value) {
      payload.id = editingId.value;
    } else {
      delete payload.id;
    }
    const result = await settleRequest(() => saveInfoSpecial(payload));
    if (!result.ok) {
      message.error(requestErrorText(result.error, '专题保存失败'));
      return;
    }
    message.success(editingId.value ? '专题已更新' : '专题已创建');
    closeModal();
    await loadList();
  } finally {
    saving.value = false;
  }
}

async function handleToggleStatus(row: InfoSpecial) {
  const next = row.status === '1' ? '0' : '1';
  const result = await settleRequest(() => saveInfoSpecialStatus(row.id, next));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '状态切换失败'));
    return;
  }
  message.success(next === '1' ? '专题已启用' : '专题已停用');
  await loadList();
}

async function handleDelete(row: InfoSpecial) {
  const result = await settleRequest(() => deleteInfoSpecial(row.id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '专题删除失败'));
    return;
  }
  message.success('专题已删除');
  // 删掉当页最后一条要回退一页，否则停在空页上像是「列表没刷出来」
  if (list.value.length === 1 && pageNo.value > 1) {
    pageNo.value -= 1;
  }
  await loadList();
}

const columns = computed<DataTableColumns<InfoSpecial>>(() => {
  const base: DataTableColumns<InfoSpecial> = [
    { title: '专题名称', key: 'specialName', minWidth: 160 },
    { title: '专题分类', key: 'topicCategory', width: 120 },
    {
      title: '封面',
      key: 'coverImageUrl',
      width: 90,
      render: row => {
        const first = (row.coverImageUrl || '').split(',')[0];
        if (!first) return null;
        return h('img', { src: resolveMediaUrl(first), class: 'cell-thumb', alt: '专题封面' });
      }
    },
    { title: '排序', key: 'sort', width: 70 },
    {
      title: '状态',
      key: 'status',
      width: 90,
      render: row =>
        h(NTag, { size: 'small', type: row.status === '1' ? 'success' : 'default' }, () =>
          row.status === '1' ? '启用' : '停用'
        )
    },
    { title: '创建人', key: 'createName', width: 110 },
    { title: '创建时间', key: 'createTime', width: 150, render: row => formatTime(row.createTime) }
  ];

  if (!canManage.value) return base;

  return [
    ...base,
    {
      title: '操作',
      key: 'actions',
      width: 220,
      render: row => [
        h(NButton, { size: 'small', quaternary: true, type: 'primary', onClick: () => handleEdit(row) }, () => '编辑'),
        h(NButton, { size: 'small', quaternary: true, onClick: () => handleToggleStatus(row) }, () =>
          row.status === '1' ? '停用' : '启用'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDelete(row) },
          {
            trigger: () => h(NButton, { size: 'small', quaternary: true, type: 'error' }, () => '删除'),
            default: () => `删除专题「${row.specialName}」？专题下的文章不会被删除。`
          }
        )
      ]
    }
  ];
});

onMounted(loadList);
</script>

<template>
  <div class="info-special-manage">
    <div class="filter-bar">
      <div class="filter-item">
        <span class="filter-label">专题名称</span>
        <NInput
          :value="keyword"
          placeholder="请输入专题名称"
          clearable
          style="width: 200px"
          @update:value="(val: string) => (keyword = val)"
          @keyup.enter="handleSearch"
        />
      </div>
      <div class="filter-item">
        <span class="filter-label">状态</span>
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          placeholder="全部"
          clearable
          style="width: 120px"
          @update:value="(val: string | null) => (statusFilter = val)"
        />
      </div>
      <div class="filter-actions">
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton v-if="canManage" type="primary" ghost @click="handleCreate">新建专题</NButton>
      </div>
    </div>

    <NDataTable
      :columns="columns"
      :data="list"
      :row-key="(row: InfoSpecial) => row.id"
      :loading="loading"
      :bordered="false"
      size="large"
      remote
      striped
      :pagination="{
        page: pageNo,
        pageSize,
        itemCount: total,
        showSizePicker: true,
        pageSizes: [10, 20, 50]
      }"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <NModal :show="showModal" preset="card" title="专题配置" style="width: 720px" @update:show="closeModal">
      <div class="form-grid">
        <div class="form-row">
          <label class="form-label required">专题名称</label>
          <NInput
            :value="form.specialName"
            placeholder="请输入专题名称"
            maxlength="50"
            @update:value="(val: string) => (form.specialName = val)"
          />
        </div>
        <div class="form-row">
          <label class="form-label">专题分类</label>
          <NInput
            :value="form.topicCategory"
            placeholder="请输入专题分类"
            maxlength="30"
            @update:value="(val: string) => (form.topicCategory = val)"
          />
        </div>
        <div class="form-row">
          <label class="form-label">专题页标题</label>
          <NInput
            :value="form.title"
            placeholder="请输入专题页标题"
            maxlength="50"
            @update:value="(val: string) => (form.title = val)"
          />
        </div>
        <div class="form-row form-row-full">
          <label class="form-label">专题简介</label>
          <NInput
            :value="form.description"
            type="textarea"
            :rows="3"
            placeholder="专题详情页标题下方展示的简介"
            @update:value="(val: string) => (form.description = val)"
          />
        </div>

        <div class="form-row">
          <label class="form-label">主题颜色</label>
          <NColorPicker :value="form.color" :modes="['hex']" @update:value="(val: string) => (form.color = val)" />
        </div>
        <div class="form-row">
          <label class="form-label">正文字号（px）</label>
          <NInputNumber
            :value="Number(form.fontSize || 0)"
            :min="12"
            :max="48"
            @update:value="(val: number | null) => (form.fontSize = val === null ? '' : String(val))"
          />
        </div>
        <div class="form-row">
          <label class="form-label">排序号</label>
          <NInputNumber :value="form.sort" :min="0" @update:value="(val: number | null) => (form.sort = val ?? 0)" />
        </div>
        <div class="form-row">
          <label class="form-label">启用（门户可见）</label>
          <div class="inline-group">
            <NButton
              size="small"
              :type="form.status === '1' ? 'primary' : 'default'"
              @click="form.status = form.status === '1' ? '0' : '1'"
            >
              {{ form.status === '1' ? '已启用' : '已停用' }}
            </NButton>
            <span class="field-tip">停用后门户专题列表与首页不再出现该专题。</span>
          </div>
        </div>

        <div class="form-row form-row-full">
          <label class="form-label">标题背景</label>
          <div class="inline-group">
            <NButton
              v-for="opt in backgroundTypeOptions"
              :key="opt.value"
              size="small"
              :type="form.titleBackground === opt.value ? 'primary' : 'default'"
              @click="form.titleBackground = opt.value"
            >
              {{ opt.label }}
            </NButton>
          </div>
        </div>
        <div v-if="form.titleBackground === '1'" class="form-row form-row-full">
          <label class="form-label">标题背景色</label>
          <NColorPicker
            :value="form.titleBackgroundColor"
            :modes="['hex']"
            @update:value="(val: string) => (form.titleBackgroundColor = val)"
          />
        </div>
        <div v-if="form.titleBackground === '2'" class="form-row form-row-full">
          <label class="form-label">标题背景图</label>
          <div class="image-field">
            <div v-if="form.titleBackgroundImageUrl" class="image-preview">
              <img :src="resolveMediaUrl(form.titleBackgroundImageUrl)" alt="标题背景图" />
              <NButton size="tiny" type="error" ghost @click="form.titleBackgroundImageUrl = ''">移除</NButton>
            </div>
            <NUpload :show-file-list="false" accept="image/*" :custom-request="onTitleBgUploadRequest">
              <NButton size="small">上传背景图</NButton>
            </NUpload>
          </div>
        </div>

        <div class="form-row form-row-full">
          <label class="form-label">封面图</label>
          <div class="image-field">
            <div class="cover-list">
              <div v-for="(url, index) in coverImages" :key="`${url}-${index}`" class="cover-item">
                <img :src="resolveMediaUrl(url)" alt="专题封面" />
                <NButton
                  size="tiny"
                  type="error"
                  ghost
                  @click="coverImages = coverImages.filter((item, i) => i !== index)"
                >
                  移除
                </NButton>
              </div>
            </div>
            <NUpload :show-file-list="false" accept="image/*" :custom-request="onCoverUploadRequest">
              <NButton size="small">上传封面图</NButton>
            </NUpload>
            <p class="field-tip">详情页头图在未配置标题背景图时取封面图的第一张。</p>
          </div>
        </div>

        <div class="form-row form-row-full">
          <label class="form-label">Logo 图</label>
          <div class="image-field">
            <div v-if="form.logoImageUrl" class="image-preview">
              <img :src="resolveMediaUrl(form.logoImageUrl)" alt="专题Logo" />
              <NButton size="tiny" type="error" ghost @click="form.logoImageUrl = ''">移除</NButton>
            </div>
            <NUpload :show-file-list="false" accept="image/*" :custom-request="onLogoUploadRequest">
              <NButton size="small">上传 Logo</NButton>
            </NUpload>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="modal-footer">
          <NButton @click="closeModal">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.info-special-manage {
  /* 20261119-chenweihua：外层容器已有内边距，这里再留 16px 会双层留白，故去掉自身四周内边距 */
  padding: 0;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
  margin-bottom: 16px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: 13px;
  color: rgb(var(--text-color-2));
  white-space: nowrap;
}

.filter-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.cell-thumb {
  display: block;
  width: 56px;
  height: 34px;
  border-radius: 4px;
  object-fit: cover;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 20px;
}

.form-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-row-full {
  grid-column: 1 / -1;
}

.form-label {
  font-size: 13px;
  color: rgb(var(--text-color-2));
}

.form-label.required::before {
  content: '*';
  margin-right: 4px;
  color: #d03050;
}

.inline-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.image-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.image-preview {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.image-preview img {
  max-width: 260px;
  max-height: 96px;
  border-radius: 6px;
  object-fit: cover;
}

.cover-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.cover-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.cover-item img {
  width: 132px;
  height: 78px;
  border-radius: 6px;
  object-fit: cover;
}

.field-tip {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--text-color-3));
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
