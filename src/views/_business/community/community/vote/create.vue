<script setup lang="ts">
/**
 * 创建投票页面
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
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

// 20261226 p04：NDatePicker v-model:value 为时间戳 number | null
const formData = reactive({
  title: '',
  explainText: '',
  startTime: null as number | null,
  endTime: null as number | null,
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
    const created = await fetchVoteCreate({
      title: formData.title,
      explainText: formData.explainText,
      startTime: formData.startTime ? new Date(formData.startTime).toISOString() : undefined,
      endTime: formData.endTime ? new Date(formData.endTime).toISOString() : undefined,
      authAllUser: formData.authAllUser,
      everydayMaxNum: formData.everydayMaxNum,
      backgroundPhoto: formData.backgroundPhoto,
      items: formData.items.map((item, index) => ({
        itemName: item.itemName,
        itemContent: item.itemContent,
        sort: index + 1
      }))
    });
    // vote service mock 分支返回裸 id，就绪分支返回 flat 响应，统一解包
    const id =
      typeof created === 'string'
        ? created
        : created && typeof created === 'object' && 'error' in created
          ? (() => {
              if (created.error) throw created.error;
              return created.data ?? '';
            })()
          : '';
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
    <NCard title="创建投票">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <NFormItem label="投票标题" path="title">
          <NInput v-model:value="formData.title" placeholder="请输入投票标题" maxlength="100" show-count />
        </NFormItem>

        <NFormItem label="投票说明">
          <NInput v-model:value="formData.explainText" type="textarea" placeholder="请输入投票说明（可选）" :rows="3" />
        </NFormItem>

        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="开始时间">
              <NDatePicker v-model:value="formData.startTime" type="datetime" clearable style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="结束时间">
              <NDatePicker v-model:value="formData.endTime" type="datetime" clearable style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>

        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="是否所有人可投票">
              <NRadioGroup v-model:value="formData.authAllUser">
                <NSpace>
                  <NRadio value="1">是</NRadio>
                  <NRadio value="0">否</NRadio>
                </NSpace>
              </NRadioGroup>
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="每日最大投票次数">
              <NInputNumber v-model:value="formData.everydayMaxNum" :min="1" :max="100" style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="投票选项" path="items">
          <div class="vote-items">
            <div v-for="(item, index) in formData.items" :key="index" class="vote-item">
              <NInput v-model:value="item.itemName" placeholder="选项名称" style="flex: 1" />
              <NInput v-model:value="item.itemContent" placeholder="选项说明（可选）" style="flex: 2" />
              <NButton quaternary circle type="error" :disabled="formData.items.length <= 2" @click="removeItem(index)">
                <icon-park-outline-delete />
              </NButton>
            </div>
            <NButton dashed @click="addItem">
              <template #icon>
                <icon-park-outline-add />
              </template>
              添加选项
            </NButton>
          </div>
        </NFormItem>

        <NSpace>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">创建投票</NButton>
          <NButton @click="handleCancel">取消</NButton>
        </NSpace>
      </NForm>
    </NCard>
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
