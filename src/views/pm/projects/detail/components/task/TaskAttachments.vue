<script setup lang="ts">
// 20261127-chenweihua：附件 tab——上传走系统 OSS（fetchUploadFile 自带可执行文件拦截），
// 成功后登记 pm_attachment；下载地址按 ossId 批量反查 OSS url。
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { pmAttachmentApi } from '@/service/api/pm';
import { fetchGetOssListByIds, fetchUploadFile } from '@/service/api/system/oss';
import type { PmAttachment, PmTask } from '@/types/api/pm';
import { errMsg } from './taskShared';

const props = defineProps<{ task: PmTask; projectId: string }>();

const message = useMessage();
const rows = ref<PmAttachment[]>([]);
const urlMap = ref<Record<string, string>>({});
const loading = ref(false);
const error = ref('');

function formatSize(bytes?: number): string {
  const n = Number(bytes ?? 0);
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

async function loadUrls(list: PmAttachment[]) {
  const ids = list.map(a => a.ossId).filter((id): id is string => Boolean(id));
  if (!ids.length) return;
  try {
    // OSS 接口仍走 flat 包装（{data,error}），与 pm.ts 中心解包口径不同，此处自行取 data
    const res = await fetchGetOssListByIds(ids);
    if (res.error) return;
    const ossList = res.data || [];
    const map: Record<string, string> = {};
    ossList.forEach(o => {
      map[String(o.ossId)] = o.url;
    });
    urlMap.value = map;
  } catch {
    // url 反查失败不阻塞列表展示，仅下载按钮不可用
  }
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    rows.value = (await pmAttachmentApi.list('task', props.task.id)) || [];
    loadUrls(rows.value);
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    loading.value = false;
  }
}

watch(() => props.task.id, load, { immediate: true });

async function customUpload({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  try {
    // OSS 上传仍为 flat 包装：error 非空并入 catch 统一提示
    const ossRes = await fetchUploadFile(raw);
    if (ossRes.error || !ossRes.data) throw ossRes.error ?? new Error('附件上传失败');
    const oss = ossRes.data;
    await pmAttachmentApi.create({
      projectId: props.projectId,
      targetType: 'task',
      targetId: props.task.id,
      ossId: String(oss.ossId),
      fileName: oss.originalName || raw.name,
      fileSize: raw.size
    });
    message.success('附件已上传');
    onFinish();
    load();
  } catch (e) {
    message.error(errMsg(e));
    onError();
  }
}

async function removeAttachment(a: PmAttachment) {
  try {
    await pmAttachmentApi.remove(a.id);
    message.success('附件已删除');
    load();
  } catch (e) {
    message.error(errMsg(e));
  }
}
</script>

<template>
  <div class="pm-attach">
    <NAlert v-if="error" type="error" :bordered="false" class="pm-attach__error">{{ error }}</NAlert>
    <NSpin :show="loading">
      <NEmpty v-if="!rows.length && !loading" size="small" description="暂无附件" />
      <div v-else class="pm-attach__list">
        <div v-for="a in rows" :key="a.id" class="pm-attach__row">
          <span class="pm-attach__name">{{ a.fileName || '未命名文件' }}</span>
          <span class="pm-attach__meta">
            {{ formatSize(a.fileSize) }} · {{ a.uploaderName || '—' }} · {{ a.createTime }}
          </span>
          <NButton
            v-if="a.ossId && urlMap[String(a.ossId)]"
            size="tiny"
            quaternary
            type="primary"
            tag="a"
            :href="urlMap[String(a.ossId)]"
            target="_blank"
            rel="noopener noreferrer"
          >
            下载
          </NButton>
          <NButton size="tiny" quaternary type="error" @click="removeAttachment(a)">删除</NButton>
        </div>
      </div>
    </NSpin>
    <NUpload :custom-request="customUpload" :show-file-list="false" class="pm-attach__upload">
      <NButton size="small" type="primary" ghost>上传附件</NButton>
    </NUpload>
  </div>
</template>

<style scoped>
.pm-attach__error {
  margin-bottom: 8px;
}
.pm-attach__row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--line-color);
}
.pm-attach__row:hover {
  background: var(--hover-bg-color);
}
.pm-attach__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--text-1);
}
.pm-attach__meta {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
.pm-attach__upload {
  margin-top: 8px;
}
</style>
