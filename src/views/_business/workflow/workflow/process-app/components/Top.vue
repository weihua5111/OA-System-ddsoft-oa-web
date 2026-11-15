<script setup lang="ts">
import { computed, ref } from 'vue';
import { NDatePicker } from 'naive-ui';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { FlowableInfo, HeadSetting } from '../types';

interface Props {
  headSetting: HeadSetting[];
  formData: {
    title: string;
    content: string;
    backgroundPicture?: string;
  };
  flowInfo?: FlowableInfo;
  modelid?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelid: ''
});

const emit = defineEmits<{
  (e: 'month-change', value: string): void;
}>();

const dateTimestamp = ref<number>(Date.now());
const flowInfo = computed<FlowableInfo>(() => {
  // 优先使用父组件实时统计；缺省时回退为0，避免依赖非真实数据源造成口径偏差。
  return (
    props.flowInfo ?? {
      nowMoth: 0,
      nowMothJB: 0,
      nowMothYD: 0,
      nowMothTH: 0
    }
  );
});

const backgroundStyle = computed(() => {
  if (props.formData.backgroundPicture) {
    return `url('${props.formData.backgroundPicture}')`;
  }
  return 'linear-gradient(135deg, #3186fb 0%, #1a5fc9 100%)';
});

const disableFutureDate = (date: number) => {
  return date > Date.now();
};

const handleDateChange = (timestamp: number | null) => {
  if (!timestamp) {
    emit('month-change', '');
    return;
  }

  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  // 仅负责上抛月份，实际统计重载在父组件执行，确保 UI 交互与真实数据链路保持一致。
  emit('month-change', `${year}-${month}`);
};
</script>

<template>
  <div class="process-top" :style="{ background: backgroundStyle }">
    <div class="process-top-content">
      <div class="top-left">
        <div class="top-left-title">{{ formData.title }}</div>
        <div class="top-left-desc" v-html="sanitizeRichTextHtml(formData.content)"></div>
        <div class="top-left-btns">
          <template v-for="item in headSetting" :key="item.id">
            <div v-if="item.title" class="top-btn">
              <img v-if="item.icon" :src="item.icon" width="17" height="17" alt="" />
              <span>{{ item.title }}</span>
            </div>
          </template>
        </div>
      </div>
      <div class="top-right">
        <div class="date-picker">
          <NDatePicker
            v-model:value="dateTimestamp"
            type="month"
            :is-date-disabled="disableFutureDate"
            placeholder="选择月份"
            clearable
            @update:value="handleDateChange"
          />
        </div>
        <div class="top-right-box">
          <div class="top-right-item">
            <div class="icon-box">
              <span class="icon-mark">发</span>
            </div>
            <div class="stat-info">
              <span class="stat-num">{{ flowInfo.nowMoth }}</span>
              <span class="stat-label">本月发起(件)</span>
            </div>
          </div>
          <div class="top-right-item">
            <div class="icon-box">
              <span class="icon-mark">办</span>
            </div>
            <div class="stat-info">
              <span class="stat-num">{{ flowInfo.nowMothJB }}</span>
              <span class="stat-label">本月经办(件)</span>
            </div>
          </div>
          <div class="top-right-item">
            <div class="icon-box">
              <span class="icon-mark">阅</span>
            </div>
            <div class="stat-info">
              <span class="stat-num">{{ flowInfo.nowMothYD }}</span>
              <span class="stat-label">本月阅读(件)</span>
            </div>
          </div>
          <div class="top-right-item">
            <div class="icon-box">
              <span class="icon-mark">退</span>
            </div>
            <div class="stat-info">
              <span class="stat-num">{{ flowInfo.nowMothTH }}</span>
              <span class="stat-label">本月退回(件)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.process-top {
  height: 290px;
  background-size: cover !important;
  border-radius: 12px;
}
.process-top-content {
  width: 1400px;
  margin: 0 auto;
  display: flex;
  padding-top: 40px;
  position: relative;
}
.top-right {
  position: absolute;
  right: -40px;
}
.date-picker {
  display: flex;
  justify-content: flex-end;
  padding-right: 40px;
  padding-bottom: 10px;
  :deep(.n-input) {
    background: transparent;
    border: none;
    .n-input__input-el {
      color: #ffffff;
    }
    .n-input__placeholder {
      color: rgba(255, 255, 255, 0.7);
    }
  }
  :deep(.n-base-icon) {
    color: #ffffff;
  }
}
.top-left-title {
  font-size: 30px;
  font-weight: 500;
  text-align: left;
  color: #ffffff;
  letter-spacing: 1px;
  width: 1000px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
}
.top-left-desc {
  font-size: 18px;
  font-weight: 400;
  text-align: left;
  width: 1000px;
  color: #ffffff;
  letter-spacing: 0;
  margin-top: 28px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  :deep(p) {
    margin: 0;
  }
}
.top-left-btns {
  margin-top: 34px;
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}
.top-btn {
  min-width: 134px;
  height: 40px;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgba(218, 234, 252, 0.8);
  border-radius: 4px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  padding: 0 16px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  &:hover {
    background: rgb(var(--container-bg-color));
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }
  span {
    font-size: 14px;
    color: var(--text-1);
    line-height: 17px;
  }
}
.top-right-box {
  width: 342px;
  display: flex;
  flex-wrap: wrap;
}
.top-right-item {
  display: flex;
  margin-right: auto;
  margin-bottom: 40px;
}
.icon-box {
  width: 41px;
  height: 41px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 10px;
  margin-right: 14px;
  margin-top: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.icon-mark {
  font-size: 16px;
  font-weight: 700;
  color: #1a5fc9;
  line-height: 1;
}
.stat-info {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.stat-num {
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
}
.stat-label {
  font-size: 12px;
  font-weight: 400;
  color: #ffffff;
}
</style>
