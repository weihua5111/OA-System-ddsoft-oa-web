<script setup lang="ts">
/**
 * 20261112-chenweihua：文件夹详情页（顶部菜单二级项点进来的落地页）。
 *
 * <p>左侧是菜单名称 + 该文件夹里的文件列表，右侧是第一个文件的详情；
 * 换文件只切换右侧内容，不再跳页（与需求里描述的页面效果一致）。</p>
 */
import { computed, ref, watch } from 'vue';
import { NSpin } from 'naive-ui';
import type { FileListItem } from '@/types/api/filemanager';
import { getFolderFiles, isFolderItem, toDocItem } from '../doc-mapper';
import DocDetail from './DocDetail.vue';
import DocTypeIcon from './DocTypeIcon.vue';

const props = defineProps<{
  /** 文件管理器文件夹 ID */
  folderId: string;
  /** 菜单名称（来自顶部菜单，作为侧栏标题） */
  menuName?: string;
}>();

const loading = ref(false);
const files = ref<FileListItem[]>([]);
const selectedId = ref('');

/**
 * 请求序号：在顶部菜单里连续点不同文件夹时，先发的请求可能后返回。
 * 用它丢弃过期响应，避免旧文件夹的文件列表盖住新文件夹的内容。
 */
let loadSeq = 0;

/** 只列直属文件；子文件夹不再递归，避免大目录拖慢首屏 */
async function load() {
  loadSeq += 1;
  const seq = loadSeq;
  files.value = [];
  selectedId.value = '';
  if (!props.folderId) return;
  loading.value = true;
  try {
    const res = await getFolderFiles(props.folderId);
    if (seq !== loadSeq) return;
    files.value = ((res?.list ?? []) as FileListItem[]).filter(item => !isFolderItem(item));
    selectedId.value = String(files.value[0]?.id ?? '');
  } catch {
    if (seq === loadSeq) files.value = [];
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

watch(() => props.folderId, load, { immediate: true });

const docs = computed(() => files.value.map(toDocItem));
</script>

<template>
  <div class="h-full min-h-0 flex gap-3">
    <aside class="h-full w-[220px] flex flex-col shrink-0 overflow-hidden rounded-lg bg-[var(--hd-surface)]">
      <div
        class="flex shrink-0 items-center justify-between border-b border-[var(--hd-border-light)] px-3 py-2.5 text-[14px] text-[var(--hd-text-1)] font-bold"
      >
        <span class="truncate">{{ menuName || '文件夹' }}</span>
      </div>
      <!--
        高度不写魔法值：外层 h-full + min-h-0，列表区 flex-1 + min-h-0 拿剩余高度自己滚动。
        这样 aside 永远贴合页面容器，不会因为不同分辨率算错被裁掉或撑出滚动条。
      -->
      <div class="scrollbar-hide min-h-0 flex-1 overflow-y-auto">
        <NSpin :show="loading">
          <div
            v-for="doc in docs"
            :key="doc.id"
            class="cursor-pointer border-b border-[var(--hd-border-row)] px-3 py-2.5 transition-colors hover:bg-[var(--hd-row-hover)]"
            :class="String(doc.id) === selectedId ? 'bg-[var(--hd-selected)]' : ''"
            @click="selectedId = String(doc.id)"
          >
            <div class="flex items-start gap-2">
              <DocTypeIcon :type="doc.type" :size="14" class="mt-0.5 shrink-0" />
              <span class="text-ellipsis text-[12px] text-[var(--hd-text-1)] leading-snug">{{ doc.title }}</span>
            </div>
          </div>
          <div v-if="!loading && !docs.length" class="px-3 py-6 text-center text-[12px] text-[var(--hd-text-4)]">
            文件夹里还没有文件
          </div>
        </NSpin>
      </div>
    </aside>

    <div class="h-full min-w-0 flex-1">
      <DocDetail v-if="selectedId" :file-id="selectedId" />
      <div
        v-else
        class="h-full flex items-center justify-center rounded-lg bg-[var(--hd-surface)] text-[13px] text-[var(--hd-text-3)]"
      >
        请选择左侧文件查看详情
      </div>
    </div>
  </div>
</template>
