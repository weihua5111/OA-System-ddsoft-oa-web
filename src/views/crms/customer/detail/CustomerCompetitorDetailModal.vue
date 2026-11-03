<script setup lang="ts">
/**
 * 客户详情 · 对手资料详情（原型《资料详情_1》）
 *
 * 20261029-chenweihua：原型的《资料详情_1》是竞争对手的详情页 ——
 * 头部是竞争能力 / 企业规模 / 所在地区 / 详细地址 / 负责人员 / 创建人员 / 创建时间 / 最后更新，
 * 下面依次是 公司介绍 / 竞争对手公司名称 / 竞争产品 / 相关附件 / 对手优势 / 对手劣势 / 应对策略 / 评论记录。
 *
 * <p>竞争对手表没有「竞争能力 / 竞争产品 / 详细地址」三列，
 * 新增时写进了备注（见 CustomerCompetitorFormModal），这里从备注里拆出来显示。
 */
import { computed, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmCompetitorApi } from '@/service/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmCompetitor } from '@/types/api/crms';

interface Props {
  show: boolean;
  /** 当前对手 */
  competitor: CrmCompetitor | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const dialog = useDialog();
const commentText = ref('');

/** 从备注里拆出没有独立字段的几项 */
const extras = computed(() => {
  const remark = props.competitor?.remark ?? '';
  const pick = (label: string): string => {
    const matched = remark.match(new RegExp(`${label}：([^·]*)`));
    return matched ? matched[1].trim() : '—';
  };
  return {
    competition: pick('竞争能力'),
    products: pick('竞争产品'),
    address: pick('详细地址')
  };
});

/** 所在地区 */
const regionText = computed(() => {
  const province = props.competitor?.province ?? '';
  const city = props.competitor?.city ?? '';
  return formatCrmText(`${province}${city}`);
});

/** 删除记录 */
function handleRemove(): void {
  const target = props.competitor;
  if (!target) return;
  dialog.warning({
    title: '确认提示',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCompetitorApi.remove(target.id);
        message.success('对手记录已删除');
        emit('saved');
        emit('update:show', false);
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 发表评论 */
function handleComment(): void {
  message.warning('对手评论后端暂未接入，评论内容无法保存');
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 820px; max-height: 85vh"
    title="资料详情"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <div class="crm-competitor__bar">
      <NSpace :size="8" align="center">
        <NButton size="small" @click="message.info('对手编辑暂未接入后端')">编辑资料</NButton>
        <NButton size="small" @click="message.info('对手附件后端暂无字段')">上传附件</NButton>
        <NButton size="small" @click="handleRemove">删除记录</NButton>
      </NSpace>
    </div>

    <NDescriptions :column="2" bordered size="small" label-placement="left">
      <NDescriptionsItem label="竞争能力：">{{ extras.competition }}</NDescriptionsItem>
      <NDescriptionsItem label="企业规模：">{{ formatCrmText(competitor?.scale) }}</NDescriptionsItem>
      <NDescriptionsItem label="所在地区：">{{ regionText }}</NDescriptionsItem>
      <NDescriptionsItem label="详细地址：">{{ extras.address }}</NDescriptionsItem>
      <NDescriptionsItem label="负责人员：">{{ formatCrmText(competitor?.ownerName) }}</NDescriptionsItem>
      <NDescriptionsItem label="创建人员：">{{ formatCrmText(competitor?.createBy) }}</NDescriptionsItem>
      <NDescriptionsItem label="创建时间：">{{ formatCrmDateTime(competitor?.createTime) }}</NDescriptionsItem>
      <NDescriptionsItem label="最后更新：">{{ formatCrmDateTime(competitor?.updateTime) }}</NDescriptionsItem>
    </NDescriptions>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">公司介绍</h5>
      <p class="crm-competitor__text">{{ formatCrmText(competitor?.companyIntro) }}</p>
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">竞争对手公司名称</h5>
      <p class="crm-competitor__text">{{ formatCrmText(competitor?.competitorName) }}</p>
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">竞争产品</h5>
      <p class="crm-competitor__text">{{ extras.products }}</p>
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">相关附件</h5>
      <NEmpty description="暂无附件" size="small" />
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">对手优势</h5>
      <p class="crm-competitor__text">{{ formatCrmText(competitor?.advantage) }}</p>
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">对手劣势</h5>
      <p class="crm-competitor__text">{{ formatCrmText(competitor?.disadvantage) }}</p>
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">应对策略</h5>
      <p class="crm-competitor__text">{{ formatCrmText(competitor?.strategy) }}</p>
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">2018年销售数据</h5>
      <NEmpty description="后端暂无销售数据表" size="small" />
    </section>

    <section class="crm-competitor__section">
      <h5 class="crm-competitor__title">评论记录</h5>
      <NEmpty description="暂无评论" size="small" />
      <NSpace :size="8" align="center" class="crm-competitor__comment">
        <NInput :value="commentText" placeholder="请输入评论内容" @update:value="v => (commentText = v)" />
        <NButton type="primary" @click="handleComment">评论</NButton>
      </NSpace>
    </section>
  </NModal>
</template>

<style scoped>
.crm-competitor__bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}

.crm-competitor__section {
  margin-top: 16px;
}

.crm-competitor__title {
  padding: 4px 0;
  margin: 0 0 8px;
  font-size: 14px;
}

.crm-competitor__text {
  margin: 0;
  line-height: 1.8;
}

.crm-competitor__comment {
  margin-top: 8px;
}
</style>
