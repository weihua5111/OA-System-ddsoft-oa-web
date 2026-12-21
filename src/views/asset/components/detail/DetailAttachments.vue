<script setup lang="ts">
// 20261220-chenweihua：资产详情「附件」列表 + 上传（统一附件入口）+ 删除 + 预览/下载。
// 依赖：asset-detail 附件接口、unified-upload（POST /admin/file_upload/direct）、use-asset-detail。
// 被依赖：ledger-detail.vue。约束：存原始 fileHref（不拼 /api）；无 fileHref 时明确提示不静默失败。
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import {
  addAssetDetailAttachment,
  getAssetDetailAttachments,
  removeAssetDetailAttachment
} from '@/service/api/asset-detail';
import type { AssetAttachmentVO } from '@/types/api/asset-detail';
import { isBackendMode } from '../../demo/source';
import { errorText, fmtFileSize, textOrDash } from '../../composables/use-asset-detail';

const props = defineProps<{ assetId: string }>();

const backendMode = computed(() => isBackendMode());
const rows = ref<AssetAttachmentVO[]>([]);
const loading = ref(false);
const error = ref('');
const uploading = ref(false);
/** 本次会话上传返回的 fileHref 缓存：后端附件 VO 未必回传 fileHref，至少新传的可直接打开 */
const hrefCache = ref<Record<string, string>>({});
let seq = 0;

async function load(): Promise<void> {
  if (!isBackendMode()) {
    seq += 1;
    rows.value = [];
    loading.value = false;
    error.value = '';
    return;
  }
  const id = props.assetId;
  if (!id) {
    rows.value = [];
    error.value = '缺少资产 ID';
    return;
  }
  seq += 1;
  const current = seq;
  loading.value = true;
  error.value = '';
  try {
    const list = await getAssetDetailAttachments(id);
    if (current !== seq) return;
    rows.value = Array.isArray(list) ? list : [];
  } catch (e) {
    if (current !== seq) return;
    rows.value = [];
    error.value = errorText(e);
  } finally {
    if (current === seq) loading.value = false;
  }
}

watch([() => props.assetId, () => isBackendMode()], load, { immediate: true });
onBeforeUnmount(() => {
  seq += 1;
});

function hrefOf(row: AssetAttachmentVO): string {
  const direct = row.fileHref ?? row.fileUrl ?? row.url ?? row.href;
  if (typeof direct === 'string' && direct.trim() !== '') return direct;
  const cached = row.fileId ? hrefCache.value[row.fileId] : '';
  return cached || '';
}

function openAttachment(row: AssetAttachmentVO): void {
  const href = hrefOf(row);
  if (!href) {
    window.$message?.warning('后端附件记录未返回文件地址（fileHref），暂无法预览/下载');
    return;
  }
  window.open(href, '_blank', 'noopener');
}

function downloadAttachment(row: AssetAttachmentVO): void {
  const href = hrefOf(row);
  if (!href) {
    window.$message?.warning('后端附件记录未返回文件地址（fileHref），暂无法预览/下载');
    return;
  }
  const link = document.createElement('a');
  link.href = href;
  link.download = row.fileName || 'attachment';
  link.target = '_blank';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function customUpload(options: UploadCustomRequestOptions): Promise<void> {
  if (!isBackendMode()) {
    // 演示态不允许发写请求
    options.onError();
    return;
  }
  const info = options.file as unknown as { file?: File | null } | null;
  const raw = info?.file ?? null;
  if (!raw) {
    options.onError();
    return;
  }
  uploading.value = true;
  try {
    options.onProgress({ percent: 30 });
    const uploaded = await uploadToHref(raw, 'asset');
    // 后端登记接口按 Long 解析 fileId，绝不能拿 fileHref 顶替（会 400「文件 ID 格式错误」）
    const fileId =
      uploaded.id !== null && uploaded.id !== undefined && String(uploaded.id) !== '' ? String(uploaded.id) : '';
    if (!fileId) {
      throw new Error('统一上传未返回文件记录 ID，无法登记到资产附件');
    }
    await addAssetDetailAttachment(props.assetId, {
      fileId,
      fileName: uploaded.fileName || raw.name,
      fileType: raw.type || undefined,
      fileSize: uploaded.fileSize || raw.size
    });
    if (uploaded.fileHref) {
      hrefCache.value = { ...hrefCache.value, [fileId]: uploaded.fileHref };
    }
    options.onProgress({ percent: 100 });
    options.onFinish();
    window.$message?.success('附件已上传');
    await load();
  } catch (e) {
    window.$message?.error(errorText(e));
    options.onError();
  } finally {
    uploading.value = false;
  }
}

async function removeRow(row: AssetAttachmentVO): Promise<void> {
  if (!isBackendMode()) return;
  // M1-openapi：DELETE 路径参数 fid 为附件记录 ID（字符串雪花），缺省回退 fileId
  const fid = row.id || row.fileId || '';
  if (!fid) {
    window.$message?.warning('附件缺少记录 ID，无法删除');
    return;
  }
  try {
    await removeAssetDetailAttachment(props.assetId, fid);
    window.$message?.success('附件已删除');
    await load();
  } catch {
    // 请求层已原样弹出后端错误，本地列表保持不变
  }
}
</script>

<template>
  <div class="att-panel">
    <div class="att-toolbar">
      <NUpload v-if="backendMode" :show-file-list="false" :custom-request="customUpload">
        <NButton size="small" type="primary" :loading="uploading">上传附件</NButton>
      </NUpload>
      <span class="att-tip">文件先传统一附件入口，再登记到资产；保存后端返回的原始 fileHref</span>
    </div>

    <NAlert v-if="!backendMode" type="info" :bordered="false">
      演示数据未提供附件；切到后台态可查看与上传真实附件。
    </NAlert>

    <div v-if="loading" class="state-box">
      <NSpin size="small" />
      <span>正在加载附件…</span>
    </div>

    <div v-else-if="error" class="state-box">
      <NAlert type="error" :bordered="false">{{ error || '请求失败，请稍后重试' }}</NAlert>
      <NButton size="small" type="primary" @click="load">重试</NButton>
    </div>

    <template v-else-if="rows.length">
      <div v-for="row in rows" :key="row.id" class="att-row">
        <div class="att-main">
          <strong class="att-name">{{ row.fileName || '未命名附件' }}</strong>
          <span class="att-meta">
            {{ textOrDash(row.fileType) }} · {{ fmtFileSize(row.fileSize) }} · {{ textOrDash(row.createBy) }} ·
            {{ textOrDash(row.createTime) }}
          </span>
        </div>
        <NSpace :size="6">
          <NButton size="tiny" @click="openAttachment(row)">预览</NButton>
          <NButton size="tiny" @click="downloadAttachment(row)">下载</NButton>
          <NPopconfirm @positive-click="removeRow(row)">
            <template #trigger>
              <NButton size="tiny" type="error">删除</NButton>
            </template>
            确认删除该附件？
          </NPopconfirm>
        </NSpace>
      </div>
    </template>

    <NEmpty v-else description="暂无附件" size="small" />
  </div>
</template>

<style scoped>
.att-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.att-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.att-tip {
  font-size: 12px;
  color: var(--text-3);
}

.state-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 0;
  font-size: 13px;
  color: var(--text-2);
}

.att-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.att-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.att-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  word-break: break-all;
}

.att-meta {
  font-size: 12px;
  color: var(--text-3);
}
</style>
