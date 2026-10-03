<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { Link } from '@element-plus/icons-vue';
import { useMainStore } from '@/views/design/store';
import type { BusinessContainer } from '@/views/design/extension/object/BusinessContainer';
import type { BorderRadiusConfig } from '@/views/design/types/businessContainer';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementOpacity from '../Components/ElementOpacity.vue';
import ElementStroke from '../Components/ElementStroke.vue';
import ElementShadow from '../Components/ElementShadow.vue';
import ElementFlip from '../Components/ElementFlip.vue';

const mainStore = useMainStore();
const { canvasObject } = storeToRefs(mainStore);

// 当前业务容器
const container = computed(() => {
  if (canvasObject.value && canvasObject.value.type?.toLowerCase() === 'businesscontainer') {
    return canvasObject.value as unknown as BusinessContainer;
  }
  return null;
});

const hasShadow = computed(() => Boolean(canvasObject.value?.shadow));
const hasStroke = computed(() => Boolean(canvasObject.value?.stroke));

// 是否启用圆角
const enableRadius = ref(false);

// 圆角配置
const borderRadius = reactive<BorderRadiusConfig>({
  topLeft: 0,
  topRight: 0,
  bottomLeft: 0,
  bottomRight: 0,
  linked: true
});

// 记录上一次的值，用于检测哪个值被修改
const lastRadius = reactive({
  topLeft: 0,
  topRight: 0,
  bottomLeft: 0,
  bottomRight: 0
});

// 从容器加载配置
const loadFromContainer = () => {
  if (!container.value) return;
  const data = container.value.businessContainerData;
  const radius = data.borderRadius;

  enableRadius.value = radius.topLeft > 0 || radius.topRight > 0 || radius.bottomLeft > 0 || radius.bottomRight > 0;

  borderRadius.topLeft = radius.topLeft;
  borderRadius.topRight = radius.topRight;
  borderRadius.bottomLeft = radius.bottomLeft;
  borderRadius.bottomRight = radius.bottomRight;
  borderRadius.linked = radius.linked;

  // 同步lastRadius
  lastRadius.topLeft = radius.topLeft;
  lastRadius.topRight = radius.topRight;
  lastRadius.bottomLeft = radius.bottomLeft;
  lastRadius.bottomRight = radius.bottomRight;
};

// 更新圆角
const updateRadius = () => {
  if (!container.value) return;

  if (borderRadius.linked) {
    // 统一圆角时，找出被修改的值
    let changedValue = borderRadius.topLeft;

    if (borderRadius.topLeft !== lastRadius.topLeft) {
      changedValue = borderRadius.topLeft;
    } else if (borderRadius.topRight !== lastRadius.topRight) {
      changedValue = borderRadius.topRight;
    } else if (borderRadius.bottomLeft !== lastRadius.bottomLeft) {
      changedValue = borderRadius.bottomLeft;
    } else if (borderRadius.bottomRight !== lastRadius.bottomRight) {
      changedValue = borderRadius.bottomRight;
    }

    borderRadius.topLeft = changedValue;
    borderRadius.topRight = changedValue;
    borderRadius.bottomLeft = changedValue;
    borderRadius.bottomRight = changedValue;
  }

  // 更新lastRadius
  lastRadius.topLeft = borderRadius.topLeft;
  lastRadius.topRight = borderRadius.topRight;
  lastRadius.bottomLeft = borderRadius.bottomLeft;
  lastRadius.bottomRight = borderRadius.bottomRight;

  container.value.updateBorderRadius({
    topLeft: borderRadius.topLeft,
    topRight: borderRadius.topRight,
    bottomLeft: borderRadius.bottomLeft,
    bottomRight: borderRadius.bottomRight,
    linked: borderRadius.linked
  });
};

// 切换统一圆角
const toggleLinked = () => {
  borderRadius.linked = !borderRadius.linked;
  if (borderRadius.linked) {
    // 统一为最大值
    const maxVal = Math.max(
      borderRadius.topLeft,
      borderRadius.topRight,
      borderRadius.bottomLeft,
      borderRadius.bottomRight
    );
    borderRadius.topLeft = maxVal;
    borderRadius.topRight = maxVal;
    borderRadius.bottomLeft = maxVal;
    borderRadius.bottomRight = maxVal;
    updateRadius();
  }
};

// 监听容器变化
watch(container, loadFromContainer, { immediate: true });

// 监听启用圆角变化
watch(enableRadius, enabled => {
  if (!enabled && container.value) {
    borderRadius.topLeft = 0;
    borderRadius.topRight = 0;
    borderRadius.bottomLeft = 0;
    borderRadius.bottomRight = 0;
    updateRadius();
  }
});

onMounted(loadFromContainer);
</script>

<template>
  <div class="shape-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />
    <!-- 2026-09-14 chenweihua：业务容器内容走 HTML Overlay，下画布不填色；去掉 ElementFill，避免「纯色填充」写成蓝底再拖出三角 -->
    <div class="bc-fill-tip">填充由「设置」内业务内容决定，画布层不着色</div>
    <ElDivider style="margin: 12px 0" />
    <ElementFlip />
    <ElDivider style="margin: 12px 0" />

    <!-- 圆角设置 -->
    <div class="row">
      <ElCheckbox v-model="enableRadius">圆角</ElCheckbox>
    </div>
    <div v-if="enableRadius" class="radius-section">
      <div class="radius-inputs">
        <div class="radius-row">
          <div class="radius-input-item">
            <span class="corner-icon tl">⬋</span>
            <ElInputNumber
              v-model="borderRadius.topLeft"
              :min="0"
              :max="999"
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
          <div class="radius-input-item">
            <span class="corner-icon tr">⬊</span>
            <ElInputNumber
              v-model="borderRadius.topRight"
              :min="0"
              :max="999"
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
        </div>
        <div class="radius-row">
          <div class="radius-input-item">
            <span class="corner-icon bl">⬍</span>
            <ElInputNumber
              v-model="borderRadius.bottomLeft"
              :min="0"
              :max="999"
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
          <div class="radius-input-item">
            <span class="corner-icon br">⬉</span>
            <ElInputNumber
              v-model="borderRadius.bottomRight"
              :min="0"
              :max="999"
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
        </div>
      </div>
      <ElButton :type="borderRadius.linked ? 'primary' : 'default'" size="small" class="link-btn" @click="toggleLinked">
        <ElIcon><Link /></ElIcon>
      </ElButton>
    </div>

    <ElDivider style="margin: 12px 0" />
    <ElementStroke :has-stroke="hasStroke" />
    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="hasShadow" />
    <ElDivider style="margin: 12px 0" />
    <ElementOpacity />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 业务容器面板统一紧凑布局与圆角控件
.shape-style-panel {
  user-select: none;
}

.bc-fill-tip {
  font-size: 12px;
  color: $textMuted;

  line-height: 1.5;
  padding: 0 2px;
}

.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.radius-section {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

:deep(.el-checkbox) {
  margin-right: 0;
}

// 圆角输入框与 checkbox、按钮统一精致圆角
:deep(.el-input-number) {
  border-radius: 6px;
}

.radius-inputs {
  flex: 1;
  min-width: 0;
}

.radius-row {
  display: flex;
  gap: 4px;
  margin-bottom: 6px;

  &:last-child {
    margin-bottom: 0;
  }
}

.radius-input-item {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  min-width: 0;

  .corner-icon {
    font-size: 12px;
    color: $textMuted;

    width: 14px;
    flex-shrink: 0;
    text-align: center;
  }

  :deep(.el-input-number) {
    width: 70px !important;
    flex-shrink: 0;

    .el-input__inner {
      padding: 0 4px;
    }
  }
}

.link-btn {
  height: 60px;
  width: 28px;
  padding: 0;
  flex-shrink: 0;
}
</style>
