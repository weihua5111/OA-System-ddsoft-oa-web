<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import type { FabricObject } from 'fabric';
import { IText, Textbox } from 'fabric';
import { nanoid } from 'nanoid';
import * as opentype from 'opentype.js';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import { CharSpaceLibs, FontSizeLibs, LineHeightLibs } from '@/views/design/configs/texts';
import { WEB_FONTS } from '@/views/design/configs/fonts';
import { propertiesToInclude } from '@/views/design/configs/canvas';
import type { TextboxElement } from '@/views/design/types/canvas';
import type { FontGroupOption } from '@/views/design/types/elements';
import { ElementNames } from '@/views/design/types/elements';
import { loadFont } from '@/views/design/utils/fonts';
import { ArcText } from '@/views/design/extension/object/ArcText';
import { CurvedText } from '@/views/design/extension/object/CurvedText';
import { VerticalText } from '@/views/design/extension/object/VerticalText';
// 20260809-ChenWeihua-Fix: opentype.js 是 esbuild 打包的 UMD/ESM 混合模块，
// Vite 预构建后的 ESM 版本没有 default 导出（仅在 Node CJS 解析时才有），
// 必须用命名空间导入（namespace import）才能在浏览器 ESM 环境下工作。
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementStroke from '../Components/ElementStroke.vue';
import ElementShadow from '../Components/ElementShadow.vue';
import ElementOpacity from '../Components/ElementOpacity.vue';
import ElementPatterns from '../Components/ElementPatterns.vue';
import ElementEffects from '../Components/ElementEffects.vue';
import ElementFill from '../Backgrounds/ElementFill.vue';

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject, systemFonts, onlineFonts } = storeToRefs(mainStore);
const { createPathElement } = useHandleCreate();
const [canvas] = useCanvas();
const handleElement = computed(() => canvasObject.value as Textbox | ArcText);
const elementGrapheme = computed(() => handleElement.value.type.toLowerCase() !== ElementNames.VERTICALTEXT);
const elementBackgrounColor = computed(() => {
  if (handleElement.value.type.toLowerCase() === ElementNames.ARCTEXT) {
    return handleElement.value.textBackgroundColor;
  }
  return handleElement.value.backgroundColor;
});
const hasFontFamily = computed(() => handleElement.value.fontFamily);
const hasFontWeight = computed(() => handleElement.value.fontWeight !== 'normal');
const hasFontStyle = computed(() => handleElement.value.fontStyle !== 'normal');
const hasUnderline = computed(() => handleElement.value.underline);
const hasLinethrough = computed(() => handleElement.value.linethrough);
const textAlign = computed(() => handleElement.value.textAlign);
const hasStroke = computed(() => Boolean(handleElement.value.stroke));
const hasShadow = computed(() => Boolean(handleElement.value.shadow));
const hasPatterns = computed(() => (handleElement.value as TextboxElement).fillType === 1);
const elementFontFamily = ref<string>(hasFontFamily.value);
const fontOptionGroups = ref<FontGroupOption[]>([
  {
    label: '系统字体',
    options: systemFonts.value
  },
  {
    label: '在线字体',
    options: onlineFonts.value
  }
]);

// 修改字体时
const handleElementFontFamily = (fontFamily: string) => {
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ fontFamily });
  } else {
    templatesStore.modifedElement(handleElement.value, { fontFamily });
  }
  canvas.renderAll();
};

// 修改输入字体大小
const handleElementInputSize = (val: string | number) => {
  const valStr = String(val).replace(/[^\d]/g, '');
  if (valStr) {
    templatesStore.modifedElement(handleElement.value, { fontSize: valStr });
  }
};

// 修改字体大小
const handleElementFontSize = (fontSize: string | number) => {
  const fontSizeStr = String(fontSize).replace(/[^\d]/g, '');
  if (!fontSizeStr) return;
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ fontSize: fontSizeStr });
  } else {
    templatesStore.modifedElement(handleElement.value, { fontSize: fontSizeStr });
  }
  canvas.renderAll();
};

// 修改字体颜色
const updateFontColor = (fill: string) => {
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ fill });
  } else {
    templatesStore.modifedElement(handleElement.value, { fill, color: fill });
  }
};

// 修改背景颜色
const updateBackgroundColor = (backgroundColor: string) => {
  let changeData: Record<string, any> = { backgroundColor };
  if (handleElement.value.type.toLowerCase() === ElementNames.ARCTEXT) {
    changeData = { textBackgroundColor: backgroundColor };
  }
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles(changeData);
  } else {
    templatesStore.modifedElement(handleElement.value, changeData);
  }
};

// 修改字体大小
const handleElementFontsize = (mode: string) => {
  if (handleElement.value.fontSize <= 6) return;
  const fontSize = mode === '+' ? handleElement.value.fontSize + 1 : handleElement.value.fontSize - 1;
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ fontSize });
  } else {
    templatesStore.modifedElement(handleElement.value, { fontSize });
  }
  canvas.renderAll();
};

// 修改字体加粗
const handleElementBlod = () => {
  const fontBold = 'bold';
  const fontNormal = 'normal';
  if (handleElement.value.isEditing) {
    const blodState = handleElement.value.getSelectionStyles().find(item => item.fontWeight !== fontBold);
    if (!blodState || (JSON.stringify(blodState) === '{}' && handleElement.value.fontWeight === fontBold)) {
      handleElement.value.setSelectionStyles({ fontWeight: fontNormal });
    } else {
      handleElement.value.setSelectionStyles({ fontWeight: fontBold });
    }
  } else {
    const elementStyle = handleElement.value.styles;
    if (handleElement.value.fontWeight === fontBold) {
      templatesStore.modifedElement(handleElement.value, { fontWeight: fontNormal });
      for (const i in elementStyle) {
        for (const j in elementStyle[i]) {
          (elementStyle[i][j] as TextboxElement).set({ fontWeight: fontNormal });
        }
      }
    } else {
      templatesStore.modifedElement(handleElement.value, { fontWeight: fontBold });
      for (const i in elementStyle) {
        for (const j in elementStyle[i]) {
          (elementStyle[i][j] as TextboxElement).set({ fontWeight: fontBold });
          // elementStyle[i][j].fontWeight = fontBold
        }
      }
    }
  }
};

// 修改斜体
const handleElementItalic = () => {
  const fontStyle = handleElement.value.fontStyle === 'italic' ? 'normal' : 'italic';

  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ fontStyle });
  } else {
    templatesStore.modifedElement(handleElement.value, { fontStyle });
  }
};

// 修改删除线
const handleElementLinethrough = () => {
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ linethrough: !handleElement.value.linethrough });
  } else {
    templatesStore.modifedElement(handleElement.value, { linethrough: !handleElement.value.linethrough });
  }
};

// 修改下划线
const handleElementUnderline = () => {
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ underline: !handleElement.value.underline });
  } else {
    templatesStore.modifedElement(handleElement.value, { underline: !handleElement.value.underline });
  }
};

// 修改字体居中
const handleTextAlign = (textAlign: string) => {
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ textAlign });
  } else {
    templatesStore.modifedElement(handleElement.value, { textAlign });
  }
};

// 修改间距
const handleElementCharSpacing = (mode: '+' | '-') => {
  const handleCharSpacing = handleElement.value.charSpacing;
  const charSpacing = mode === '+' ? handleCharSpacing + 10 : handleCharSpacing - 10;
  templatesStore.modifedElement(handleElement.value, { charSpacing });
};

const changeLineHeight = (lineHeight: number) => {
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ lineHeight });
  } else {
    templatesStore.modifedElement(handleElement.value, { lineHeight });
  }
};

const changeCharSpacing = (charSpacing: number) => {
  if (handleElement.value.isEditing) {
    handleElement.value.setSelectionStyles({ charSpacing });
  } else {
    templatesStore.modifedElement(handleElement.value, { charSpacing });
  }

  canvas.renderAll();
};

const handleElementArrange = (status: boolean) => {
  const options = (handleElement.value as any).toObject(propertiesToInclude as any[]);
  options.lineHeight = 12;
  delete options.type;
  options.id = nanoid(10);
  let textElement: FabricObject = new Textbox(handleElement.value.text, options);
  if (status) {
    textElement = new VerticalText(handleElement.value.text, options);
  }
  const activeObject = canvas.getActiveObject();
  if (activeObject) canvas.remove(activeObject);
  canvas.discardActiveObject();
  canvas.add(textElement);
  templatesStore.addElement(textElement);
  canvas.setActiveObject(textElement);
  mainStore.setCanvasObject(textElement);
  canvas.renderAll();
};

const handleElementCurve = async () => {
  // ElMessage
  let fontElement: opentype.Font | undefined;
  if (WEB_FONTS.filter(item => item.value === hasFontFamily.value)[0]) {
    const fontURL =
      import.meta.env.MODE === 'production'
        ? `/assets/${hasFontFamily.value}.ttf`
        : `/src/assets/fonts/${hasFontFamily.value}.ttf`;
    fontElement = await opentype.load(fontURL);
  } else {
    const fontData = await loadFont(hasFontFamily.value);
    if (!fontData) return;
    const fontBlob = await fontData.blob();
    const fontBuffer = await fontBlob.arrayBuffer();
    fontElement = opentype.parse(fontBuffer);
  }
  if (!fontElement) return;
  const path = fontElement.getPath(handleElement.value.text, 0, 0, handleElement.value.fontSize);
  createPathElement(path.toPathData(2), handleElement.value.left, handleElement.value.top);
  canvas.remove(handleElement.value);
  canvas.renderAll();
};

const handleElementDeformation = () => {
  const options = (handleElement.value as any).toObject(propertiesToInclude as any[]) as any;
  options.originType = options.type;
  delete options.type;
  options.id = nanoid(10);
  let text;
  if (handleElement.value.type.toLowerCase() === ElementNames.ARCTEXT) {
    text = new IText(options.text, options);
  } else {
    text = new ArcText(options.text, options);
  }
  canvas.add(text);
  handleElement.value.set({ visible: false });
  templatesStore.addElement(text);
  canvas.setActiveObject(text);
  canvas.renderAll();
};

const changeArcTextRadius = (val: number) => {
  (handleElement.value as ArcText).setRadius(val);
  templatesStore.modifedElement(handleElement.value, { radius: val });
};

const changeArcTextStatus = (showCurvature: boolean) => {
  (handleElement.value as ArcText).set({ showCurvature });
  templatesStore.modifedElement(handleElement.value, { showCurvature });
};
</script>

<template>
  <div class="text-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />
    <ElRow>
      <ElCol :span="12">
        <ElSelect v-model="elementFontFamily" placement="left" @change="handleElementFontFamily">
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
        <ElSelect
          v-model="handleElement.fontSize"
          filterable
          allow-create
          default-first-option
          :filter-method="handleElementInputSize"
          placement="left"
          @change="handleElementFontSize"
        >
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
                  <TextColorButton :color="handleElement.color">
                    <IconText />
                  </TextColorButton>
                </ElButton>
              </template>
              <ColorPicker
                :model-value="handleElement.color"
                @update:modelValue="(color: string) => updateFontColor(color)"
              />
            </ElPopover>
          </div>
        </ElTooltip>
      </ElCol>
      <ElCol :span="6">
        <ElTooltip placement="top" content="背景颜色" :hide-after="0">
          <div class="tooltip-popover" @click.stop>
            <ElPopover trigger="click" placement="bottom" :width="265">
              <template #reference>
                <ElButton class="high-light">
                  <TextColorButton :color="elementBackgrounColor">
                    <IconHighLight />
                  </TextColorButton>
                </ElButton>
              </template>
              <ColorPicker
                :model-value="elementBackgrounColor"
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
      <div class="full-checkbox">
        <ElTooltip placement="top" content="加粗" :hide-after="0">
          <ElCheckboxButton :value="hasFontWeight" @change="handleElementBlod()">
            <IconTextBold />
          </ElCheckboxButton>
        </ElTooltip>
        <ElTooltip placement="top" content="斜体" :hide-after="0">
          <ElCheckboxButton v-model="hasFontStyle" @change="handleElementItalic()">
            <IconTextItalic />
          </ElCheckboxButton>
        </ElTooltip>
        <ElTooltip placement="top" content="下划线" :hide-after="0">
          <ElCheckboxButton v-model="hasUnderline" @change="handleElementUnderline()">
            <IconTextUnderline />
          </ElCheckboxButton>
        </ElTooltip>
        <ElTooltip placement="top" content="删除线" :hide-after="0">
          <ElCheckboxButton v-model="hasLinethrough" @change="handleElementLinethrough()">
            <IconStrikethrough />
          </ElCheckboxButton>
        </ElTooltip>
      </div>
    </ElRow>

    <ElRow class="mt-10">
      <ElButtonGroup class="full-group">
        <ElTooltip placement="top" content="纵向" :hide-after="0">
          <ElButton :type="elementGrapheme ? 'primary' : ''" @click="handleElementArrange(false)">
            <IconTextRotationNone />
          </ElButton>
        </ElTooltip>
        <ElTooltip placement="top" content="垂直" :hide-after="0">
          <ElButton :type="!elementGrapheme ? 'primary' : ''" @click="handleElementArrange(true)">
            <IconTextRotationDown />
          </ElButton>
        </ElTooltip>
        <ElTooltip placement="top" content="减小间距" :hide-after="0">
          <ElButton @click="handleElementCharSpacing('-')">
            <IconIndentLeft />
          </ElButton>
        </ElTooltip>
        <ElTooltip placement="top" content="增大间距" :hide-after="0">
          <ElButton @click="handleElementCharSpacing('+')">
            <IconIndentRight />
          </ElButton>
        </ElTooltip>
      </ElButtonGroup>
    </ElRow>

    <ElRow class="mt-10">
      <ElCol :span="24">
        <ElRadioGroup v-model="textAlign" class="full-ratio" @change="handleTextAlign">
          <ElTooltip placement="top" content="左对齐" :hide-after="0">
            <ElRadioButton value="justify-left">
              <IconAlignTextLeft />
            </ElRadioButton>
          </ElTooltip>
          <ElTooltip placement="top" content="居中" :hide-after="0">
            <ElRadioButton value="justify-center">
              <IconAlignTextCenter />
            </ElRadioButton>
          </ElTooltip>
          <ElTooltip placement="top" content="右对齐" :hide-after="0">
            <ElRadioButton value="justify-right">
              <IconAlignTextRight />
            </ElRadioButton>
          </ElTooltip>
          <ElTooltip placement="top" content="两端对齐" :hide-after="0">
            <ElRadioButton value="justify">
              <IconAlignTextBoth />
            </ElRadioButton>
          </ElTooltip>
        </ElRadioGroup>
      </ElCol>
    </ElRow>

    <ElRow class="mt-10">
      <ElCol :span="12">
        <ElTooltip placement="top" content="变形" :hide-after="0">
          <ElButton class="full-button" @click="handleElementCurve">
            <IconTextStyleOne />
          </ElButton>
        </ElTooltip>
      </ElCol>
      <ElCol :span="12">
        <ElTooltip placement="top" content="变形" :hide-after="0">
          <ElButton
            class="full-button"
            :type="handleElement.type.toLowerCase() === ElementNames.ARCTEXT ? 'primary' : ''"
            @click="handleElementDeformation"
          >
            <i class="handler-item iconfont icon-text-path" />
          </ElButton>
        </ElTooltip>
      </ElCol>
    </ElRow>

    <ElRow v-show="handleElement.type.toLowerCase() === ElementNames.ARCTEXT" class="mt-10">
      <ElCol :span="4" class="flex-align">
        <ElRadioGroup
          v-model="(handleElement as ArcText).showCurvature"
          class="full-ratio"
          @change="changeArcTextStatus"
        >
          <ElTooltip v-if="(handleElement as ArcText).showCurvature" placement="top" content="隐藏弧度" :hide-after="0">
            <ElRadioButton :value="false">
              <IconPreviewClose />
            </ElRadioButton>
          </ElTooltip>
          <ElTooltip v-else placement="top" content="显示弧度" :hide-after="0">
            <ElRadioButton :value="true">
              <IconPreviewOpen />
            </ElRadioButton>
          </ElTooltip>
        </ElRadioGroup>
      </ElCol>
      <ElCol :span="1"></ElCol>
      <ElCol :span="12" class="flex-align">
        <ElSlider
          v-model="(handleElement as ArcText).radius"
          :min="66"
          :max="1000"
          :step="1"
          size="small"
          @change="changeArcTextRadius"
        ></ElSlider>
      </ElCol>
      <ElCol :span="1"></ElCol>
      <ElCol :span="6" class="flex-align">
        <ElInput
          v-model="(handleElement as ArcText).radius"
          :min="1"
          :max="10"
          controls-position="right"
          size="default"
        />
      </ElCol>
    </ElRow>

    <ElDivider style="margin: 12px 0" />
    <ElementFill />
    <ElDivider style="margin: 12px 0" />

    <div class="row">
      <div style="flex: 2">行间距:</div>
      <ElSelect
        v-model="handleElement.lineHeight"
        style="flex: 3"
        suffix-icon="IconRowHeight"
        @change="changeLineHeight"
      >
        <ElOption v-for="item in LineHeightLibs" :key="item" :value="item" :label="item"></ElOption>
      </ElSelect>
      <div style="flex: 1"></div>
      <div style="flex: 2">字间距:</div>
      <ElSelect
        v-model="handleElement.charSpacing"
        style="flex: 3"
        suffix-icon="IconFullwidth"
        @change="changeCharSpacing"
      >
        <ElOption v-for="item in CharSpaceLibs" :key="item" :value="item" :label="item"></ElOption>
      </ElSelect>
    </div>

    <ElDivider style="margin: 12px 0" />
    <ElementEffects />
    <ElDivider style="margin: 12px 0" />
    <ElementStroke :has-stroke="hasStroke" />
    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="hasShadow" />
    <ElDivider style="margin: 12px 0" />
    <ElementPatterns :has-patterns="hasPatterns" />
    <ElDivider style="margin: 12px 0" />
    <ElementOpacity />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 文本样式面板统一优化
.text-style-panel {
  user-select: none;
}
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.preset-style {
  display: flex;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.preset-style-item {
  width: 50%;
  height: 50px;
  border: solid 1px #d6d6d6;
  box-sizing: border-box;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  cursor: pointer;
  transition: all $transitionDelay;

  &:hover {
    border-color: $themeColor;
    color: $themeColor;
    z-index: 1;
  }

  &:nth-child(2n) {
    margin-left: -1px;
  }
  &:nth-child(n + 3) {
    margin-top: -1px;
  }
}
.font-size-btn {
  padding: 0;
}
.link-popover {
  width: 240px;
  .btns {
    margin-top: 10px;
    text-align: right;
  }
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
.flex-align {
  display: flex;
  align-items: center;
}

.full-checkbox {
  display: flex;
  flex: 1;
}
.full-button {
  width: 100%;
  .iconfont {
    font-size: 32px;
  }
}
</style>

<style scoped>
:deep(.full-ratio .el-radio-button__inner) {
  width: 100%;
}

:deep(.full-ratio .el-radio-button) {
  position: relative;
  display: inline-flex;
  outline: 0;
  flex: 1;
}
:deep(.full-checkbox .el-checkbox-button) {
  position: relative;
  display: inline-flex;
  outline: 0;
  flex: 1;
}

:deep(.full-checkbox .el-checkbox-button__inner) {
  width: 100%;
}
</style>
