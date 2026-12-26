<script setup lang="ts">
/**
 * 历史版本弹窗：查看版本列表、版本说明，并支持一键回滚为新版本。20261223-chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NButton, NEmpty, NIcon, NModal, NPopconfirm, NSpin, NTag, useMessage } from 'naive-ui';
import { GitCompareOutline, RefreshOutline, TimeOutline } from '@vicons/ionicons5';
import { fetchWorkflowVersions, rollbackWorkflowVersion } from '@/service/api/ai';
import type { AiWorkflowVersion } from '@/types/api/ai';

const props = defineProps<{
  show: boolean;
  workflowId: string | null;
  currentVersionId: string | null;
  currentVersionNo: number;
  canRollback: boolean;
}>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  restored: [version: AiWorkflowVersion];
}>();

const message = useMessage();
const loading = ref(false);
const rolling = ref(false);
const versions = ref<AiWorkflowVersion[]>([]);
const selectedId = ref<string | null>(null);

const selected = computed(() => versions.value.find(item => item.id === selectedId.value) || versions.value[0] || null);

async function load(): Promise<void> {
  if (!props.workflowId) {
    versions.value = [];
    return;
  }
  loading.value = true;
  try {
    versions.value = (await fetchWorkflowVersions(props.workflowId)) || [];
    if (!selectedId.value && versions.value.length) selectedId.value = versions.value[0].id;
  } catch {
    versions.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.show, props.workflowId],
  ([show]) => {
    if (show) {
      selectedId.value = null;
      load();
    }
  }
);

async function rollback(version: AiWorkflowVersion): Promise<void> {
  if (!props.workflowId) return;
  rolling.value = true;
  try {
    const created = await rollbackWorkflowVersion(props.workflowId, version.id);
    message.success(`已回滚到 v${version.versionNo}，并生成新版本 v${created.versionNo}`);
    emit('restored', created);
    await load();
    emit('update:show', false);
  } catch (error) {
    const text = error instanceof Error ? error.message : '回滚失败';
    message.error(text);
  } finally {
    rolling.value = false;
  }
}

function formatTime(value: string): string {
  if (!value) return '-';
  return String(value).replace('T', ' ').slice(0, 19);
}

function isCurrent(version: AiWorkflowVersion): boolean {
  return version.id === props.currentVersionId || Number(version.versionNo) === Number(props.currentVersionNo);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: 'min(720px, calc(100vw - 24px))' }"
    title="版本记录"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <div class="wf-ver-layout">
      <div class="wf-ver-list">
        <div class="wf-ver-list-head">
          <span>共 {{ versions.length }} 个发布版本</span>
          <NButton size="tiny" quaternary :loading="loading" title="刷新" @click="load">
            <template #icon><NIcon :size="14"><RefreshOutline /></NIcon></template>
          </NButton>
        </div>
        <NSpin :show="loading">
          <div v-if="versions.length" class="wf-ver-items">
            <button
              v-for="item in versions"
              :key="item.id"
              type="button"
              class="wf-ver-item"
              :class="{ 'is-active': selected?.id === item.id }"
              @click="selectedId = item.id"
            >
              <div class="wf-ver-item-top">
                <strong>v{{ item.versionNo }}</strong>
                <NTag v-if="isCurrent(item)" size="tiny" type="success" :bordered="false">当前生效</NTag>
              </div>
              <span class="wf-ver-note">{{ item.publishNote || '发布新版本' }}</span>
              <span class="wf-ver-time"><NIcon :size="11"><TimeOutline /></NIcon>{{ formatTime(item.createTime) }}</span>
            </button>
          </div>
          <NEmpty v-else size="small" description="还没有发布过版本" class="wf-ver-empty" />
        </NSpin>
      </div>

      <div class="wf-ver-detail">
        <template v-if="selected">
          <div class="wf-ver-detail-head">
            <div>
              <h4>v{{ selected.versionNo }}</h4>
              <span>{{ formatTime(selected.createTime) }}</span>
            </div>
            <NTag v-if="isCurrent(selected)" size="small" type="success" :bordered="false">当前生效</NTag>
          </div>
          <div class="wf-ver-section">
            <label>版本说明</label>
            <p>{{ selected.publishNote || '发布新版本' }}</p>
          </div>
          <div class="wf-ver-section">
            <label>版本信息</label>
            <div class="wf-ver-kv"><span>版本号</span><strong>v{{ selected.versionNo }}</strong></div>
            <div class="wf-ver-kv"><span>默认模型</span><strong>{{ selected.modelId || '跟随系统默认' }}</strong></div>
            <div class="wf-ver-kv"><span>版本 ID</span><strong class="mono">{{ selected.id }}</strong></div>
          </div>
          <div class="wf-ver-tip">
            <NIcon :size="14"><GitCompareOutline /></NIcon>
            <span>回滚会把该版本的节点和连线复制并发布为一个新版本，不会删除已有历史版本。</span>
          </div>
          <NPopconfirm
            v-if="canRollback && !isCurrent(selected)"
            positive-text="确认回滚"
            negative-text="取消"
            @positive-click="rollback(selected)"
          >
            <template #trigger>
              <NButton size="small" type="primary" :loading="rolling" block>
                <template #icon><NIcon :size="14"><RefreshOutline /></NIcon></template>
                回滚到 v{{ selected.versionNo }}
              </NButton>
            </template>
            将基于 v{{ selected.versionNo }} 生成新版本 v{{ currentVersionNo + 1 }}，确定继续？
          </NPopconfirm>
          <NButton v-else-if="isCurrent(selected)" size="small" secondary block disabled>当前已生效</NButton>
        </template>
        <NEmpty v-else size="small" description="选择左侧版本查看详情" class="wf-ver-empty" />
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.wf-ver-layout {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 12px;
  min-height: 320px;
}
.wf-ver-list {
  border: 1px solid rgb(var(--base-text-color) / 12%);
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.wf-ver-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px;
  border-bottom: 1px solid rgb(var(--base-text-color) / 12%);
  font-size: 11px;
  color: rgb(var(--base-text-color) / 55%);
}
.wf-ver-items { max-height: 320px; overflow: auto; padding: 6px; display: flex; flex-direction: column; gap: 4px; }
.wf-ver-item {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 9px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: rgb(var(--base-text-color));
}
.wf-ver-item:hover { background: rgb(var(--base-text-color) / 4%); }
.wf-ver-item.is-active { border-color: rgb(var(--primary-color) / 45%); background: rgb(var(--primary-color) / 7%); }
.wf-ver-item-top { display: flex; align-items: center; justify-content: space-between; }
.wf-ver-item-top strong { font-size: 13px; }
.wf-ver-note {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 62%);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wf-ver-time { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; color: rgb(var(--base-text-color) / 42%); }
.wf-ver-detail {
  border: 1px solid rgb(var(--base-text-color) / 12%);
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.wf-ver-detail-head { display: flex; align-items: center; justify-content: space-between; }
.wf-ver-detail-head h4 { margin: 0; font-size: 18px; }
.wf-ver-detail-head span { font-size: 11px; color: rgb(var(--base-text-color) / 48%); }
.wf-ver-section { display: flex; flex-direction: column; gap: 5px; }
.wf-ver-section label { font-size: 11px; color: rgb(var(--base-text-color) / 48%); }
.wf-ver-section p { margin: 0; font-size: 12px; line-height: 18px; white-space: pre-wrap; word-break: break-word; }
.wf-ver-kv { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; }
.wf-ver-kv span { color: rgb(var(--base-text-color) / 52%); }
.wf-ver-kv strong { font-weight: 500; text-align: right; word-break: break-all; }
.wf-ver-kv .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10px; }
.wf-ver-tip {
  display: flex;
  gap: 6px;
  padding: 8px 9px;
  border-radius: 8px;
  background: rgb(var(--base-text-color) / 3%);
  font-size: 11px;
  line-height: 16px;
  color: rgb(var(--base-text-color) / 55%);
}
.wf-ver-empty { padding: 48px 12px; }
@media (max-width: 640px) {
  .wf-ver-layout { grid-template-columns: 1fr; }
  .wf-ver-items { max-height: 160px; }
}
</style>