<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import {
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NIcon,
  NSelect,
  NSpace,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import { CopyOutline as CopyIcon, SaveOutline as SaveIcon, CloudUploadOutline as UploadIcon } from '@vicons/ionicons5';
import { useStepSettingV3Store } from '@/store/modules/stepSettingV3';

const props = defineProps<{
  /** 当前 modelId（来自路由 query） */
  modelId: number;
  /** 当前 procVersion（来自路由 query） */
  procVersion: number;
  /** 当前 modelKey */
  modelKey: string;
  /** 加载状态 */
  loading: boolean;
  /** WS 状态 */
  wsStatus: 'connecting' | 'open' | 'closed';
  /** 运行中实例数（从版本列表取） */
  activeInstanceCount: number;
  /** 版本列表 */
  versionList: Array<{
    modelId: number;
    procVersion: number;
    status: 'draft' | 'published' | 'archived';
    isLatest: boolean;
  }>;
}>();

const emit = defineEmits<{
  (e: 'switchVersion', payload: { modelId: number; procVersion: number }): void;
  (e: 'save'): void;
  (e: 'publish'): void;
  (e: 'fork'): void;
  (e: 'refresh'): void;
}>();

const store = useStepSettingV3Store();
const { status, isLatest, hasUnsaved, saving, dirtyStepIds } = storeToRefs(store);

/** 复制到新草稿进行中标记：模板保留 forking 绑定，当前流程由父级 fork 事件驱动，默认不禁用 */
const forking = ref(false);

const dialog = useDialog();
const message = useMessage();

// 计算属性

const currentModelId = computed(() => props.modelId);

const statusLabel = computed(() => {
  switch (status.value) {
    case 'draft':
      return '草稿';
    case 'published':
      return '已发布';
    case 'archived':
      return '已归档';
    default:
      return '未知';
  }
});

const statusTagType = computed<'default' | 'success' | 'warning' | 'error' | 'info'>(() => {
  switch (status.value) {
    case 'draft':
      return 'info';
    case 'published':
      return 'success';
    case 'archived':
      return 'warning';
    default:
      return 'default';
  }
});

const canEdit = computed(() => status.value === 'draft');

const wsStatusLabel = computed(() => {
  switch (props.wsStatus) {
    case 'connecting':
      return '连接中...';
    case 'open':
      return '已连接';
    case 'closed':
      return '已断开（自动重连中）';
  }
});

const wsStatusType = computed<'default' | 'success' | 'warning'>(() => {
  switch (props.wsStatus) {
    case 'open':
      return 'success';
    case 'connecting':
      return 'warning';
    case 'closed':
      return 'warning';
  }
});

const versionOptions = computed(() =>
  props.versionList.map(v => ({
    label: `v${v.procVersion} (${v.status === 'draft' ? '草稿' : v.status === 'published' ? '已发布' : '归档'})${v.isLatest ? ' - LATEST' : ''}`,
    value: `${v.modelId}:${v.procVersion}`
  }))
);

// 事件处理

function onVersionChange(value: string) {
  const [mid, ver] = value.split(':');
  emit('switchVersion', {
    modelId: Number(mid),
    procVersion: Number(ver)
  });
}

async function onSaveDraft() {
  emit('save');
}

async function onPublishClick() {
  const ok = await new Promise<boolean>(resolve => {
    dialog.warning({
      title: '发布新版本',
      content: `确定把 v${props.procVersion}（草稿）发布为新版本？发布后该版本配置立即冻结，不可修改。`,
      positiveText: '确认发布',
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false)
    });
  });
  if (ok) emit('publish');
}

async function onForkClick() {
  const ok = await new Promise<boolean>(resolve => {
    dialog.info({
      title: '复制到新草稿',
      content: `把 v${props.procVersion} 的配置复制到一个新草稿？原版本保持不变。`,
      positiveText: '确认',
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false)
    });
  });
  if (ok) emit('fork');
}

function onRefresh() {
  emit('refresh');
  message.success('已刷新');
}
</script>

<template>
  <!--
    v3.0 版本切换器 —— 让用户能切换"看哪个版本的配置"
    关键：procVersion 在此组件中是一等公民，UI 根据 status / isLatest 决定按钮可用性
  -->
  <NCard title="版本与编辑权" size="small" class="version-switcher">
    <NSpace vertical>
      <!-- 流程 + 版本信息 -->
      <NDescriptions :column="3" size="small" bordered>
        <NDescriptionsItem label="流程 Key">
          <NText :depth="3">{{ modelKey }}</NText>
        </NDescriptionsItem>
        <NDescriptionsItem label="版本">
          <NSpace :size="4" align="center" :wrap="false">
            <NTag :type="statusTagType" size="small">{{ statusLabel }}</NTag>
            <NText>v{{ procVersion }}</NText>
            <NTag v-if="isLatest" type="success" size="small">LATEST</NTag>
          </NSpace>
        </NDescriptionsItem>
        <NDescriptionsItem label="运行中实例">
          <NText>{{ activeInstanceCount }} 个</NText>
        </NDescriptionsItem>
      </NDescriptions>

      <!-- 版本切换下拉 -->
      <NSpace align="center">
        <NText :depth="3">切换版本：</NText>
        <NSelect
          :options="versionOptions"
          :value="`${currentModelId}:${procVersion}`"
          filterable
          style="min-width: 280px"
          @update:value="onVersionChange"
        />
        <NButton size="small" :loading="loading" @click="onRefresh">刷新</NButton>
      </NSpace>

      <!-- 操作按钮 -->
      <NSpace>
        <!-- 保存草稿：可编辑且有未保存 -->
        <NButton type="primary" :disabled="!canEdit || !hasUnsaved" :loading="saving" @click="onSaveDraft">
          <template #icon>
            <NIcon aria-hidden="true"><SaveIcon /></NIcon>
          </template>
          保存草稿
          <NTag v-if="hasUnsaved" size="tiny" type="warning" style="margin-left: 6px">
            {{ dirtyStepIds.length }} 处未保存
          </NTag>
        </NButton>

        <!-- 发布新版本：仅最新 draft 可发布 -->
        <NButton type="warning" :disabled="!canEdit || !isLatest || hasUnsaved" @click="onPublishClick">
          <template #icon>
            <NIcon aria-hidden="true"><UploadIcon /></NIcon>
          </template>
          发布新版本
        </NButton>

        <!-- 复制到新草稿：非 draft 时可见 -->
        <NButton v-if="!canEdit" :disabled="forking" @click="onForkClick">
          <template #icon>
            <NIcon aria-hidden="true"><CopyIcon /></NIcon>
          </template>
          复制到新草稿
        </NButton>
      </NSpace>

      <!-- WS 连接状态 -->
      <NSpace align="center">
        <NText :depth="3">实时同步：</NText>
        <NTag size="small" :type="wsStatusType">{{ wsStatusLabel }}</NTag>
      </NSpace>
    </NSpace>
  </NCard>
</template>

<style scoped>
.version-switcher {
  margin-bottom: 12px;
}
</style>
