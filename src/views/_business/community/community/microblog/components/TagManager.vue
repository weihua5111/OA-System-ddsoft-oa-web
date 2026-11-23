<script setup lang="ts">
/**
 * 标签管理组件
 * @author chenweihua
 */
import { onMounted, ref } from 'vue';
import { NButton, NColorPicker, NEmpty, NInput, NModal, NSpin } from 'naive-ui';
import type { Color } from 'naive-ui';

const emit = defineEmits<{
  (e: 'change', selectedTags: TagItem[]): void;
  (e: 'tag-click', tag: TagItem): void;
}>();

defineOptions({ name: 'TagManager' });

interface TagItem {
  id: string | number;
  title: string;
  color: string;
  unreadSum: number;
  allSum: number;
  check?: boolean;
  updateState?: boolean;
}

const loading = ref(false);
const visible = ref(false);
const tagList = ref<TagItem[]>([]);
const selectedTags = ref<TagItem[]>([]);

// 编辑相关
const editVisible = ref(false);
const editingTag = ref<TagItem | null>(null);
const editForm = ref({
  title: '',
  color: '#3186FB'
});

// 预设颜色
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

// 打开标签管理
function open() {
  visible.value = true;
  loadTags();
}

// 关闭
function close() {
  visible.value = false;
}

// 加载标签列表
async function loadTags() {
  loading.value = true;
  try {
    // 模拟数据
    tagList.value = [
      { id: 1, title: '工作', color: '#3186FB', unreadSum: 5, allSum: 20, updateState: true },
      { id: 2, title: '生活', color: '#3BCFAD', unreadSum: 3, allSum: 15, updateState: true },
      { id: 3, title: '学习', color: '#FF782B', unreadSum: 8, allSum: 30, updateState: true },
      { id: 4, title: '分享', color: '#777AFC', unreadSum: 2, allSum: 10, updateState: true }
    ];
  } finally {
    loading.value = false;
  }
}

// 选择颜色
function selectColor(color: string) {
  editForm.value.color = color;
}

// 打开新建
function openCreate() {
  editingTag.value = null;
  editForm.value = { title: '', color: '#3186FB' };
  editVisible.value = true;
}

// 打开编辑
function openEdit(tag: TagItem) {
  editingTag.value = tag;
  editForm.value = { title: tag.title, color: tag.color };
  editVisible.value = true;
}

// 保存标签
async function saveTag() {
  if (!editForm.value.title.trim()) {
    window.$message.warning('请输入标签名称');
    return;
  }

  try {
    // 实际调用API保存
    // await saveTagApi({ ...editForm.value, id: editingTag.value?.id });

    if (editingTag.value) {
      // 更新
      const index = tagList.value.findIndex(t => t.id === editingTag.value?.id);
      if (index > -1) {
        tagList.value[index] = {
          ...tagList.value[index],
          ...editForm.value
        };
      }
      window.$message.success('修改成功');
    } else {
      // 新建
      tagList.value.push({
        id: Date.now(),
        ...editForm.value,
        unreadSum: 0,
        allSum: 0,
        updateState: true
      });
      window.$message.success('创建成功');
    }

    editVisible.value = false;
  } catch {
    window.$message.error('保存失败');
  }
}

// 删除标签
async function deleteTag(tag: TagItem) {
  try {
    // await deleteTagApi({ id: tag.id });
    tagList.value = tagList.value.filter(t => t.id !== tag.id);
    selectedTags.value = selectedTags.value.filter(t => t.id !== tag.id);
    window.$message.success('删除成功');
  } catch {
    window.$message.error('删除失败');
  }
}

// 切换选中
function toggleTag(tag: TagItem) {
  tag.check = !tag.check;
  if (tag.check) {
    if (!selectedTags.value.find(t => t.id === tag.id)) {
      selectedTags.value.push(tag);
    }
  } else {
    selectedTags.value = selectedTags.value.filter(t => t.id !== tag.id);
  }
  emit('change', selectedTags.value);
}

// 点击标签
function handleTagClick(tag: TagItem) {
  emit('tag-click', tag);
}

// 确认选择
function confirm() {
  emit('change', selectedTags.value);
  close();
}

// 重置选择
function reset() {
  tagList.value.forEach(tag => {
    tag.check = false;
  });
  selectedTags.value = [];
  emit('change', []);
}

onMounted(() => {
  loadTags();
});

defineExpose({ open, close });
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="标签管理" style="width: 500px" :mask-closable="false">
    <template #header-extra>
      <NButton text type="primary" @click="openCreate">
        <template #icon>
          <icon-park-outline-plus />
        </template>
        新建标签
      </NButton>
    </template>

    <NSpin :show="loading">
      <div class="tag-manager">
        <!-- 已选标签 -->
        <div v-if="selectedTags.length > 0" class="selected-section">
          <div class="section-title">已选标签 ({{ selectedTags.length }})</div>
          <div class="selected-tags">
            <NTag
              v-for="tag in selectedTags"
              :key="tag.id"
              closable
              :color="{ color: tag.color + '20', textColor: tag.color, borderColor: tag.color }"
              @close="toggleTag(tag)"
            >
              {{ tag.title }}
            </NTag>
          </div>
        </div>

        <!-- 标签列表 -->
        <div class="tag-list">
          <div
            v-for="tag in tagList"
            :key="tag.id"
            class="tag-item"
            :class="{ 'is-selected': tag.check }"
            role="button"
            tabindex="0"
            @click="toggleTag(tag)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="tag-info">
              <div class="tag-color" :style="{ backgroundColor: tag.color }"></div>
              <div class="tag-content">
                <span class="tag-title">{{ tag.title }}</span>
                <span class="tag-count">({{ tag.unreadSum }}/{{ tag.allSum }})</span>
              </div>
            </div>
            <div v-if="tag.updateState" class="tag-actions" @click.stop>
              <NButton text size="small" type="primary" @click="openEdit(tag)">
                <icon-park-outline-edit />
              </NButton>
              <NButton text size="small" type="error" @click="deleteTag(tag)">
                <icon-park-outline-delete />
              </NButton>
            </div>
            <div v-if="tag.check" class="check-icon">
              <icon-park-outline-check />
            </div>
          </div>

          <NEmpty v-if="tagList.length === 0 && !loading" description="暂无标签" />
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="reset">重置</NButton>
        <NButton @click="close">取消</NButton>
        <NButton type="primary" @click="confirm">确定</NButton>
      </NSpace>
    </template>

    <!-- 编辑弹窗 -->
    <NModal v-model:show="editVisible" preset="card" :title="editingTag ? '编辑标签' : '新建标签'" style="width: 400px">
      <NForm label-placement="left" label-width="60">
        <NFormItem label="标签名称">
          <NInput v-model:value="editForm.title" placeholder="请输入标签名称" />
        </NFormItem>
        <NFormItem label="颜色">
          <div class="color-picker">
            <div
              v-for="color in presetColors"
              :key="color"
              class="color-item"
              :class="{ active: editForm.color === color }"
              :style="{ backgroundColor: color }"
              role="button"
              tabindex="0"
              @click="selectColor(color)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            ></div>
          </div>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="editVisible = false">取消</NButton>
          <NButton type="primary" @click="saveTag">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </NModal>
</template>

<style scoped>
.tag-manager {
  max-height: 400px;
  overflow-y: auto;
}

.selected-section {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
}

.section-title {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 8px;
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tag-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
}

.tag-item:hover {
  background: var(--n-color-hover);
}

.tag-item.is-selected {
  background: var(--n-primary-color-hover);
}

.tag-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tag-color {
  width: 24px;
  height: 24px;
  border-radius: 4px;
}

.tag-content {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tag-title {
  font-size: 14px;
  color: var(--n-text-color);
}

.tag-count {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.tag-actions {
  display: flex;
  gap: 4px;
}

.check-icon {
  position: absolute;
  right: 12px;
  color: var(--n-primary-color);
}

.color-picker {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.color-item {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  cursor: pointer;
  transition: transform 0.2s;
}

.color-item:hover {
  transform: scale(1.1);
}

.color-item.active {
  box-shadow: 0 0 0 2px var(--n-primary-color);
}
</style>
