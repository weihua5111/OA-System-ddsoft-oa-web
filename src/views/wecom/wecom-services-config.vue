<script setup lang="ts">
/**
 * 企业微信服务页后台配置（/wecom/services-config）。
 *
 * 依赖：轮播 / 应用分类 / 应用管理 / 统一附件 / 服务页配置 五组接口。
 * 被依赖：components/wecom-apps.vue 的「服务页配置」入口。
 * 约束：整份配置一次保存即生效；未配置字段回传空串或空数组，后端据此判定「暂未配置」。
 */
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { fetchGetAllAppClassifyList } from '@/service/api/app-classify';
import { fetchActiveCarousels } from '@/service/api/carousel';
import { fetchGetAppList } from '@/service/api/system/app-admin';
import { uploadFile } from '@/service/api/system/personal-setting';
import { fetchWecomServicesConfig, saveWecomServicesConfig } from '@/service/api/wecom-services-config';
import type { AppClassify } from '@/service/api/app-classify';
import type { App } from '@/service/api/system/app-admin';
import type { FileInfo } from '@/service/api/system/personal-setting';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';

defineOptions({ name: 'WecomServicesConfigPage' });

/** 与 /wecom/services 展示端、后端 normalizeAppIds 三处保持同一上限 */
const MAX_APPS = 4;

interface Option {
  label: string;
  value: string;
}

const message = useMessage();
const router = useRouter();
const loading = ref(false);
const saving = ref(false);
const uploading = ref(false);

const form = reactive({
  carouselId: '' as string | null,
  infoColumnId: '' as string | null,
  helpColumnId: '' as string | null,
  serviceImage: '',
  serviceHtml: '',
  appIds: [] as string[]
});

const carouselOptions = ref<Option[]>([]);
const columnOptions = ref<Option[]>([]);
const appOptions = ref<Option[]>([]);

/** 附件服务返回的是站内静态资源路径，补 / 前缀即可作为 img src，不能拼 API 前缀 */
function resolveFileUrl(path?: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const normalized = path.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function getFileHref(payload: unknown): string {
  const info = Array.isArray(payload) ? payload[0] : payload;
  return info && typeof info === 'object' && 'fileHref' in info ? String((info as FileInfo).fileHref || '') : '';
}

const uploadProps = {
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
    if (uploading.value || !file.file) return;
    uploading.value = true;
    try {
      const uploaded = await uploadFile(file.file, 'home');
      const fileHref = getFileHref(uploaded);
      if (!fileHref) throw new Error('上传成功但未返回图片地址');
      form.serviceImage = fileHref;
      onFinish();
      message.success('图片上传成功');
    } catch (e) {
      onError();
      message.error(e instanceof Error ? e.message : '图片上传失败');
    } finally {
      uploading.value = false;
    }
  }
};

/** 轮播下拉与 /svc/basic?menu=workbench 同源：只取启用状态，id 按字符串承载避免雪花 ID 精度丢失 */
async function loadCarouselOptions() {
  try {
    const list = await fetchActiveCarousels();
    carouselOptions.value = list.map(item => ({
      label: item.name || item.title || String(item.id),
      value: String(item.id)
    }));
  } catch {
    carouselOptions.value = [];
  }
}

/**
 * 栏目下拉与 /info/system/config【信息首页栏目配置】同源：
 * 取全量平铺分类，只保留 businessType=info 的一级节点及其子孙。
 */
async function loadColumnOptions() {
  try {
    const { data, error } = await fetchGetAllAppClassifyList();
    if (error || !data) return;
    const rows = data as AppClassify[];
    const byId = new Map(rows.map(item => [String(item.id), item]));
    const rootIds = new Set(
      rows.filter(item => item.businessType === 'info' || item.businessType === '信息').map(item => String(item.id))
    );
    columnOptions.value = rows
      .filter(item => {
        if (rootIds.has(String(item.id))) return true;
        let parentId: number | string | undefined = item.parentId;
        while (parentId) {
          if (rootIds.has(String(parentId))) return true;
          parentId = byId.get(String(parentId))?.parentId;
        }
        return false;
      })
      .map(item => ({ label: item.name || String(item.id), value: String(item.id) }));
  } catch {
    columnOptions.value = [];
  }
}

/** 应用下拉与 /app-admin 同源：该接口本身不分页，一次取全量后内存组装 */
async function loadAppOptions() {
  try {
    const { data, error } = await fetchGetAppList();
    if (error) return;
    const raw = data as unknown;
    const rows: App[] = Array.isArray(raw) ? (raw as App[]) : (((raw as { data?: App[] })?.data ?? []) as App[]);
    appOptions.value = rows
      .filter(item => item && item.id !== undefined && item.id !== null)
      .map(item => ({ label: item.appName || String(item.id), value: String(item.id) }));
  } catch {
    appOptions.value = [];
  }
}

function setCarouselId(value: string | null) {
  form.carouselId = value;
}

function setInfoColumnId(value: string | null) {
  form.infoColumnId = value;
}

function setHelpColumnId(value: string | null) {
  form.helpColumnId = value;
}

function onAppChange(values: string[] | null) {
  const next = values ?? [];
  if (next.length > MAX_APPS) {
    message.warning(`最多只能选择 ${MAX_APPS} 个应用`);
    form.appIds = next.slice(0, MAX_APPS);
    return;
  }
  form.appIds = next;
}

async function loadConfig() {
  loading.value = true;
  try {
    const { data, error } = await fetchWecomServicesConfig();
    if (error || !data) return;
    form.carouselId = data.carouselId || null;
    form.infoColumnId = data.infoColumnId || null;
    form.helpColumnId = data.helpColumnId || null;
    form.serviceImage = data.serviceImage || '';
    form.serviceHtml = data.serviceHtml || '';
    form.appIds = Array.isArray(data.appIds) ? data.appIds.map(String).slice(0, MAX_APPS) : [];
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  saving.value = true;
  try {
    const { error } = await saveWecomServicesConfig({
      carouselId: form.carouselId || '',
      infoColumnId: form.infoColumnId || '',
      helpColumnId: form.helpColumnId || '',
      serviceImage: form.serviceImage,
      serviceHtml: form.serviceHtml,
      appIds: form.appIds.slice(0, MAX_APPS)
    });
    if (error) throw error;
    message.success('保存成功，服务页已生效');
    await loadConfig();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '保存失败');
  } finally {
    saving.value = false;
  }
}

function openServicesPage() {
  window.open(`${window.location.origin}/wecom/services`, '_blank', 'noopener,noreferrer');
}

onMounted(() => {
  loadConfig();
  loadCarouselOptions();
  loadColumnOptions();
  loadAppOptions();
});
</script>

<template>
  <div class="config-page">
    <NCard :bordered="false" class="config-card">
      <template #header>
        <div class="card-header">
          <div>
            <div class="card-title">服务页配置</div>
            <div class="card-subtitle">
              配置作用于 /wecom/services，保存后立即生效；未配置的区块在页面显示「暂未配置」
            </div>
          </div>
          <NSpace :size="10">
            <NButton @click="openServicesPage">查看生效页</NButton>
            <NButton @click="router.push('/wecom/apps')">返回应用页</NButton>
            <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <section class="form-section">
          <h3 class="section-title">1、轮播图</h3>
          <div class="field">
            <div class="field-label">选择轮播</div>
            <NSelect
              :value="form.carouselId"
              :options="carouselOptions"
              clearable
              filterable
              placeholder="请选择轮播"
              @update:value="setCarouselId"
            />
          </div>
          <p class="field-hint">选项与基础设置「工作台设置」的轮播同源（仅启用状态），图片取自该轮播的轮播图列表。</p>
        </section>

        <section class="form-section">
          <h3 class="section-title">2、信息栏目</h3>
          <div class="field">
            <div class="field-label">选择信息的栏目</div>
            <NSelect
              :value="form.infoColumnId"
              :options="columnOptions"
              clearable
              filterable
              placeholder="请选择信息栏目"
              @update:value="setInfoColumnId"
            />
          </div>
          <p class="field-hint">
            选项与「信息首页栏目配置」同源；服务页「即将上线功能」卡展示所选栏目的最新文章，帮助中心卡另见第 4 项。
          </p>
        </section>

        <section class="form-section">
          <h3 class="section-title">3、服务支持</h3>
          <div class="service-grid">
            <div>
              <div class="field-label">上传一张图</div>
              <NUpload v-bind="uploadProps" :disabled="uploading">
                <div class="upload-trigger">
                  <img v-if="form.serviceImage" :src="resolveFileUrl(form.serviceImage)" alt="服务支持图片" />
                  <span v-else class="upload-plus">＋</span>
                </div>
              </NUpload>
              <NButton v-if="form.serviceImage" size="tiny" class="remove-btn" @click="form.serviceImage = ''">
                移除图片
              </NButton>
            </div>
            <div class="editor-cell">
              <div class="field-label">录入文本</div>
              <RichTextEditor v-model="form.serviceHtml" :height="200" />
            </div>
          </div>
          <div class="field">
            <div class="field-label">配置应用（最多 {{ MAX_APPS }} 个）</div>
            <NSelect
              :value="form.appIds"
              :options="appOptions"
              multiple
              clearable
              filterable
              placeholder="请选择应用"
              @update:value="onAppChange"
            />
          </div>
          <p class="field-hint">选项与 /app-admin 同源；所选应用替换服务支持卡底部的入口链接。</p>
        </section>

        <section class="form-section">
          <h3 class="section-title">4、帮助中心</h3>
          <div class="field">
            <div class="field-label">选择信息的栏目</div>
            <NSelect
              :value="form.helpColumnId"
              :options="columnOptions"
              clearable
              filterable
              placeholder="请选择信息栏目"
              @update:value="setHelpColumnId"
            />
          </div>
          <p class="field-hint">
            选项与「信息首页栏目配置」同源，与第 2
            项相互独立；服务页「帮助中心」卡展示所选栏目的最新文章，右上角「查看更多」仍进入视频培训库。
          </p>
        </section>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.config-page {
  height: 100%;
  min-height: 0;
  padding: 16px;
  box-sizing: border-box;
  background: var(--fill-3);
  overflow: auto;
}

/*
 * 20261112-chenweihua：深色下页面画布必须比卡片暗一档。
 * 上方 .config-page 用的是 --fill-3（亮 #f0f1f5 / 暗 rgb(72,72,74)）：亮色下它比白色卡片暗、层级正确，
 * 但暗色下 72,72,74 反而比卡片底色 --container-bg-color（暗 rgb(44,44,46)）亮，卡片会"陷进去"。
 * 这里只覆盖暗色，画布回到系统 layout 令牌（暗 rgb(28,28,30)），与 basic-settings、backup 两页同一口径；
 * 亮色不写覆盖，保证浅色零回归。
 */
html.dark .config-page {
  background: rgb(var(--layout-bg-color, 28 28 30));
}

.config-card {
  max-width: 1080px;
  margin: 0 auto;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 8px;
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.card-subtitle {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.form-section {
  padding: 4px 0 20px;
  border-bottom: 1px solid var(--line-color);
}

.form-section:last-child {
  border-bottom: none;
  padding-bottom: 4px;
}

.section-title {
  margin: 0 0 16px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.field {
  max-width: 520px;
}

.field + .field {
  margin-top: 16px;
}

.field-label {
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.field-hint {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-4);
}

.service-grid {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  gap: 20px;
  margin-bottom: 20px;
}

.upload-trigger {
  width: 130px;
  height: 130px;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--fill-2);
  cursor: pointer;
  overflow: hidden;
}

.upload-trigger img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.upload-plus {
  font-size: 28px;
  color: var(--text-4);
}

.remove-btn {
  margin-top: 8px;
}

.editor-cell {
  min-width: 0;
}

@media (max-width: 900px) {
  .service-grid {
    grid-template-columns: 1fr;
  }
  .card-header {
    flex-direction: column;
  }
}
</style>
