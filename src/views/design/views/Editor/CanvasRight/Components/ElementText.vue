<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
const fontColor = ref('#000');
const handlePathText = ref(true);
</script>

<template>
  <div v-if="handlePathText" class="element-text">
    <ElRow class="mt-10">
      <ElCol :span="12">
        <ElSelect>
          <ElOption value="0"></ElOption>
        </ElSelect>
      </ElCol>
      <ElCol :span="12">
        <ElSelect>
          <ElOption value="0"></ElOption>
        </ElSelect>
      </ElCol>
    </ElRow>

    <ElRow class="mt-10">
      <ElCol :span="6">
        <ElTooltip placement="top" :content="$t('style.color')">
          <div class="tooltip-popover" @click.stop>
            <ElPopover trigger="click" placement="bottom" :width="265" @click.stop>
              <template #reference>
                <ElButton class="font-color">
                  <IconText />
                </ElButton>
              </template>
              <ColorPicker :model-value="fontColor" />
            </ElPopover>
          </div>
        </ElTooltip>
      </ElCol>
      <ElCol :span="6">
        <ElTooltip placement="top" :content="$t('style.highlight')">
          <div class="tooltip-popover" @click.stop>
            <ElPopover trigger="click" placement="bottom" :width="265">
              <template #reference>
                <ElButton class="high-light">
                  <IconHighLight />
                </ElButton>
              </template>
              <ColorPicker :model-value="fontColor" />
            </ElPopover>
          </div>
        </ElTooltip>
      </ElCol>
      <ElCol :span="12">
        <ElButtonGroup class="full-group">
          <ElTooltip placement="top" :content="$t('style.increaseFontSize')">
            <ElButton class="font-size">
              <IconFontSize />
              +
            </ElButton>
          </ElTooltip>

          <ElTooltip placement="top" :content="$t('style.decreaseFontSize')">
            <ElButton>
              <IconFontSize />
              -
            </ElButton>
          </ElTooltip>
        </ElButtonGroup>
      </ElCol>
    </ElRow>

    <ElRow class="mt-10">
      <ElButtonGroup class="full-group">
        <ElTooltip placement="top" :content="$t('style.bold')">
          <ElButton><IconTextBold /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.italic')">
          <ElButton><IconTextItalic /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.underline')">
          <ElButton><IconTextUnderline /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.strikethrough')">
          <ElButton><IconStrikethrough /></ElButton>
        </ElTooltip>
      </ElButtonGroup>
    </ElRow>

    <ElRow class="mt-10">
      <ElButtonGroup class="full-group">
        <ElTooltip placement="top" :content="$t('style.clearFormat')">
          <ElButton><IconFormat /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.formatPainter')">
          <ElButton><IconFormatBrush /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.decreaseIndent')">
          <ElButton><IconIndentLeft /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.increaseIndent')">
          <ElButton><IconIndentRight /></ElButton>
        </ElTooltip>
      </ElButtonGroup>
    </ElRow>

    <ElRow class="mt-10">
      <ElButtonGroup class="full-group">
        <ElTooltip placement="top" :content="$t('style.leftAlign')">
          <ElButton><IconAlignTextLeft /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.center')">
          <ElButton><IconAlignTextCenter /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.rightAlign')">
          <ElButton><IconAlignTextRight /></ElButton>
        </ElTooltip>
      </ElButtonGroup>
    </ElRow>

    <ElRow class="mt-10">
      <ElButtonGroup class="full-group">
        <ElTooltip placement="top" :content="$t('style.topAlign')">
          <ElButton><IconAlignTextTopOne /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.center')">
          <ElButton><IconAlignTextMiddleOne /></ElButton>
        </ElTooltip>
        <ElTooltip placement="top" :content="$t('style.bottomAlign')">
          <ElButton><IconAlignTextBottomOne /></ElButton>
        </ElTooltip>
      </ElButtonGroup>
    </ElRow>
  </div>
</template>

<style lang="scss" scoped>
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}
.switch-wrapper {
  text-align: right;
}
.slider {
  flex: 3;
}
</style>
