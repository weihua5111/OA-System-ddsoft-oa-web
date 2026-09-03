<script setup lang="ts">
/**
 * TaskMini 新建/编辑分类弹窗
 * 对应j前端 taskMini/addMatter.vue
 */
import { defineOptions } from 'vue';
import { ref } from 'vue';
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NColorPicker,
  useMessage
} from 'naive-ui';
import { fetchTaskMiniCategorySave } from '@/service/api/oa';

defineOptions({ name: 'TaskMiniAddMatter' });

const message = useMessage();

// ==================== 状态 ====================

/** 弹窗可见性 */
const visible = ref(false);

/** 提交加载状态 */
const submitLoading = ref(false);

/** 编辑的分类ID */
const editId = ref('');

/** 分类名称 */
const formData = ref({
  matter: '',
  color: '#3186FB'
});

/** 预设颜色列表 */
const colorList = [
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

// ==================== 方法 ====================

/** 显示弹窗 */
function show(data?: any) {
  if (data) {
    editId.value = data.id;
    formData.value = {
      matter: data.title,
      color: data.color
    };
  } else {
    editId.value = '';
    formData.value = {
      matter: '',
      color: '#3186FB'
    };
  }
  visible.value = true;
}

/** 选择颜色 */
function selectColor(color: string) {
  formData.value.color = color;
}

/** 提交 */
async function handleSubmit() {
  const matter = formData.value.matter.trim();
  if (!matter) {
    message.error('分类名称不能为空');
    return;
  }

  if (matter.length > 14) {
    message.error('分类名称最多14个字符');
    return;
  }

  submitLoading.value = true;
  try {
    await fetchTaskMiniCategorySave({
      id: editId.value || undefined,
      matter: formData.value.matter,
      data: formData.value.color
    });

    message.success('保存成功');
    visible.value = false;
    emit('saved');
  } catch (error: any) {
    message.error(error.message || '保存失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 取消 */
function handleCancel() {
  visible.value = false;
}

// ==================== 事件 ====================

const emit = defineEmits<{
  (e: 'saved'): void;
}>();
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="editId ? '编辑分类' : '新建分类'"
    style="width: 400px"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="80">
      <NFormItem label="分类名称">
        <NInput
          v-model:value="formData.matter"
          placeholder="请输入分类名称"
          :maxlength="14"
          show-count
        />
      </NFormItem>

      <NFormItem label="颜色">
        <NSpace>
          <div
            v-for="color in colorList"
            :key="color"
            class="color-item"
            :class="{ active: formData.color === color }"
            :style="{ background: color }"
            @click="selectColor(color)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()"
          />
          <NColorPicker
            v-model:pure-color="formData.color"
            :swatches="[]"
            :show-alpha="true"
            size="small"
          />
        </NSpace>
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="submitLoading" @click="handleSubmit">
          确定
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.color-item {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
  border: 2px solid transparent;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.color-item:hover {
  transform: scale(1.1);
}

.color-item.active {
  border-color: #fff;
  box-shadow: 0 0 0 2px currentColor;
}
</style>
