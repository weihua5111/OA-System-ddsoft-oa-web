<script lang="ts" setup>
import { ref } from 'vue';
import { Search } from '@element-plus/icons-vue';
import { nanoid } from 'nanoid';
import type { Object as FabricObject } from 'fabric';
import { loadSVGFromString } from 'fabric';
import type { LinePoolItem, PathPoolItem } from '@/views/design/types/elements';
import { ElementNames } from '@/views/design/types/elements';
import { getImageDataURL, getImageText } from '@/views/design/utils/image';
import { useTemplatesStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useI18n from '@/views/design/hooks/useI18n';
import PathPool from './MaterialComponents/PathPool.vue';
import LinePool from './MaterialComponents/LinePool.vue';

const { t } = useI18n();
const { createLineElement, createPathElement } = useHandleCreate();
const activeMaterial = ref('data');

const drawLine = (line: LinePoolItem) => {
  const strokeDashArray: [number, number] | undefined = line.style === 'dashed' ? [6, 6] : undefined;
  createLineElement(line.data, line.points[0], line.points[1], strokeDashArray);
};

const drawPath = (shape: PathPoolItem) => {
  createPathElement(shape.path);
};

const svgCallback: any = (element: Element, fabricObject: FabricObject) => {
  const [canvas] = useCanvas();
  canvas.add(fabricObject);
};

const drawMaterial = async (files: File[]) => {
  const materialFile = files[0];
  const [canvas] = useCanvas();
  if (!materialFile) return;
  const dataText = await getImageText(materialFile);
  await loadSVGFromString(dataText, svgCallback);
  canvas.renderAll();
};
</script>

<template>
  <div class="layout-pool">
    <ElRow class="layout-search">
      <ElCol :span="5">
        <FileInput @change="(files: File[]) => drawMaterial(files)">
          <ElTooltip placement="top" :hide-after="0" :content="$t('message.searchMat')">
            <ElButton type="primary">
              <IconUpload />
            </ElButton>
          </ElTooltip>
        </FileInput>
      </ElCol>
      <ElCol :span="19">
        <ElInput :prefix-icon="Search" :placeholder="$t('message.searchMat')"></ElInput>
      </ElCol>
    </ElRow>
    <div>
      <ElTabs v-model="activeMaterial" class="layout-tabs material-tab">
        <ElTabPane :label="$t('message.recommendMat')" name="data">
          <LinePool @select="line => drawLine(line)" />
          <PathPool @select="path => drawPath(path)" />
        </ElTabPane>
        <ElTabPane :label="$t('message.myBookmarksMat')" name="self">{{ $t('message.myBookmarksMat') }}</ElTabPane>
        <ElTabPane :label="$t('message.myPurchasesMat')" name="team">{{ $t('message.myPurchasesMat') }}</ElTabPane>
      </ElTabs>
    </div>
  </div>
</template>

<style lang="scss" scoped>
:deep(.el-tabs__item) {
  padding: 0;
}
.layout-search {
  margin: 0 auto;
  width: 80%;
  padding: 20px 10px 10px;
}
.layout-upload {
  justify-content: center;
}
.layout-tabs {
  width: 90%;
  margin: 0 auto;
}
.layout-templates {
  display: flex;
  flex-wrap: wrap;
  padding: 2px;
  .thumbnail {
    display: flex;
    width: 124px;
    margin: 2px;
  }
  .thumbnail img {
    outline: 1px solid $borderColor;
    margin: 0 5px;
    cursor: pointer;
    &:hover {
      outline-color: $themeColor;
    }
  }
}
</style>

<style>
.el-tabs .el-tabs__nav {
  display: flex;
  flex-wrap: nowrap;
  justify-content: space-around;
  width: 100%;
}
.material-tab .el-tabs__content {
  height: 100vh;
  overflow-y: scroll;
}
</style>
