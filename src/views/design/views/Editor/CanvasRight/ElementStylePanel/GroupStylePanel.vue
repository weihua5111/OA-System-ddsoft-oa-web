<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import { CharSpaceLibs, FontSizeLibs, LineHeightLibs } from '@/views/design/configs/texts';
import { WEB_FONTS } from '@/views/design/configs/fonts';
import type { FontGroupOption } from '@/views/design/types/elements';
import { ElementNames } from '@/views/design/types/elements';
import type {
  CanvasElement,
  GroupElement,
  ImageElement,
  PathElement,
  TextboxElement
} from '@/views/design/types/canvas';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementEffects from '../Components/ElementEffects.vue';
// 组合元素编辑
// http://jsfiddle.net/crandellws/1cad3e4o/
const [canvas] = useCanvas();
const { activeElementList, canvasObject, systemFonts } = storeToRefs(useMainStore());

const handleGroupElement = computed(() => canvasObject.value as GroupElement);
const handleTextboxElement = computed(() => {
  if (!handleGroupElement.value) return;
  if (!handleGroupElement.value.objects) return;
  const textboxElements = handleGroupElement.value._objects.filter(obj => obj.type === ElementNames.TEXTBOX);
  return textboxElements[0] as TextboxElement;
});
const handleOutlineElement = computed(() => {
  if (!handleGroupElement.value) return;
  if (!handleGroupElement.value._objects) return;
  const outlineElements = handleGroupElement.value._objects.filter(
    obj => obj.type === ElementNames.IMAGE || obj.type === ElementNames.PATH
  );
  return outlineElements[0] as ImageElement | PathElement;
});
const hasTextbox = computed(() => Boolean(handleTextboxElement.value));

const fillColor = ref('#fff');
const outlineColor = ref('#fff');
const fontColor = ref('#fff');
const backgroundColor = ref('#fff');

const outlineStyle = ref(0);
const outlineWidth = ref(0);

// 20260321-阚文峰性能优化：引入特定重复标记，避免组属性修改时每个属性都触发一次canvas.renderAll()
// 改为在组下属性microtask 时统一渲染一次，大幅减少重绘次数
let _pendingRender = false;
const scheduleRender = () => {
  if (_pendingRender) return;
  _pendingRender = true;
  Promise.resolve().then(() => {
    if (canvas) canvas.renderAll();
    _pendingRender = false;
  });
};

// watch(handleGroupElement, () => {
//   if (!handleGroupElement.value) return
//   if (handleTextboxElement.value) {
//     fontColor.value = handleTextboxElement.value.fill as string
//   }
//   if (handleOutlineElement.value && handleOutlineElement.value.stroke && handleOutlineElement.value.strokeWidth) {
//     outlineColor.value = handleOutlineElement.value.stroke as string
//     outlineWidth.value = handleOutlineElement.value.strokeWidth
//   }
// })
const computedFillColor = computed(() => {
  if (!handleGroupElement.value) return '';
});

const fontOptionGroups = ref<FontGroupOption[]>([
  {
    label: '系统字体',
    options: systemFonts.value
  },
  {
    label: '在线字体',
    options: WEB_FONTS
  }
]);

// 修改字体大小
const handleElementFontsize = (mode: string) => {
  if (mode === '+') {
    handleGroupElement.value._objects.forEach(obj => {
      if (obj.type === ElementNames.TEXTBOX) {
        const textbox = obj as TextboxElement;
        const fontSize = textbox.fontSize ? textbox.fontSize : 36;
        textbox.set({ fontSize: fontSize + 1 });
      }
    });
  } else {
    handleGroupElement.value._objects.forEach(obj => {
      if (obj.type === ElementNames.TEXTBOX) {
        const textbox = obj as TextboxElement;
        const fontSize = textbox.fontSize ? textbox.fontSize : 36;
        textbox.set({ fontSize: fontSize - 1 });
      }
    });
  }
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改填充颜色
const updateFillColor = (color: string) => {
  fillColor.value = color;
  const setFill = (groupElement: GroupElement) => {
    groupElement._objects.forEach(obj => {
      const canvasElement = obj as CanvasElement;
      if (canvasElement.type === ElementNames.GROUP) {
        setFill(canvasElement as GroupElement);
        return;
      }
      canvasElement.fill = color;
    });
  };
  setFill(handleGroupElement.value);
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改字体颜色
const updateFontColor = (color: string) => {
  fontColor.value = color;
  handleGroupElement.value._objects.forEach(obj => {
    if (obj.type === ElementNames.TEXTBOX) {
      const textbox = obj as TextboxElement;
      textbox.set({ fill: color });
    }
  });
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改背景颜色
const updateBackgroundColor = (color: string) => {
  backgroundColor.value = color;
  handleGroupElement.value._objects.forEach(obj => {
    if (obj.type === ElementNames.TEXTBOX) {
      const textbox = obj as TextboxElement;
      textbox.set({ backgroundColor: color });
    }
  });
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改字体大小
const changeFontSize = () => {
  if (!handleTextboxElement.value) return;
  handleGroupElement.value._objects.forEach(obj => {
    if (obj.type === ElementNames.TEXTBOX) {
      const textbox = obj as TextboxElement;
      textbox.set({ fontSize: handleTextboxElement.value?.fontSize });
    }
  });
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改字体样式
const changeFontFamily = () => {
  if (!handleTextboxElement.value) return;
  handleGroupElement.value._objects.forEach(obj => {
    if (obj.type === ElementNames.TEXTBOX) {
      const textbox = obj as TextboxElement;
      textbox.set({ fontFamily: handleTextboxElement.value?.fontFamily });
    }
  });
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改边框颜色
const updateOutlineColor = (color: string) => {
  outlineColor.value = color;
  handleGroupElement.value._objects.forEach(obj => {
    if (obj.type === ElementNames.IMAGE || obj.type === ElementNames.PATH) {
      const element = obj as PathElement | ImageElement;
      element.stroke = color;
    }
  });
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改边框宽度
const changeOutlineWidth = () => {
  handleGroupElement.value._objects.forEach(obj => {
    if (obj.type === ElementNames.IMAGE || obj.type === ElementNames.PATH) {
      const element = obj as PathElement | ImageElement;
      element.strokeWidth = outlineWidth.value;
    }
  });
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改边框样式
const changeOutlineStyle = () => {
  handleGroupElement.value._objects.forEach(obj => {
    if (obj.type === ElementNames.IMAGE || obj.type === ElementNames.PATH) {
      const element = obj as PathElement | ImageElement;
      element.strokeWidth = outlineWidth.value;
    }
  });
  // 20260321-阚文峰性能优化：使用 scheduleRender() 替换 canvas.renderAll()，大量重复渲染减少次数
  scheduleRender();
};

// 修改边框/线条样式
// const updateOutline = (outlineProps: Partial<PPTElementOutline>) => {

// for (const el of activeElementList.value) {
//   if (
//     el.type === 'text' ||
//     el.type === 'image' ||
//     el.type === 'shape' ||
//     el.type === 'table' ||
//     el.type === 'chart'
//   ) {
//     const outline = el.outline || { width: 2, color: '#000', style: 'solid' }
//     const props = { outline: { ...outline, ...outlineProps } }
// }
// outline.value = { ...outline.value, ...outlineProps }
// }
</script>

<template>
  <div class="multi-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />

    <div class="row">
      <!-- 2026-10-03 chenweihua：外观tab精致化 - 属性标签统一 12px/500/深色 -->
      <div class="label" style="flex: 2">填充颜色：</div>
      <ElPopover trigger="click" width="265">
        <template #reference>
          <ColorButton :color="fillColor" style="flex: 3" />
        </template>
        <ColorPicker :model-value="fillColor" @update:modelValue="(value: string) => updateFillColor(value)" />
      </ElPopover>
    </div>

    <ElDivider style="margin: 12px 0" />

    <div class="row">
      <div class="label" style="flex: 2">边框样式：</div>
      <ElSelect v-model="outlineStyle" style="flex: 3" @change="changeOutlineStyle">
        <ElOption :value="0" label="实线边框"></ElOption>
        <ElOption :value="1" label="虚线边框"></ElOption>
      </ElSelect>
    </div>
    <div class="row">
      <div class="label" style="flex: 2">边框颜色：</div>
      <ElPopover trigger="click" width="265">
        <template #reference>
          <ColorButton :color="outlineColor || '#000'" style="flex: 3" />
        </template>
        <ColorPicker :model-value="outlineColor" @update:modelValue="(value: string) => updateOutlineColor(value)" />
      </ElPopover>
    </div>
    <div class="row">
      <div class="label" style="flex: 2">边框粗细：</div>
      <ElInputNumber v-model="outlineWidth" style="flex: 3" @change="changeOutlineWidth"></ElInputNumber>
    </div>

    <ElDivider style="margin: 12px 0" />
    <ElementEffects />

    <ElDivider style="margin: 12px 0" />

    <div v-if="hasTextbox && handleTextboxElement">
      <ElRow>
        <ElCol :span="12">
          <ElSelect v-model="handleTextboxElement.fontFamily" @change="changeFontFamily">
            <ElOptionGroup v-for="group in fontOptionGroups" :key="group.label" :label="group.label">
              <ElOption
                v-for="item in group.options"
                :key="item"
                :value="item.value"
                :label="item.label"
                :style="{ fontFamily: item.value }"
              ></ElOption>
            </ElOptionGroup>
          </ElSelect>
        </ElCol>
        <ElCol :span="12">
          <ElSelect v-model="handleTextboxElement.fontSize" @change="changeFontSize">
            <ElOption v-for="item in FontSizeLibs" :key="item" :label="item" :value="item"></ElOption>
          </ElSelect>
        </ElCol>
      </ElRow>

      <ElRow class="mt-10">
        <ElCol :span="6">
          <ElTooltip placement="top" content="文字颜色" :hide-after="0">
            <div class="tooltip-popover" @click.stop>
              <ElPopover trigger="click" placement="bottom" :width="265" @click.stop>
                <template #reference>
                  <ElButton class="font-color">
                    <TextColorButton :color="fillColor">
                      <IconText />
                    </TextColorButton>
                  </ElButton>
                </template>
                <ColorPicker :model-value="fillColor" @update:modelValue="(color: string) => updateFontColor(color)" />
              </ElPopover>
            </div>
          </ElTooltip>
        </ElCol>
        <ElCol :span="6">
          <ElTooltip placement="top" content="文字高亮" :hide-after="0">
            <div class="tooltip-popover" @click.stop>
              <ElPopover trigger="click" placement="bottom" :width="265">
                <template #reference>
                  <ElButton class="high-light">
                    <TextColorButton :color="backgroundColor">
                      <IconHighLight />
                    </TextColorButton>
                  </ElButton>
                </template>
                <ColorPicker
                  :model-value="backgroundColor"
                  @update:modelValue="(color: string) => updateBackgroundColor(color)"
                />
              </ElPopover>
            </div>
          </ElTooltip>
        </ElCol>
        <ElCol :span="12">
          <ElButtonGroup class="full-group">
            <ElTooltip placement="top" content="增大字号" :hide-after="0">
              <ElButton class="font-size" @click="handleElementFontsize('+')">
                <IconFontSize />
                +
              </ElButton>
            </ElTooltip>

            <ElTooltip placement="top" content="减小字号" :hide-after="0">
              <ElButton @click="handleElementFontsize('-')">
                <IconFontSize />
                -
              </ElButton>
            </ElTooltip>
          </ElButtonGroup>
        </ElCol>
      </ElRow>

      <ElRow class="mt-10">
        <ElRadioGroup class="full-ratio">
          <ElTooltip placement="top" content="左对齐" :hide-after="0">
            <ElRadioButton value="left">
              <IconAlignTextLeft />
            </ElRadioButton>
          </ElTooltip>
          <ElTooltip placement="top" content="居中" :hide-after="0">
            <ElRadioButton value="center">
              <IconAlignTextCenter />
            </ElRadioButton>
          </ElTooltip>
          <ElTooltip placement="top" content="右对齐" :hide-after="0">
            <ElRadioButton value="right">
              <IconAlignTextRight />
            </ElRadioButton>
          </ElTooltip>
        </ElRadioGroup>
      </ElRow>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 组合面板统一紧凑布局与精致细节
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.label {
  font-size: 12px;
  color: $textPrimary;
  font-weight: 500;
}
.font-size-btn {
  padding: 0;
}
.mt-10 {
  margin-top: 8px;
}
.full-group {
  display: flex;
  flex: 1;
  .el-button {
    width: 50%;
  }
}
.tooltip-popover {
  .el-button {
    width: 100%;
    border-radius: 0;
  }
  .font-color {
    border-top-left-radius: 4px;
    border-bottom-left-radius: 4px;
    border-right: 0;
  }
  .high-light {
    border-right: 0;
  }
}
.font-size {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
.full-ratio {
  display: flex;
  flex: 1;
  .el-radio-button {
    position: relative;
    display: inline-flex;
    outline: 0;
    flex: 1;
  }
  .el-radio-button__inner {
    width: 100%;
  }
}
</style>

<style scoped>
/* 2026-10-03 chenweihua：外观tab精致化 - 对齐按钮组圆角衔接 */
:deep(.full-ratio .el-radio-button__inner) {
  width: 100%;
}
:deep(.full-ratio .el-radio-button) {
  position: relative;
  display: inline-flex;
  outline: 0;
  flex: 1;
}
:deep(.full-ratio .el-radio-button:first-child .el-radio-button__inner) {
  border-radius: 6px 0 0 6px;
}
:deep(.full-ratio .el-radio-button:last-child .el-radio-button__inner) {
  border-radius: 0 6px 6px 0;
}
</style>
