<script setup lang="ts">
/**
 * OKR 附件列表（只读展示 + 站内在线预览）
 *
 * 开发时间：2026-11-10 作者：chenweihua
 *
 * 【为什么单独成件】目标 / 关键结果 / 计划三级的附件都是同一个 `attach_json` 结构，
 * 详情页要的效果也一致：一排文件名、点开走全站统一预览弹窗。
 * 早先目标详情页是裸 `<a :href target="_blank">`，Office/PDF 只会触发下载，
 * 拿不到 OnlyOffice / open-file-viewer 的在线预览能力，三处各写一遍还容易漏。
 *
 * 【预览走 openFilePreview】入参是「文件名 + 可访问路径」，不是 ossId：
 * 扩展名决定预览引擎选型（图片/文档/表格…），所以 `name` 缺失时退回用 URL 末段推断，
 * 与预览入口的归一逻辑一致。`ossId` 一并传 `fileId`，供 OnlyOffice 回存时定位源文件。
 */
import { computed } from 'vue';
import { openFilePreview } from '@/components/file-viewer/open-file-preview';
import { parseAttachments } from '@/views/okr/utils/attach';
import type { OkrAttachItem } from '@/views/okr/utils/attach';

const props = defineProps<{
  /** 库里的 `attach_json` 原文（JSON 数组文本）；空值/坏 JSON 都按「无附件」渲染 */
  json?: string | null;
  /** 行首标签，默认「附件」；同一区域并排多组时用来区分（如「计划附件」） */
  label?: string;
}>();

/** 解析一次即可：附件是低频小数组，不需要 watch，父级数据变了 computed 自然重算 */
const items = computed(() => parseAttachments(props.json));

function preview(item: OkrAttachItem): void {
  openFilePreview({
    fileName: item.name,
    fileHref: item.url,
    fileId: item.ossId || undefined
  });
}
</script>

<template>
  <div v-if="items.length" class="okr-attach">
    <span class="okr-attach__label">{{ props.label ?? '附件' }}</span>
    <NButton
      v-for="(item, index) in items"
      :key="`${item.url}-${index}`"
      size="tiny"
      secondary
      type="primary"
      class="okr-attach__item"
      @click="preview(item)"
    >
      {{ item.name }}
    </NButton>
  </div>
</template>

<style scoped>
/* 与目标详情既有的附件行观感一致：标签淡色、文件名单行截断，避免长文件名把布局撑爆 */
.okr-attach {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.okr-attach__label {
  font-size: 12px;
  opacity: 0.6;
}

.okr-attach__item {
  max-width: 220px;
}

.okr-attach__item :deep(.n-button__content) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
