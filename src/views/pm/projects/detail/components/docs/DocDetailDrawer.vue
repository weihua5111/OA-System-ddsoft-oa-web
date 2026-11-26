<script setup lang="ts">
// 20261127-chenweihua：文档详情抽屉——版本链（旧版本可下载）+ 评论/附件区
import { ref, watch } from 'vue';
import { DownloadOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmDocApi } from '@/service/api/pm';
import type { PmDocument } from '@/types/api/pm';
import DocCollabPanel from './DocCollabPanel.vue';
import { ACCEPT_STATUS, DOC_TYPE_LABELS, downloadOss, formatSize, formatTime } from './doc-utils';

const props = defineProps<{
  show: boolean;
  projectId: string;
  docId: string | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
}>();

interface DocVersion {
  id: string;
  versionNo: number;
  ossId?: string | null;
  fileName?: string;
  fileSize?: number;
  uploaderName?: string;
  remark?: string;
  createTime?: string;
}

const loading = ref(false);
const loadError = ref('');
const doc = ref<PmDocument | null>(null);
const versions = ref<DocVersion[]>([]);

async function load() {
  if (!props.docId) return;
  loading.value = true;
  loadError.value = '';
  try {
    const data = await pmDocApi.detail(props.docId);
    if (!data) {
      loadError.value = '文档详情加载失败';
      return;
    }
    // 后端返回 {doc, versions}（PmDocApplicationService.get），此处收窄
    const detail = data as { doc?: PmDocument; versions?: DocVersion[] };
    doc.value = detail.doc ?? null;
    versions.value = [...(detail.versions ?? [])].sort((a, b) => Number(b.versionNo) - Number(a.versionNo));
  } catch {
    loadError.value = '文档详情加载失败';
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.show, props.docId] as const,
  ([show, id]) => {
    if (show && id) load();
    if (!show) {
      doc.value = null;
      versions.value = [];
    }
  }
);

function acceptTag(status?: string) {
  return ACCEPT_STATUS[status ?? 'pending'] ?? { label: status ?? '—', type: 'default' as const };
}
</script>

<template>
  <NDrawer :show="show" :width="600" @update:show="emit('update:show', $event)">
    <NDrawerContent :title="doc?.name ?? '文档详情'" closable>
      <NAlert v-if="loadError" type="error" :bordered="false">
        {{ loadError }}
        <NButton size="tiny" text type="primary" @click="load">
          <template #icon>
            <NIcon><RefreshOutline /></NIcon>
          </template>
          重试
        </NButton>
      </NAlert>
      <NSpin v-else :show="loading">
        <template v-if="doc">
          <NDescriptions :column="2" size="small" label-placement="left" class="doc-meta">
            <NDescriptionsItem label="类型">
              {{ DOC_TYPE_LABELS[doc.docType ?? 'general'] ?? doc.docType }}
            </NDescriptionsItem>
            <NDescriptionsItem label="当前版本">v{{ doc.currentVersion ?? 1 }}</NDescriptionsItem>
            <NDescriptionsItem label="大小">{{ formatSize(doc.fileSize) }}</NDescriptionsItem>
            <NDescriptionsItem label="上传者">{{ doc.uploaderName || '—' }}</NDescriptionsItem>
            <NDescriptionsItem v-if="doc.docType === 'deliverable'" label="验收状态">
              <NTag size="small" :type="acceptTag(doc.acceptanceStatus).type" :bordered="false">
                {{ acceptTag(doc.acceptanceStatus).label }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="当前文件">
              <NButton size="tiny" text type="primary" @click="downloadOss(doc.ossId)">
                {{ doc.fileName || '下载' }}
              </NButton>
            </NDescriptionsItem>
          </NDescriptions>

          <NTabs type="line" animated>
            <NTabPane name="versions" :tab="`版本链（${versions.length}）`">
              <NEmpty v-if="!versions.length" description="暂无版本记录" size="small" />
              <div v-else class="version-list">
                <div v-for="v in versions" :key="v.id" class="version-item">
                  <div class="version-head">
                    <NTag
                      size="small"
                      :type="Number(v.versionNo) === Number(doc.currentVersion) ? 'primary' : 'default'"
                      :bordered="false"
                    >
                      v{{ v.versionNo }}
                    </NTag>
                    <span class="version-file" :title="v.fileName">{{ v.fileName || '—' }}</span>
                    <NButton size="tiny" quaternary type="primary" :disabled="!v.ossId" @click="downloadOss(v.ossId)">
                      <template #icon>
                        <NIcon><DownloadOutline /></NIcon>
                      </template>
                      下载
                    </NButton>
                  </div>
                  <div class="version-meta">
                    {{ formatSize(v.fileSize) }} · {{ v.uploaderName || '—' }} · {{ formatTime(v.createTime) }}
                  </div>
                  <p v-if="v.remark" class="version-remark">{{ v.remark }}</p>
                </div>
              </div>
            </NTabPane>
            <NTabPane name="collab" tab="评论与附件">
              <DocCollabPanel v-if="docId" :project-id="projectId" :target-id="docId" />
            </NTabPane>
          </NTabs>
        </template>
        <div v-else class="drawer-placeholder" />
      </NSpin>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.doc-meta {
  margin-bottom: 16px;
}
.drawer-placeholder {
  min-height: 200px;
}
.version-list {
  display: flex;
  flex-direction: column;
}
.version-item {
  padding: 10px 0;
  border-bottom: 1px solid var(--line-color);
}
.version-item:last-child {
  border-bottom: none;
}
.version-head {
  display: flex;
  gap: 8px;
  align-items: center;
}
.version-file {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.version-meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}
.version-remark {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
