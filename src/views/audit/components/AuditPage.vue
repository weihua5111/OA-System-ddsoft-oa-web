<script setup lang="ts">
// 20261225-chenweihua：内控审计各页统一页头，对齐 partner/PvPage（规范 §2.2）。
// 标题 h1 20px/600；描述收成疑问号（悬停看原文）；操作区紧随标题之后且固定不收缩。
// 20261227-L5：页头操作区末尾统一「打印」入口（按当前页标题打印，PDF 走浏览器打印对话框）。
import { ref } from 'vue';
import { NIcon, NTooltip } from 'naive-ui';
import { HelpCircleOutline, PrintOutline } from '@vicons/ionicons5';
import { auditNowText, auditPrint } from '../utils/audit-export';
import { useAuditI18n } from '../locales';

defineProps<{ title: string; desc?: string }>();

const { messages, formatMessage } = useAuditI18n();
const printTime = ref('');

function onPrint(): void {
  printTime.value = auditNowText();
  auditPrint();
}
</script>

<template>
  <div class="ap">
    <!-- 打印专用页眉：屏幕隐藏，@media print 时显示（标题 + 打印时间） -->
    <div class="ap-print-head" aria-hidden="true">
      <div class="aph-title">{{ title }}</div>
      <div class="aph-meta">
        {{ messages.print.headTitle }} ·
        {{ formatMessage(messages.print.printedAt, { time: printTime }) }}
      </div>
    </div>

    <!-- 20261227-chenweihua：支持可选 #side 插槽，与页头同排放置左侧工具区；未传时渲染结果与原布局一致 -->
    <div class="ap-top">
      <div v-if="$slots.side" class="ap-side"><slot name="side" /></div>
      <header class="ap-head">
        <h1 class="ap-title">{{ title }}</h1>
        <!-- 20261226-chenweihua：操作区紧随标题之后，不再推到右侧 -->
        <div v-if="$slots.actions" class="ap-actions"><slot name="actions" /></div>
        <!-- L5：统一打印按钮，固定在页头操作区末尾；.ap-actions 在打印时整体隐藏 -->
        <div class="ap-actions ap-print-actions">
          <button
            type="button"
            class="ap-print-btn"
            :aria-label="messages.actions.print"
            :title="messages.actions.print"
            @click="onPrint"
          >
            <NIcon :size="14" :component="PrintOutline" aria-hidden="true" />
            <span>{{ messages.actions.print }}</span>
          </button>
        </div>
        <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '440px' }">
          <template #trigger>
            <NIcon class="ap-help" :size="15" :component="HelpCircleOutline" />
          </template>
          {{ desc }}
        </NTooltip>
        <div v-if="$slots.nav" class="ap-nav"><slot name="nav" /></div>
      </header>
    </div>
    <div class="ap-body"><slot /></div>

    <!-- 打印专用页脚：屏幕隐藏，打印时输出统一说明（页码可在浏览器对话框页眉页脚中开启） -->
    <div class="ap-print-foot" aria-hidden="true">{{ messages.print.footNote }}</div>
  </div>
</template>

<style scoped>
.ap {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  min-height: 100%;
}
.ap-top {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  width: 100%;
  min-width: 0;
}
.ap-side {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}
.ap-head {
  display: flex;
  align-items: center;
  gap: 12px;
  /* 20261226-chenweihua：页头控件较多时允许整块换行，避免挤压标题或横向溢出 */
  flex-wrap: wrap;
  row-gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}
.ap-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.4;
  color: var(--pv-text);
  white-space: nowrap;
}
.ap-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s ease;
}
.ap-help:hover {
  color: var(--pv-primary);
}
.ap-nav {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.ap-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 20261226-chenweihua：宽度不足时操作区可收缩并在内部折行，不再撑破页头；不主动占满剩余宽度，保持问号紧随其后 */
  flex: 0 1 auto;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
  row-gap: 8px;
}
/* 20261226-chenweihua：筛选区放进页头后清除原主体布局残留的外边距，保证控件在页头内上下居中；放不下时允许折行 */
.ap-actions :deep(.filters) {
  flex-wrap: wrap;
  margin: 0;
  align-items: center;
  min-width: 0;
}
.ap-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/*
  20261225-chenweihua：根治「卡片上下贴在一起」。
  页面普遍把全部内容放进 <AuditPage> 默认插槽里的单个 <NSpin>，Naive 渲染的 .n-spin-content 是
  display:block、gap:normal，会把 .ap-body 的 16px 间距切断，插槽内连续面板之间变成 0px。
  这里只对 .ap-body 的「直接子级」NSpin 内容容器补纵向弹性间距，不误伤 PanelCard / 表格内部的 loading。
*/
.ap-body > :deep(.n-spin-container > .n-spin-content) {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* L5：页头末尾打印按钮（与 naive small 按钮视觉对齐，键盘可达） */
.ap-print-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}
.ap-print-btn:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
/* 打印页眉页脚仅在打印时可见 */
.ap-print-head,
.ap-print-foot {
  display: none;
}
@media print {
  .ap-print-head {
    display: block;
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid #999;
  }
  .aph-title {
    font-size: 16px;
    font-weight: 700;
    color: #000;
  }
  .aph-meta {
    margin-top: 4px;
    font-size: 10.5pt;
    color: #444;
  }
  .ap-print-foot {
    display: block;
    margin-top: 16px;
    padding-top: 8px;
    border-top: 1px solid #ccc;
    font-size: 9pt;
    color: #666;
  }
  .ap-print-btn {
    display: none;
  }
}
</style>
