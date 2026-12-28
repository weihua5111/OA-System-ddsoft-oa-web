<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 布局 / 导航类组件渲染器：dropdown / segmented / grid / space / flex / split。
 *
 * 说明：
 *   - dropdown 用 Naive UI NDropdown（show=true + to=false 内联常显，避免 teleport 出节点盒）；
 *   - segmented 在 naive-ui 2.45.3 尚无 NSegmented，复用官方 NRadioGroup + NRadioButton
 *     （option-type="button"）实现同款分段控制器，不引入第二套 UI 库、不手写裸控件；
 *   - grid/space/flex/split 直接封装 NGrid/NGridItem、NSpace、NFlex、NSplit。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDropdown, NFlex, NGrid, NGridItem, NRadioButton, NRadioGroup, NSpace, NSplit, NTag } from 'naive-ui';
import type { ComponentSchema } from '../../types/schema';
import { dropdownView, flexView, gridView, segmentedView, spaceView, splitView } from '../../core/ui/read';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
  interactive: boolean;
}>();

defineOptions({ name: 'StudioLayoutKit' });

function viewOf<T>(read: (source: Record<string, unknown> | undefined) => T) {
  return computed<T>(() => {
    void props.revision;
    return read(props.node?.props);
  });
}

const dropdown = viewOf(dropdownView);
const segmented = viewOf(segmentedView);
const grid = viewOf(gridView);
const space = viewOf(spaceView);
const flex = viewOf(flexView);
const split = viewOf(splitView);

const segmentedState = ref(segmented.value.value);
watch(segmented, value => {
  segmentedState.value = value.value;
});

function onSegmentedUpdate(value: string) {
  segmentedState.value = value;
}
</script>

<template>
  <div class="studio-basic-ui__pane studio-layout-kit">
    <NDropdown
      v-if="node.type === 'dropdown'"
      class="studio-layout-kit__dropdown"
      :show="true"
      :to="false"
      :options="dropdown.options"
      :placement="dropdown.placement"
      :disabled="dropdown.disabled"
    >
      <NButton size="small" :disabled="dropdown.disabled">
        {{ dropdown.triggerText }}
      </NButton>
    </NDropdown>
    <NRadioGroup
      v-else-if="node.type === 'segmented'"
      option-type="button"
      :value="segmentedState"
      :disabled="segmented.disabled"
      :size="segmented.size"
      :name="`studio-segmented-${node.id}`"
      @update:value="onSegmentedUpdate"
    >
      <NRadioButton v-for="option in segmented.options" :key="option" :value="option">
        {{ option }}
      </NRadioButton>
    </NRadioGroup>
    <NGrid
      v-else-if="node.type === 'grid'"
      class="studio-layout-kit__grid"
      :cols="grid.columns"
      :x-gap="grid.xGap"
      :y-gap="grid.yGap"
    >
      <NGridItem v-for="(item, index) in grid.items" :key="index">
        <div class="studio-layout-kit__cell" data-ui-grid-item>
          {{ item }}
        </div>
      </NGridItem>
    </NGrid>
    <NSpace
      v-else-if="node.type === 'space'"
      class="studio-layout-kit__space"
      :vertical="space.vertical"
      :size="space.size"
      :align="space.align"
      :justify="space.justify"
      :wrap="space.wrap"
    >
      <NTag v-for="(item, index) in space.items" :key="index" size="small" :bordered="false" type="info">
        {{ item }}
      </NTag>
    </NSpace>
    <NFlex
      v-else-if="node.type === 'flex'"
      class="studio-layout-kit__flex"
      :vertical="flex.vertical"
      :justify="flex.justify"
      :align="flex.align"
      :gap="flex.gap"
      :wrap="flex.wrap"
    >
      <NTag v-for="(item, index) in flex.items" :key="index" size="small" :bordered="false" type="info">
        {{ item }}
      </NTag>
    </NFlex>
    <NSplit
      v-else-if="node.type === 'split'"
      class="studio-layout-kit__split"
      :direction="split.direction"
      :default-size="split.defaultSize"
      :disabled="split.disabled || !interactive"
    >
      <template #1>
        <div class="studio-layout-kit__pane" data-ui-split-pane="1">
          {{ split.firstTitle }}
        </div>
      </template>
      <template #2>
        <div class="studio-layout-kit__pane" data-ui-split-pane="2">
          {{ split.secondTitle }}
        </div>
      </template>
    </NSplit>
  </div>
</template>

<style scoped>
.studio-basic-ui__pane {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 4px;
  overflow: hidden;
}

.studio-layout-kit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 6px;
}

.studio-layout-kit__dropdown {
  align-self: flex-start;
}

.studio-layout-kit__cell {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 4px 8px;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: 1px dashed rgba(127, 127, 127, 0.45);
  border-radius: 4px;
}

.studio-layout-kit__space,
.studio-layout-kit__flex {
  width: 100%;
}

.studio-layout-kit__split {
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-height: 80px;
}

.studio-layout-kit__pane {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 40px;
  padding: 8px;
  font-size: 12px;
  border: 1px dashed rgba(127, 127, 127, 0.35);
  border-radius: 4px;
}
</style>
