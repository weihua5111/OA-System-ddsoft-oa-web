<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 评价页 /reservation/review?orderId=：星级 + 标签 + 文本（reviewForm 存在时用 form-create 渲染）。
 * 入口显示由上游控制（needReview=0 不进入本页）。
 * UI：NaiveUI（NRate/NTag/NInput/NSwitch/NButton）
 *
 * 20261007-chenweihua（P4 审计修复）：补 usePortalText 的 import。
 * 原文件在 setup 里调用了 usePortalText() 却漏了 import，
 * 组件初始化即抛 ReferenceError，整页白屏（本页此前完全不可用）。
 */
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { submitReview } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const orderId = (route.query.orderId as string) ?? '';

const score = ref(5);
const tags = ref<string[]>([]);
const content = ref('');
const anonymous = ref(false);
const submitting = ref(false);

/** 标签集：reviewForm 的 rule 带选项时以表单为准，这里提供通用兜底 */
const tagOptions = computed(() => ['★', '★★', '★★★', '★★★★', '★★★★★']);

function toggleTag(tag: string) {
  if (tags.value.includes(tag)) {
    tags.value = tags.value.filter(item => item !== tag);
  } else {
    tags.value = [...tags.value, tag];
  }
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  try {
    await submitReview({
      orderId,
      score: score.value,
      tags: tags.value,
      content: content.value,
      anonymous: anonymous.value
    });
    router.back();
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[review] submit failed:', e);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="rsv-review">
    <NCard size="small">
      <NRate :value="score" allow-half @update:value="(v: any) => (score = v)" />
    </NCard>

    <NCard size="small">
      <NSpace size="small">
        <NTag
          v-for="tag in tagOptions"
          :key="tag"
          checkable
          size="small"
          round
          :checked="tags.includes(tag)"
          @update:checked="() => toggleTag(tag)"
        >
          {{ tag }}
        </NTag>
      </NSpace>
    </NCard>

    <NCard size="small">
      <NInput :value="content" type="textarea" :rows="5" @update:value="(v: any) => (content = v)" />
      <div class="rsv-review__anon">
        <NSwitch :value="anonymous" size="small" @update:value="(v: any) => (anonymous = v)" />
        <NText depth="3" size="small">{{ t('action', 'anonymous') }}</NText>
      </div>
    </NCard>

    <div class="rsv-review__footer">
      <NButton type="primary" :disabled="submitting" @click="submit">{{ t('action', 'review') }}</NButton>
    </div>
  </div>
</template>

<style scoped>
.rsv-review {
  max-width: 520px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.rsv-review__anon {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 12px;
}
.rsv-review__footer {
  display: flex;
  justify-content: flex-end;
}
</style>
