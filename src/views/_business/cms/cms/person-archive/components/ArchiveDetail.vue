<script setup lang="ts">
import {
  NModal,
  NCard,
  NGrid,
  NGridItem,
  NScrollbar,
  NDivider,
  NSpace,
  NButton,
  NTag
} from 'naive-ui';
import SvgIcon from '@/components/custom/svg-icon.vue';

interface Props {
  visible?: boolean;
  data?: Api.Cms.ArchiveDetailResponse | null;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  data: null
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="data?.name + ' - 档案详情'"
    style="width: 900px; max-width: 90vw"
    :bordered="false"
    @update:show="val => emit('update:visible', val)"
  >
    <NScrollbar style="max-height: 70vh">
      <template v-if="data">
        <!-- 基本信息 -->
        <NCard title="基本信息" size="small" class="mb-16px">
          <NGrid :cols="3" :x-gap="20" :y-gap="12">
            <NGridItem v-if="data.archive?.gender">
              <span class="label">性别：</span>
              <span class="value">{{ data.archive.gender }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.birthDate">
              <span class="label">出生日期：</span>
              <span class="value">{{ data.archive.birthDate }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.nativePlace">
              <span class="label">籍贯：</span>
              <span class="value">{{ data.archive.nativePlace }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.ethnicity">
              <span class="label">民族：</span>
              <span class="value">{{ data.archive.ethnicity }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.graduateSchool">
              <span class="label">毕业院校：</span>
              <span class="value">{{ data.archive.graduateSchool }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.education">
              <span class="label">学历：</span>
              <span class="value">{{ data.archive.education }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.degree">
              <span class="label">学位：</span>
              <span class="value">{{ data.archive.degree }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.position">
              <span class="label">职务：</span>
              <span class="value">{{ data.archive.position }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.title">
              <span class="label">职称：</span>
              <span class="value">{{ data.archive.title }}</span>
            </NGridItem>
          </NGrid>
        </NCard>

        <!-- 党员信息 -->
        <NCard title="党员信息" size="small" class="mb-16px">
          <NGrid :cols="3" :x-gap="20" :y-gap="12">
            <NGridItem v-if="data.archive?.partyJoinDate">
              <span class="label">入党时间：</span>
              <span class="value">{{ data.archive.partyJoinDate }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.partyRegularDate">
              <span class="label">转正时间：</span>
              <span class="value">{{ data.archive.partyRegularDate }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.partyBranch">
              <span class="label">所在支部：</span>
              <span class="value">{{ data.archive.partyBranch }}</span>
            </NGridItem>
          </NGrid>
        </NCard>

        <!-- 联系信息 -->
        <NCard title="联系信息" size="small" class="mb-16px">
          <NGrid :cols="3" :x-gap="20" :y-gap="12">
            <NGridItem v-if="data.archive?.phone">
              <span class="label">联系电话：</span>
              <span class="value">{{ data.archive.phone }}</span>
            </NGridItem>
            <NGridItem v-if="data.archive?.email">
              <span class="label">邮箱：</span>
              <span class="value">{{ data.archive.email }}</span>
            </NGridItem>
            <NGridItem v-if="data.companyName">
              <span class="label">公司：</span>
              <span class="value">{{ data.companyName }}</span>
            </NGridItem>
            <NGridItem v-if="data.officeName">
              <span class="label">部门：</span>
              <span class="value">{{ data.officeName }}</span>
            </NGridItem>
          </NGrid>
        </NCard>

        <!-- 个人简介 -->
        <NCard title="个人简介" size="small" class="mb-16px">
          <div class="intro-content">
            {{ data.archive?.introduction || '暂无个人简介' }}
          </div>
        </NCard>

        <!-- 人物履历 -->
        <NCard title="人物履历" size="small">
          <div v-if="data.resumeList && data.resumeList.length > 0" class="resume-list">
            <div
              v-for="(item, index) in data.resumeList"
              :key="index"
              class="resume-item"
            >
              <span class="resume-period">{{ item.period }}</span>
              <span class="resume-content">{{ item.content }}</span>
            </div>
          </div>
          <div v-else class="no-data">暂无履历信息</div>
        </NCard>
      </template>
    </NScrollbar>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.label {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-right: 8px;
}

.value {
  font-size: 14px;
  color: var(--n-text-color);
}

.intro-content {
  line-height: 1.8;
  color: var(--n-text-color);
  text-indent: 2em;
}

.resume-list {
  .resume-item {
    display: flex;
    gap: 20px;
    margin-bottom: 20px;
    line-height: 1.6;

    &:last-child {
      margin-bottom: 0;
    }

    .resume-period {
      flex-shrink: 0;
      width: 100px;
      color: var(--n-primary-color);
      font-weight: 500;
    }

    .resume-content {
      flex: 1;
      color: var(--n-text-color);
    }
  }
}

.no-data {
  text-align: center;
  color: var(--n-text-color-3);
  padding: 20px 0;
}
</style>
