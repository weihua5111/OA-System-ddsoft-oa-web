<script setup lang="ts">
/**
 * 会议室详情组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 显示会议室基本信息（归属公司、名称、地点、类型、容量、设备、开放日、可用时间段、说明）
 * 2. 轮播图展示会议室图片
 * 
 * @author chenweihua (对齐j前端 meetingRoomInfo.vue)
 */
import { ref, reactive, computed } from 'vue';
import {
  NModal, NGrid, NGi, NImage, NImageGroup, NCarousel,
  useMessage
} from 'naive-ui';
import type { MeetingRoom } from '@/service/api/oa';

// 消息实例
const message = useMessage();

// ==================== Props & Emits ====================

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 会议室数据 */
  room?: MeetingRoom | null;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  room: null
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

// ==================== 状态定义 ====================

/** 弹窗显示状态（内部） */
const visible = ref(false);

/** 自定义数据列表 */
const customData = ref([
  { key: 'company', label: '归属公司', value: '' },
  { key: 'name', label: '会议室名称', value: '' },
  { key: 'address', label: '会议室地点', value: '' },
  { key: 'typeVal', label: '会议室类型', value: '' },
  { key: 'capacity', label: '会议室容量', value: '' },
  { key: 'device', label: '会议室设备', value: '' },
  { key: 'openDays', label: '开放日', value: '' },
  { key: 'times', label: '可用时间段', value: '' },
  { key: 'memo', label: '会议室说明', value: '' }
]);

/** 图片列表 */
const picList = ref<any[]>([]);

// ==================== 监听器 ====================

/**
 * 监听 show 属性变化
 */
const show = computed({
  get: () => props.show,
  set: (val) => emit('update:show', val)
});

/**
 * 监听 room 数据变化
 */
import { watch } from 'vue';
watch(() => props.room, (room) => {
  if (room) {
    updateCustomData(room);
  }
}, { immediate: true });

/**
 * 更新自定义数据
 */
function updateCustomData(room: MeetingRoom) {
  // 重置数据
  customData.value.forEach(d => {
    const key = d.key;
    switch (key) {
      case 'company':
        d.value = room.company?.name || room.company || '';
        break;
      case 'name':
        d.value = room.name || '';
        break;
      case 'address':
        d.value = room.address || '';
        break;
      case 'typeVal':
        d.value = room.typeVal || room.type || '';
        break;
      case 'capacity':
        d.value = room.capacity ? `${room.capacity} 人` : '';
        break;
      case 'device':
        d.value = room.device || '';
        break;
      case 'openDays':
        const days = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
        if (room.openDays) {
          const arr = room.openDays.split(',');
          d.value = arr
            .map((a: string) => days[parseInt(a) - 1])
            .filter(Boolean)
            .join('、');
        } else {
          d.value = '';
        }
        break;
      case 'times':
        d.value = room.beginOpenTime && room.endOpenTime
          ? `${room.beginOpenTime} - ${room.endOpenTime}`
          : '';
        break;
      case 'memo':
        d.value = room.memo || '';
        break;
      default:
        d.value = (room as any)[key] || '';
    }
  });

  // 处理图片
  picList.value = (room.picList || []).map((pic: any) => ({
    id: pic.id,
    filePath: pic.filePath || pic.url,
    fileName: pic.fileName || pic.name
  }));
}

/**
 * 获取图片URL
 */
function getImageUrl(filePath: string): string {
  if (!filePath) return '';
  if (filePath.startsWith('http')) return filePath;
  return '/api' + filePath;
}

/**
 * 关闭弹窗
 */
function handleClose() {
  show.value = false;
}
</script>

<template>
  <n-modal
    v-model:show="show"
    preset="card"
    title="会议室详情"
    :style="{ width: '900px' }"
    :bordered="false"
    :mask-closable="false"
    @update:show="(val) => emit('update:show', val)"
  >
    <n-grid :cols="2" :x-gap="24">
      <!-- 左侧：会议室信息 -->
      <n-gi>
        <div v-for="d in customData" :key="d.key" class="custom-data">
          <div class="custom-data-label">{{ d.label }}：</div>
          <div class="custom-data-value">{{ d.value }}</div>
        </div>
      </n-gi>

      <!-- 右侧：会议室图片 -->
      <n-gi>
        <n-carousel :autoplay="true" :dots="false" show-arrow>
          <template v-for="pic in picList" :key="pic.id">
            <div class="carousel-item">
              <n-image
                :src="getImageUrl(pic.filePath)"
                object-fit="cover"
                style="width: 100%; height: 300px;"
                :preview-src-list="picList.map(p => getImageUrl(p.filePath))"
              />
            </div>
          </template>
          <template #arrow>
            <div class="carousel-arrow left-arrow">
              <span>‹</span>
            </div>
            <div class="carousel-arrow right-arrow">
              <span>›</span>
            </div>
          </template>
        </n-carousel>
      </n-gi>
    </n-grid>

    <template #footer>
      <div style="text-align: right;">
        <n-button @click="handleClose">关闭</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.custom-data {
  display: flex;
  margin-bottom: 12px;
}

.custom-data-label {
  min-width: 100px;
  color: #666;
  font-weight: 500;
}

.custom-data-value {
  flex: 1;
  color: #333;
}

.carousel-item {
  display: flex;
  justify-content: center;
  align-items: center;
}

.carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 32px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  color: #fff;
  font-size: 20px;
  z-index: 10;
}

.carousel-arrow:hover {
  background: rgba(0, 0, 0, 0.7);
}

.left-arrow {
  left: 10px;
}

.right-arrow {
  right: 10px;
}
</style>
