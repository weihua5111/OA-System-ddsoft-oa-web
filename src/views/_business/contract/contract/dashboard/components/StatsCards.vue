<script setup lang="ts">
/**
 * 合同统计卡片组件
 *
 * 显示合同相关统计数据
 */
import { computed } from 'vue';
import { NCard, NGi, NGrid, NIcon, NProgress, useMessage } from 'naive-ui';
// 20261105-chenweihua 下方卡片的 icon: DocumentTextOutline 写在 <script setup> 里（不是模板），
// 未导入就是真 ReferenceError 而非「图标不显示」，computed 一求值整个统计卡组件直接崩掉。
import {
  AlertCircleOutline,
  ArchiveOutline,
  CopyOutline,
  DocumentTextOutline,
  PeopleOutline,
  TimeOutline
} from '@vicons/ionicons5';

interface Props {
  /** 我新建的合同数 */
  myCreate?: number;
  /** 抄送我的合同数 */
  caosong?: number;
  /** 我参与的合同数 */
  canyu?: number;
  /** 即将到期的合同数 */
  expiringSoon?: number;
  /** 风险合同数 */
  atRisk?: number;
  /** 归档合同数 */
  archived?: number;
}

const props = withDefaults(defineProps<Props>(), {
  myCreate: 0,
  caosong: 0,
  canyu: 0,
  expiringSoon: 0,
  atRisk: 0,
  archived: 0
});

const emit = defineEmits<{
  (e: 'card-click', type: string): void;
}>();

const statsData = computed(() => [
  {
    id: 'myCreate',
    name: '我新建的合同',
    total: props.myCreate,
    icon: DocumentTextOutline,
    color: '#0088fe',
    bgColor: '#e6f7ff'
  },
  {
    id: 'caosong',
    name: '抄送我的合同',
    total: props.caosong,
    icon: CopyOutline,
    color: '#722ed1',
    bgColor: '#f9f0ff'
  },
  {
    id: 'canyu',
    name: '我参与的合同',
    total: props.canyu,
    icon: PeopleOutline,
    color: '#13c2c2',
    bgColor: '#e6fffb'
  },
  {
    id: 'expiringSoon',
    name: '即将到期的合同',
    total: props.expiringSoon,
    icon: TimeOutline,
    color: '#fa8c16',
    bgColor: '#fff7e6'
  },
  {
    id: 'atRisk',
    name: '风险合同',
    total: props.atRisk,
    icon: AlertCircleOutline,
    color: '#f5222d',
    bgColor: '#fff1f0'
  },
  {
    id: 'archived',
    name: '归档合同',
    total: props.archived,
    icon: ArchiveOutline,
    color: '#8e8e93',
    bgColor: '#f5f5f5'
  }
]);

function handleCardClick(type: string) {
  emit('card-click', type);
}
</script>

<template>
  <div class="stats-cards">
    <NGrid :cols="6" :x-gap="12" :y-gap="12">
      <NGi v-for="item in statsData" :key="item.id">
        <NCard :bordered="false" hoverable class="stat-card" @click="handleCardClick(item.id)">
          <div class="stat-content">
            <div class="stat-icon" :style="{ background: item.bgColor }">
              <NIcon :component="item.icon" :size="24" :color="item.color" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value" :style="{ color: item.color }">
                {{ item.total }}
              </div>
              <div class="stat-label">{{ item.name }}</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.stats-cards {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
