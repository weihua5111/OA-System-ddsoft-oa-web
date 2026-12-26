<script setup lang="ts">
/**
 * 标签选择器组件
 * 用于选择/管理自定义标签
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{
  /** 已选中的标签ID列表 */
  modelValue?: string[];
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
  (e: 'change', tags: TagItem[]): void;
}>();

defineOptions({ name: 'TagSelector' });

interface TagItem {
  id: string | number;
  title: string;
  color: string;
  unreadSum?: number;
  allSum?: number;
}

const loading = ref(false);
const tags = ref<TagItem[]>([]);
const selectedIds = ref<string[]>(props.modelValue || []);

// 预设颜色列表
const presetColors = [
  '#3186FB',
  '#3BCFAD',
  '#FF782B',
  '#777AFC',
  '#FCB91A',
  '#009EB9',
  '#F7618E',
  '#00A8E2',
  '#2A53A7'
];

// 标签编辑相关
const editVisible = ref(false);
const editLoading = ref(false);
const editForm = ref({
  id: '' as string | number | undefined,
  title: '',
  color: '#3186FB'
});
const isEditMode = ref(false);

// 添加标签弹窗
const addVisible = ref(false);
const addLoading = ref(false);
const addForm = ref({
  title: '',
  color: '#3186FB'
});

const selectedTags = computed(() => {
  return tags.value.filter(t => selectedIds.value.includes(String(t.id)));
});

async function loadTags() {
  loading.value = true;
  try {
    // TODO: 替换为实际API
    // const res = await fetchWeiboTags();
    // tags.value = res;
    // 模拟数据
    tags.value = [
      { id: '1', title: '工作', color: '#3186FB', unreadSum: 5, allSum: 20 },
      { id: '2', title: '生活', color: '#3BCFAD', unreadSum: 3, allSum: 15 },
      { id: '3', title: '学习', color: '#FF782B', unreadSum: 2, allSum: 10 },
      { id: '4', title: '分享', color: '#777AFC', unreadSum: 1, allSum: 8 }
    ];
  } catch {
    window.$message.error('获取标签失败');
  } finally {
    loading.value = false;
  }
}

function toggleTag(tagId: string) {
  const index = selectedIds.value.indexOf(tagId);
  if (index > -1) {
    selectedIds.value.splice(index, 1);
  } else {
    selectedIds.value.push(tagId);
  }
  emit('update:modelValue', [...selectedIds.value]);
  emit('change', selectedTags.value);
}

function handleTagClick(tag: TagItem) {
  toggleTag(String(tag.id));
}

function handleTagRemove(tagId: string) {
  toggleTag(tagId);
}

function openAddDialog() {
  addForm.value = { title: '', color: '#3186FB' };
  addVisible.value = true;
}

function openEditDialog(tag: TagItem) {
  editForm.value = {
    id: tag.id,
    title: tag.title,
    color: tag.color
  };
  isEditMode.value = true;
  editVisible.value = true;
}

function selectColor(color: string, form: 'add' | 'edit') {
  if (form === 'add') {
    addForm.value.color = color;
  } else {
    editForm.value.color = color;
  }
}

async function handleAddTag() {
  if (!addForm.value.title.trim()) {
    window.$message.warning('请输入标签名称');
    return;
  }
  addLoading.value = true;
  try {
    // TODO: 替换为实际API
    // await saveTag({ matter: addForm.value.title, data: addForm.value.color, type: 1 });
    const newTag: TagItem = {
      id: Date.now(),
      title: addForm.value.title,
      color: addForm.value.color
    };
    tags.value.push(newTag);
    window.$message.success('添加成功');
    addVisible.value = false;
  } catch {
    window.$message.error('添加失败');
  } finally {
    addLoading.value = false;
  }
}

async function handleEditTag() {
  if (!editForm.value.title.trim()) {
    window.$message.warning('请输入标签名称');
    return;
  }
  editLoading.value = true;
  try {
    // TODO: 替换为实际API
    // await saveTag({ id: editForm.value.id, matter: editForm.value.title, data: editForm.value.color, type: 1 });
    const index = tags.value.findIndex(t => String(t.id) === String(editForm.value.id));
    if (index > -1) {
      tags.value[index] = {
        ...tags.value[index],
        title: editForm.value.title,
        color: editForm.value.color
      };
    }
    window.$message.success('保存成功');
    editVisible.value = false;
  } catch {
    window.$message.error('保存失败');
  } finally {
    editLoading.value = false;
  }
}

async function handleDeleteTag(tagId: string) {
  window.$dialog?.warning({
    title: '确认删除',
    content: '确定要删除这个标签吗？',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // TODO: 替换为实际API
        // await deleteTag({ id: tagId, type: 1 });
        tags.value = tags.value.filter(t => String(t.id) !== tagId);
        selectedIds.value = selectedIds.value.filter(id => id !== tagId);
        window.$message.success('删除成功');
      } catch {
        window.$message.error('删除失败');
      }
    }
  });
}

function getTagStyle(tag: TagItem) {
  return {
    backgroundColor: `${tag.color}20`,
    color: tag.color,
    borderColor: tag.color
  };
}

function isSelected(tagId: string | number) {
  return selectedIds.value.includes(String(tagId));
}

onMounted(() => {
  loadTags();
});

defineExpose({ loadTags, getSelectedTags: () => selectedTags.value });
</script>

<template>
  <div class="tag-selector">
    <div class="tag-header">
      <span class="title">自定义标签</span>
      <NButton text size="small" @click="openAddDialog">
        <icon-park-outline-plus />
        添加
      </NButton>
    </div>

    <NSpin :show="loading">
      <div v-if="tags.length === 0" class="empty-tags">
        <p>暂无标签</p>
      </div>

      <div v-else class="tag-list">
        <div
          v-for="tag in tags"
          :key="tag.id"
          class="tag-item"
          :class="{ selected: isSelected(tag.id) }"
          role="button"
          tabindex="0"
          @click="handleTagClick(tag)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="tag-color" :style="{ backgroundColor: tag.color }"></div>
          <div class="tag-content">
            <span class="tag-title">{{ tag.title }}</span>
            <span v-if="tag.unreadSum !== undefined" class="tag-count">({{ tag.unreadSum }}/{{ tag.allSum }})</span>
          </div>
          <div v-if="isSelected(tag.id)" class="tag-check">
            <icon-park-outline-check />
          </div>
        </div>
      </div>
    </NSpin>

    <!-- 已选标签展示 -->
    <div v-if="selectedTags.length > 0" class="selected-tags">
      <NDivider />
      <div class="selected-title">已选标签</div>
      <NSpace>
        <NTag
          v-for="tag in selectedTags"
          :key="tag.id"
          closable
          :style="getTagStyle(tag)"
          @close="handleTagRemove(String(tag.id))"
        >
          #{{ tag.title }}#
        </NTag>
      </NSpace>
    </div>

    <!-- 添加标签弹窗 -->
    <NModal v-model:show="addVisible" preset="card" title="添加标签" style="width: 400px">
      <NForm>
        <NFormItem label="标签名称">
          <NInput v-model:value="addForm.title" placeholder="请输入标签名称" />
        </NFormItem>
        <NFormItem label="选择颜色">
          <NSpace>
            <div
              v-for="color in presetColors"
              :key="color"
              class="color-pick"
              :class="{ active: addForm.color === color }"
              :style="{ backgroundColor: color }"
              role="button"
              tabindex="0"
              @click="selectColor(color, 'add')"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            ></div>
          </NSpace>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addVisible = false">取消</NButton>
          <NButton type="primary" :loading="addLoading" @click="handleAddTag">添加</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 编辑标签弹窗 -->
    <NModal v-model:show="editVisible" preset="card" title="编辑标签" style="width: 400px">
      <NForm>
        <NFormItem label="标签名称">
          <NInput v-model:value="editForm.title" placeholder="请输入标签名称" />
        </NFormItem>
        <NFormItem label="选择颜色">
          <NSpace>
            <div
              v-for="color in presetColors"
              :key="color"
              class="color-pick"
              :class="{ active: editForm.color === color }"
              :style="{ backgroundColor: color }"
              role="button"
              tabindex="0"
              @click="selectColor(color, 'edit')"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            ></div>
          </NSpace>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="space-between">
          <NButton type="error" ghost @click="handleDeleteTag(String(editForm.id))">删除</NButton>
          <NSpace>
            <NButton @click="editVisible = false">取消</NButton>
            <NButton type="primary" :loading="editLoading" @click="handleEditTag">保存</NButton>
          </NSpace>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.tag-selector {
  padding: 12px;
}

.tag-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.title {
  font-size: 14px;
  font-weight: 600;
  color: var(--n-text-color);
}

.empty-tags {
  text-align: center;
  padding: 20px;
  color: var(--n-text-color-3);
}

.tag-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tag-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.tag-item:hover {
  background: var(--n-color-hover);
}

.tag-item.selected {
  background: var(--n-color-hover);
}

.tag-color {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  flex-shrink: 0;
}

.tag-content {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.tag-title {
  font-size: 14px;
  color: var(--n-text-color);
}

.tag-count {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.tag-check {
  color: var(--n-primary-color);
  flex-shrink: 0;
}

.selected-tags {
  margin-top: 12px;
}

.selected-title {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 8px;
}

.color-pick {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
  transition: transform 0.2s;
  border: 2px solid transparent;
}

.color-pick:hover {
  transform: scale(1.1);
}

.color-pick.active {
  border-color: var(--n-text-color);
  transform: scale(1.1);
}
</style>
