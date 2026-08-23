<script setup lang="ts">
/**
 * 创建投票页面
 * @author chenweihua
 */
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { fetchVoteCreate } from '@/service/api/community';
import type { CommunityVoteItemDTO } from '@/service/api/community/types';

defineOptions({ name: 'CommunityVoteCreate' });

const router = useRouter();

const submitting = ref(false);
const formRef = ref();

interface VoteItemForm {
  itemName: string;
  itemContent: string;
}

const formData = reactive({
  title: '',
  explainText: '',
  startTime: null as Date | null,
  endTime: null as Date | null,
  authAllUser: '1',
  everydayMaxNum: 1,
  backgroundPhoto: '',
  items: [] as VoteItemForm[]
});

const rules = {
  title: { required: true, message: '请输入投票标题', trigger: 'blur' },
  items: {
    validator: (_: unknown, value: VoteItemForm[]) => {
      if (value.length < 2) return new Error('至少需要2个投票选项');
      return true;
    },
    trigger: 'change'
  }
};

function addItem() {
  formData.items.push({ itemName: '', itemContent: '' });
}

function removeItem(index: number) {
  formData.items.splice(index, 1);
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  const hasEmptyItem = formData.items.some(item => !item.itemName.trim());
  if (hasEmptyItem) {
    window.$message.error('请填写所有选项名称');
    return;
  }

  submitting.value = true;
  try {
    const id = await fetchVoteCreate({
      title: formData.title,
      explainText: formData.explainText,
      startTime: formData.startTime?.toISOString(),
      endTime: formData.endTime?.toISOString(),
      authAllUser: formData.authAllUser,
      everydayMaxNum: formData.everydayMaxNum,
      backgroundPhoto: formData.backgroundPhoto,
      items: formData.items.map((item, index) => ({
        itemName: item.itemName,
        itemContent: item.itemContent,
        sort: index + 1
      }))
    });
    window.$message.success('投票创建成功');
    router.push(`/community/vote/detail/${id}`);
  } catch {
    window.$message.error('创建失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  router.back();
}
</script>

<template>
  <div class="vote-create">
    <n-card title="创建投票">
      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
      >
        <n-form-item label="投票标题" path="title">
          <n-input
            v-model:value="formData.title"
            placeholder="请输入投票标题"
            maxlength="100"
            show-count
          />
        </n-form-item>

        <n-form-item label="投票说明">
          <n-input
            v-model:value="formData.explainText"
            type="textarea"
            placeholder="请输入投票说明（可选）"
            :rows="3"
          />
        </n-form-item>

        <n-grid :cols="2" :x-gap="16">
          <n-gi>
            <n-form-item label="开始时间">
              <n-date-picker
                v-model:value="formData.startTime"
                type="datetime"
                clearable
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="结束时间">
              <n-date-picker
                v-model:value="formData.endTime"
                type="datetime"
                clearable
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-grid :cols="2" :x-gap="16">
          <n-gi>
            <n-form-item label="是否所有人可投票">
              <n-radio-group v-model:value="formData.authAllUser">
                <n-space>
                  <n-radio value="1">是</n-radio>
                  <n-radio value="0">否</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="每日最大投票次数">
              <n-input-number
                v-model:value="formData.everydayMaxNum"
                :min="1"
                :max="100"
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-form-item label="投票选项" path="items">
          <div class="vote-items">
            <div
              v-for="(item, index) in formData.items"
              :key="index"
              class="vote-item"
            >
              <n-input
                v-model:value="item.itemName"
                placeholder="选项名称"
                style="flex: 1"
              />
              <n-input
                v-model:value="item.itemContent"
                placeholder="选项说明（可选）"
                style="flex: 2"
              />
              <n-button
                quaternary
                circle
                type="error"
                @click="removeItem(index)"
                :disabled="formData.items.length <= 2"
              >
                <icon-park-outline-delete />
              </n-button>
            </div>
            <n-button dashed @click="addItem">
              <template #icon>
                <icon-park-outline-add />
              </template>
              添加选项
            </n-button>
          </div>
        </n-form-item>

        <n-space>
          <n-button type="primary" :loading="submitting" @click="handleSubmit">
            创建投票
          </n-button>
          <n-button @click="handleCancel">取消</n-button>
        </n-space>
      </n-form>
    </n-card>
  </div>
</template>

<style scoped>
.vote-create {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}

.vote-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.vote-item {
  display: flex;
  gap: 8px;
  align-items: center;
}
</style>
