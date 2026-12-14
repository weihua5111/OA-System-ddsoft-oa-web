<!--
  20261215-chenweihua
  PersonalPanelConfigBlock — 「个人面板」素材的悬浮工作条【设置】面板
  只做一件事：横幅配色，与【工作台设置 → 纯色横幅】(src/views/_common/basic-settings/components/workbench-settings.vue)
  同一组字段、同一份交互 —— theme=跟随系统主题色 / custom=指定颜色，取色器可清空，
  清空即回退跟随系统主题色。字段写进 props.config（bannerColorMode / bannerColor），
  由 PersonalPanelViewer 的 bannerStyle 消费，所以改完预览立刻生效。
  注意：这里的「主题色」指的是当前系统主题主色，不是工作台全局配置 —— 编排页是独立画布，
  节点没配置时按 theme 走，不读 wbConfig，避免两处设置互相打架。
  · 布局：只挂 .config-panel / .config-row / .config-tip 类名，两列网格、标签宽度、取色器压成
    色块这些全部由全局 config-block.css 提供（父级 BizSpecificPanel 已 import），本块不写
    scoped 样式覆盖 —— 一旦覆盖就会打散全局网格（该文件文首的铁律）。
-->
<script setup lang="ts">
import { computed } from 'vue';
import { NColorPicker, NRadio, NRadioGroup } from 'naive-ui';
import type { BusinessComponentConfig, PersonalPanelConfig } from '../../../types/business';

const props = defineProps<{ config: BusinessComponentConfig }>();
/** commit 载荷走 BizSpecificPanel.patchConfig 的契约（Record<string, unknown>），与其它设置块一致 */
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const cfg = computed(() => props.config as unknown as PersonalPanelConfig);
/** 配色模式：缺省按「跟随系统主题色」回显，与工作台 bannerColorMode 默认值一致 */
const colorMode = computed<'theme' | 'custom'>(() => (cfg.value.bannerColorMode === 'custom' ? 'custom' : 'theme'));
const bannerColor = computed(() => cfg.value.bannerColor ?? '');

function patch(p: Partial<PersonalPanelConfig>) {
  emit('commit', { ...p });
}

/** NRadioGroup 回传值域宽（string|number），这里收窄成横幅支持的两种模式 */
function onModeChange(val: 'theme' | 'custom') {
  patch({ bannerColorMode: val });
}

/** 取色器清空回传 null：落成空串，渲染侧按「未指定」回退主题色 */
function onColorChange(val: string | null) {
  patch({ bannerColor: val ?? '' });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">横幅配色：</span>
      <NRadioGroup size="small" :value="colorMode" @update:value="onModeChange">
        <NRadio value="theme">跟随系统主题色</NRadio>
        <NRadio value="custom">指定颜色</NRadio>
      </NRadioGroup>
    </div>
    <div v-if="colorMode === 'custom'" class="config-row">
      <span class="config-label">颜色：</span>
      <NColorPicker
        :value="bannerColor || null"
        :show-alpha="false"
        :modes="['hex']"
        size="small"
        :actions="['clear']"
        placeholder="选择颜色"
        @update:value="onColorChange"
      />
    </div>
    <p class="config-tip">
      与【工作台设置-纯色横幅】同一份配色口径：跟随主题色时整条横幅（渐变暗端、角标、投影）都由主题色派生；
      指定颜色只替换底色，清空即回到跟随主题色。
    </p>
  </div>
</template>
