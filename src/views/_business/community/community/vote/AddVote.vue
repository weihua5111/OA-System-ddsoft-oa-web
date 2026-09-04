<template>
  <div class="add-vote-container">
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="top"
      require-mark-placement="right-hanging"
    >
      <!-- 投票基本信息 -->
      <n-card title="投票设置" size="small" class="mb-16">
        <n-form-item label="投票标题" path="title">
          <n-input
            v-model:value="formData.title"
            placeholder="请输入投票标题"
            maxlength="100"
            show-count
          />
        </n-form-item>

        <n-form-item label="投票说明" path="explainText">
          <n-input
            v-model:value="formData.explainText"
            type="textarea"
            placeholder="请输入投票说明"
            :rows="3"
            maxlength="500"
            show-count
          />
        </n-form-item>

        <n-grid :cols="2" :x-gap="16">
          <n-gi>
            <n-form-item label="开始时间" path="startTime">
              <n-date-picker
                v-model:value="formData.startTime"
                type="datetime"
                placeholder="请选择开始时间"
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="结束时间" path="endTime">
              <n-date-picker
                v-model:value="formData.endTime"
                type="datetime"
                placeholder="请选择结束时间"
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-grid :cols="2" :x-gap="16">
          <n-gi>
            <n-form-item label="是否所有人可投票" path="authAllUser">
              <n-switch v-model:value="formData.authAllUser" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="每日最大投票数" path="everydayMaxNum">
              <n-input-number
                v-model:value="formData.everydayMaxNum"
                :min="0"
                :max="100"
                placeholder="0为不限制"
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-form-item label="背景图片" path="backgroundPhoto">
          <n-upload
            :action="uploadUrl"
            :headers="uploadHeaders"
            :data="{ type: 'vote_bg' }"
            :on-success="handleUploadSuccess"
            :on-error="handleUploadError"
            :max="1"
            accept="image/*"
            list-type="image-card"
          >
            <n-button size="small">
              <template #icon>
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CloudUploadOutline /></NIcon></n-icon>
              </template>
              上传背景图
            </n-button>
          </n-upload>
          <div class="upload-tip">推荐尺寸1200x220，JPG/GIF/PNG，3M以内</div>
        </n-form-item>
      </n-card>

      <!-- 投票选项 -->
      <n-card title="投票选项" size="small" class="mb-16">
        <template #header-extra>
          <n-space>
            <n-button size="small" @click="handleAddQuestion(1)">添加单选题</n-button>
            <n-button size="small" @click="handleAddQuestion(2)">添加多选题</n-button>
          </n-space>
        </template>

        <div v-if="formData.items.length === 0" class="empty-tip">
          请从上方添加投票题型
        </div>

        <div v-else>
          <div
            v-for="(item, index) in formData.items"
            :key="index"
            class="question-item"
          >
            <div class="question-header">
              <span class="question-number">{{ index + 1 }}</span>
              <span class="question-type">
                {{ item.choiceType === 'radio' ? '单选题' : '多选题' }}
              </span>
              <n-space style="margin-left: auto">
                <n-button size="tiny" @click="handleCopyQuestion(index)">复制</n-button>
                <n-button size="tiny" type="error" @click="handleDeleteQuestion(index)">
                  删除
                </n-button>
              </n-space>
            </div>

            <n-form-item label="选项标题" :path="`items.${index}.itemName`">
              <n-input
                v-model:value="item.itemName"
                placeholder="请输入选项标题"
                maxlength="200"
              />
            </n-form-item>

            <n-form-item label="选项描述">
              <n-input
                v-model:value="item.itemContent"
                type="textarea"
                placeholder="请输入选项描述（可选）"
                :rows="2"
              />
            </n-form-item>

            <n-grid v-if="item.choiceType === 'checkbox'" :cols="2" :x-gap="16">
              <n-gi>
                <n-form-item label="最少选择数">
                  <n-input-number
                    v-model:value="item.minChoiceNum"
                    :min="1"
                    :max="item.maxChoiceNum || 99"
                    style="width: 100%"
                  />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="最多选择数">
                  <n-input-number
                    v-model:value="item.maxChoiceNum"
                    :min="item.minChoiceNum || 1"
                    :max="99"
                    style="width: 100%"
                  />
                </n-form-item>
              </n-gi>
            </n-grid>
          </div>
        </div>
      </n-card>

      <!-- 提交按钮 -->
      <n-space justify="end">
        <n-button @click="handleCancel">取消</n-button>
        <n-button @click="handlePreview">预览</n-button>
        <n-button type="primary" @click="handleSave(false)">保存</n-button>
        <n-button type="primary" @click="handleSave(true)">保存并发布</n-button>
      </n-space>
    </n-form>

    <!-- 预览弹窗 -->
    <preview-modal ref="previewModalRef" />
  </div>
</template>

<script setup lang="ts">
/**
 * 新增/编辑投票页面
 * @author chenweihua
 */
import { ref, reactive, computed, watch } from 'vue';
import { useMessage, useDialog } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';


import {
  CloudUploadOutline
} from '@vicons/ionicons5';;;
import type { CommunityVote, CommunityVoteItem, CommunityVoteItemDTO } from '@/service/api/community/types';
import { fetchVoteCreate, fetchVoteUpdate, fetchVotePublish } from '@/service/api/community';

const props = defineProps<{
  editData?: CommunityVote | null;
}>();

const emit = defineEmits<{
  (e: 'success'): void;
}>();

defineOptions({ name: 'AddVote' });

const message = useMessage();
const dialog = useDialog();
const formRef = ref<FormInst | null>(null);

const isEdit = computed(() => !!props.editData);
const uploadUrl = '/api/community/vote/upload';
const uploadHeaders = {
  Authorization: `Bearer ${localStorage.getItem('token') || ''}`
};

const formData = reactive({
  id: null as number | null,
  title: '',
  explainText: '',
  startTime: null as number | null,
  endTime: null as number | null,
  authAllUser: true,
  everydayMaxNum: 0,
  backgroundPhoto: '',
  activityId: null as number | null,
  items: [] as CommunityVoteItemDTO[]
});

const rules: FormRules = {
  title: {
    required: true,
    message: '请输入投票标题',
    trigger: 'blur'
  },
  startTime: {
    required: true,
    type: 'number',
    message: '请选择开始时间',
    trigger: 'change'
  },
  endTime: {
    required: true,
    type: 'number',
    message: '请选择结束时间',
    trigger: 'change'
  }
};

// 预览弹窗
const previewModalRef = ref<{ show: (id: number) => void } | null>(null);

// 监听编辑数据变化
watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.id = newVal.id as number;
      formData.title = newVal.title;
      formData.explainText = newVal.explainText || '';
      formData.startTime = newVal.startTime ? new Date(newVal.startTime).getTime() : null;
      formData.endTime = newVal.endTime ? new Date(newVal.endTime).getTime() : null;
      formData.authAllUser = newVal.authAllUser === '1' || newVal.authAllUser === 1 || newVal.authAllUser === true;
      formData.everydayMaxNum = newVal.everydayMaxNum || 0;
      formData.backgroundPhoto = newVal.backgroundPhoto || '';
      formData.activityId = newVal.activityId as number | null;
      formData.items = (newVal.items || []).map((item) => ({
        id: item.id,
        itemName: item.itemName,
        itemContent: item.itemContent,
        sort: item.sort,
        choiceType: item.choiceType || 'radio'
      }));
    }
  },
  { immediate: true }
);

// 添加问题
function handleAddQuestion(type: 1 | 2) {
  formData.items.push({
    itemName: '',
    itemContent: '',
    sort: formData.items.length + 1,
    choiceType: type === 1 ? 'radio' : 'checkbox',
    minChoiceNum: 1,
    maxChoiceNum: type === 1 ? 1 : 10
  });
}

// 复制问题
function handleCopyQuestion(index: number) {
  const item = formData.items[index];
  formData.items.push({
    ...item,
    itemName: item.itemName + '（副本）'
  });
}

// 删除问题
function handleDeleteQuestion(index: number) {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除该投票选项吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      formData.items.splice(index, 1);
    }
  });
}

// 上传成功
function handleUploadSuccess(options: { file: any; event: any }) {
  const response = options.event.target?.response;
  if (response) {
    try {
      const res = JSON.parse(response);
      formData.backgroundPhoto = res.url || res.data?.url || '';
      message.success('上传成功');
    } catch {
      formData.backgroundPhoto = response;
      message.success('上传成功');
    }
  }
}

// 上传失败
function handleUploadError() {
  message.error('上传失败');
}

// 预览
function handlePreview() {
  formRef.value?.validate((errors) => {
    if (errors) return;
    // 保存草稿后预览
    handleSave(false, true);
  });
}

// 保存
async function handleSave(isPublish: boolean, isPreview = false) {
  try {
    await formRef.value?.validate();
  } catch {
    message.error('请完善表单信息');
    return;
  }

  const data = {
    id: formData.id,
    title: formData.title,
    explainText: formData.explainText,
    startTime: formData.startTime ? new Date(formData.startTime).toISOString() : '',
    endTime: formData.endTime ? new Date(formData.endTime).toISOString() : '',
    authAllUser: formData.authAllUser ? '1' : '0',
    everydayMaxNum: formData.everydayMaxNum || 0,
    backgroundPhoto: formData.backgroundPhoto,
    activityId: formData.activityId,
    items: formData.items.filter((item) => item.itemName.trim())
  };

  if (data.items.length === 0) {
    message.error('请至少添加一个投票选项');
    return;
  }

  try {
    let result;
    if (isEdit.value) {
      result = await fetchVoteUpdate(data);
    } else {
      result = await fetchVoteCreate(data);
    }

    const voteId = isEdit.value ? formData.id : result;

    if (isPublish && voteId) {
      await fetchVotePublish(voteId);
      message.success('保存并发布成功');
    } else if (isPreview && voteId) {
      message.info('保存成功，正在打开预览');
      previewModalRef.value?.show(voteId as number);
      return;
    } else {
      message.success('保存成功');
    }

    emit('success');
  } catch {
    message.error(isEdit.value ? '更新失败' : '创建失败');
  }
}

// 取消
function handleCancel() {
  emit('success');
}
</script>

<style scoped>
.add-vote-container {
  padding: 16px;
}

.mb-16 {
  margin-bottom: 16px;
}

.empty-tip {
  text-align: center;
  color: #999;
  padding: 40px 0;
  font-size: 14px;
}

.question-item {
  background: var(--hover-bg-color);
  padding: 16px;
  margin-bottom: 16px;
  border-radius: 8px;
}

.question-header {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.question-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  background: #1890ff;
  color: #fff;
  border-radius: 50%;
  font-size: 12px;
  margin-right: 8px;
}

.question-type {
  font-size: 14px;
  color: #666;
}

.upload-tip {
  font-size: 12px;
  color: #999;
  margin-top: 8px;
}
</style>
