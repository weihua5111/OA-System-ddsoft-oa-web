<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { Search } from '@element-plus/icons-vue';
import { fetchPostOptions } from '@/service/api/modules/personal-files';

const props = defineProps<{
  limit?: number;
}>();

const emit = defineEmits<{
  (e: 'confirm', position: PositionItem): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'PositionSelector' });

// ==================== Props & Emits ====================

interface PositionItem {
  label: string;
  value: string;
}

// ==================== 状态 ====================

const dialogVisible = ref(false);
const loading = ref(false);
const positionList = ref<PositionItem[]>([]);
const searchKeyword = ref('');
const selectedValue = ref<string>('');
const selectedPosition = ref<PositionItem | null>(null);

// ==================== 计算属性 ====================

const filteredList = computed(() => {
  if (!searchKeyword.value) return positionList.value;
  return positionList.value.filter(item => item.label.toLowerCase().includes(searchKeyword.value.toLowerCase()));
});

// ==================== 方法 ====================

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchPostOptions();
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      positionList.value = (res.data || []).map((item: any) => ({
        label: item.label || item.name,
        value: item.value || item.code
      }));
    }
  } catch (err) {
    console.error('加载岗位列表失败:', err);
    ElMessage.error('加载岗位列表失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  // 搜索由计算属性自动处理
}

function handleSearchClear() {
  searchKeyword.value = '';
}

function handleItemClick(item: PositionItem) {
  selectedValue.value = item.value;
  selectedPosition.value = item;
}

function handleConfirm() {
  if (!selectedPosition.value) {
    ElMessage.warning('请选择岗位');
    return;
  }
  emit('confirm', selectedPosition.value);
  handleClose();
}

function handleCancel() {
  handleClose();
  emit('cancel');
}

function handleClose() {
  dialogVisible.value = false;
  selectedValue.value = '';
  selectedPosition.value = null;
  searchKeyword.value = '';
}

// ==================== 暴露方法 ====================

function show(preSelectedPosition?: PositionItem) {
  dialogVisible.value = true;

  if (preSelectedPosition) {
    selectedValue.value = preSelectedPosition.value;
    selectedPosition.value = preSelectedPosition;
  }

  loadData();
}

defineExpose({ show });
</script>

<template>
  <ElDialog
    v-model="dialogVisible"
    title="岗位选择器"
    width="500px"
    :z-index="5000"
    :close-on-click-modal="false"
    append-to-body
    @close="handleClose"
  >
    <div class="position-selector">
      <!-- 搜索区域 -->
      <div class="search-area">
        <ElInput
          v-model="searchKeyword"
          placeholder="搜索岗位名称"
          clearable
          style="width: 100%"
          @clear="handleSearchClear"
          @keyup.enter="handleSearch"
        >
          <template #append>
            <ElButton @click="handleSearch">
              <ElIcon><Search /></ElIcon>
            </ElButton>
          </template>
        </ElInput>
      </div>

      <!-- 列表区域 -->
      <div class="list-area">
        <ElScrollbar>
          <div
            v-for="item in filteredList"
            :key="item.value"
            class="position-item"
            :class="{ active: selectedValue === item.value }"
            role="button"
            tabindex="0"
            @click="handleItemClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            >
            <ElRadio v-model="selectedValue" :value="item.value" @click.stop>
              {{ item.label }}
            </ElRadio>
          </div>
          <ElEmpty v-if="filteredList.length === 0" description="暂无数据" />
        </ElScrollbar>
      </div>
    </div>

    <template #footer>
      <ElButton @click="handleCancel">取消</ElButton>
      <ElButton type="primary" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDialog>
</template>

<style scoped lang="scss">
.position-selector {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-height: 450px;
}

.search-area {
  flex-shrink: 0;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.list-area {
  height: 350px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 8px;
  background: #fff;
}

.position-item {
  height: 44px;
  line-height: 44px;
  padding: 0 12px;
  margin-bottom: 4px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;

  &:hover {
    background-color: #f5f7fa;
  }

  &.active,
  &:has(.el-radio__input.is-checked) {
    background-color: #ecf5ff;
  }
}

:deep(.el-radio) {
  width: 100%;
  display: flex;
  align-items: center;
}

:deep(.el-radio__label) {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:deep(.el-dialog) {
  border-radius: 12px;
  overflow: hidden;
}

:deep(.el-dialog__header) {
  padding: 16px 20px;
  margin: 0;
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
}

:deep(.el-dialog__body) {
  padding: 20px;
  background: #fff;
}

:deep(.el-dialog__footer) {
  padding: 12px 20px;
  border-top: 1px solid #f0f0f0;
  background: #fafafa;
}

:deep(.el-scrollbar__bar.is-vertical) {
  width: 6px;
}

:deep(.el-scrollbar__thumb) {
  background-color: #dcdfe6;

  &:hover {
    background-color: #c0c4cc;
  }
}
</style>
