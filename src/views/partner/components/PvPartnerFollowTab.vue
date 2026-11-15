<script setup lang="ts">
// 20261115-chenweihua：档案页「跟进」页签（跟进列表 + 写跟进弹窗，从 detail.vue 抽出）。
// 为什么要抽：detail.vue 一度 766 行，超出「新增 .vue ≤500 行」硬规则；
// 跟进记录的表单与写操作整块搬到这里，档案页只留页签编排。
import { computed, reactive, ref } from 'vue';
import { addFollow, db, pushToast } from '../demo/store';
import PvBadge from './PvBadge.vue';

const props = defineProps<{ partnerId: string; ownerName: string }>();

defineOptions({ name: 'PvPartnerFollowTab' });

const follows = computed(() => db.follows.filter(f => f.partnerId === props.partnerId));

const followModal = ref(false);
const followForm = reactive({ followType: '电话', content: '', nextPlan: '', nextTime: '' });

function submitFollow(): void {
  if (!followForm.content.trim()) {
    pushToast('warning', '请填写跟进内容');
    return;
  }
  addFollow({
    partnerId: props.partnerId,
    ...followForm,
    followerName: props.ownerName || '当前用户',
    createTime: new Date().toISOString().slice(0, 10)
  });
  followModal.value = false;
  Object.assign(followForm, { followType: '电话', content: '', nextPlan: '', nextTime: '' });
}

/** 20261115-chenweihua：弹框尺寸用脚本常量绑定（弹框 teleport 到 body，scoped 类够不到） */
const followModalStyle = { width: '480px' };
</script>

<template>
  <div class="ftab">
    <!-- 20261115-chenweihua：写跟进按钮从档案页的页签 suffix 插槽搬到这里，与列表、弹窗同属一个组件。 -->
    <div class="ftab-bar">
      <NButton size="tiny" type="primary" @click="followModal = true">＋ 写跟进</NButton>
    </div>
    <div class="follow-list">
      <div v-for="f in follows" :key="f.id" class="follow-item">
        <div class="fi-head">
          <PvBadge kind="role" value="service" />
          <strong>{{ f.followType }}</strong>
          <span>{{ f.followerName }} · {{ f.createTime }}</span>
        </div>
        <p>{{ f.content }}</p>
        <div class="fi-next">下一步：{{ f.nextPlan }}（{{ f.nextTime }}）</div>
      </div>
    </div>

    <NModal
      :show="followModal"
      preset="card"
      title="写跟进记录"
      :style="followModalStyle"
      @update:show="(v: boolean) => (followModal = v)"
    >
      <NForm label-placement="left" label-width="70" size="small">
        <NFormItem label="方式">
          <NSelect
            :value="followForm.followType"
            :options="['电话', '拜访', '线上', '会议', '其它'].map(s => ({ label: s, value: s }))"
            @update:value="(v: unknown) => (followForm.followType = v as string)"
          />
        </NFormItem>
        <NFormItem label="内容">
          <NInput
            :value="followForm.content"
            type="textarea"
            :rows="3"
            @update:value="(v: unknown) => (followForm.content = v as string)"
          />
        </NFormItem>
        <NFormItem label="下一步">
          <NInput :value="followForm.nextPlan" @update:value="(v: unknown) => (followForm.nextPlan = v as string)" />
        </NFormItem>
        <NFormItem label="计划日期">
          <NInput
            :value="followForm.nextTime"
            placeholder="YYYY-MM-DD"
            @update:value="(v: unknown) => (followForm.nextTime = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="followModal = false">取消</NButton>
          <NButton type="primary" @click="submitFollow">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 20261115-chenweihua：操作条靠右，与档案页原页签 suffix 插槽的视觉位置一致。 */
.ftab-bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}
/* 20261115-chenweihua：跟进条目样式随组件一起搬走，避免留在档案页里成为孤儿样式。 */
.follow-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.follow-item {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
}
.fi-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 7px;
}
.fi-head strong {
  font-size: 13px;
}
.fi-head span {
  font-size: 12px;
  color: var(--pv-faint);
  margin-left: auto;
}
.follow-item p {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.fi-next {
  font-size: 12px;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  padding: 4px 8px;
  border-radius: 4px;
  display: inline-block;
}
</style>
