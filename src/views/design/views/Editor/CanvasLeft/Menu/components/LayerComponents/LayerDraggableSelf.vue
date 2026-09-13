<script lang="ts" setup>
import type { PropType } from 'vue';
import type { SerializedObjectProps } from 'fabric';
import { Object as FabricObject } from 'fabric';
import Draggable from 'vuedraggable';
import { ElementNames } from '@/views/design/types/elements';
import { contextMenusThumbnails } from '@/views/design/configs/contextMenu';
import useHandleElement from '@/views/design/hooks/useHandleElement';
import LayerDraggableSon from './LayerDraggableSon.vue';
import LayerDraggableCom from './LayerDraggableCom.vue';

const props = defineProps({
  elements: {
    type: Object as PropType<SerializedObjectProps[]>,
    required: true
  },
  index: {
    type: Number,
    required: true
  }
});

const { sortElement, layerElement } = useHandleElement();
</script>

<template>
  <Draggable
    class="layer-draggable"
    group="group"
    :model-value="props.elements"
    :animation="300"
    :scroll="true"
    :scroll-sensitivity="50"
    :set-data="null"
    :move="layerElement"
    item-key="id"
    @change="sortElement"
  >
    <template #item="{ element }">
      <div v-design-contextmenu="contextMenusThumbnails">
        <LayerDraggableCom :index="props.index" :element="element" />
        <LayerDraggableSon
          v-if="element.type.toLowerCase() === ElementNames.GROUP && element.objects"
          v-show="element.isShow"
          :elements="element.objects"
          :index="props.index + 1"
        />
      </div>
    </template>
  </Draggable>
</template>

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
.layer-draggable {
  overflow-y: scroll;
  height: calc(100% - 100px);
}
.layer-content {
  .element-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 30px;
    padding: 5px;
    border: 1px solid $borderColor;
    border-radius: 5px;
    margin-bottom: 5px;

    .element-info {
      display: flex;
      align-items: center;
    }

    .element-handler {
      display: flex;
    }

    &:not(.group-btn):hover {
      border: 1px solid $themeColor;
    }
  }
  .layer-active {
    border: 1px solid $themeColor;
  }
}
.element-type {
  width: 58px;
  margin-left: 10px;
  font-size: 12px;
}

.element-text {
  width: 50px;
  font-size: 12px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.common-icon {
  width: 24px;
  height: 24px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: $borderRadius;

  &:not(.group-btn):hover {
    background-color: #f1f1f1;
  }
}
</style>
