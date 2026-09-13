<script lang="ts" setup>
import type { PropType } from 'vue';
import type { SerializedObjectProps } from 'fabric';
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
.layer-draggable {
  overflow-y: scroll;
  overflow-x: hidden;
  height: calc(100% - 100px);
  width: 102%;
}
</style>
