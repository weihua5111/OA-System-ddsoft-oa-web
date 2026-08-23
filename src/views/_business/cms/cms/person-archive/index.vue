<script setup lang="ts">
import { onMounted, ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import {
  NCard,
  NGrid,
  NGridItem,
  NSpace,
  NButton,
  NIcon,
  NSpin,
  NEmpty,
  NDivider,
  NScrollbar
} from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { fetchGetArchiveDetail } from '@/service/api/cms';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
import ArchiveDetail from './components/ArchiveDetail.vue';

const route = useRoute();
const { loading, startLoading, endLoading } = useLoading();

const archiveData = ref<Api.Cms.ArchiveDetailResponse | null>(null);
const showDetail = ref(false);

const userId = computed(() => {
  return route.query.id as string;
});

// 获取档案详情
async function fetchArchiveDetail() {
  if (!userId.value) return;
  
  startLoading();
  try {
    const { data, error } = await fetchGetArchiveDetail(Number(userId.value));
    if (error) return;
    archiveData.value = data;
  } finally {
    endLoading();
  }
}

// 打开详情弹窗
function handleOpenDetail() {
  showDetail.value = true;
}

// 初始化
onMounted(() => {
  fetchArchiveDetail();
});
</script>

<template>
  <div class="person-archive-container">
    <NSpin :show="loading">
      <template v-if="archiveData">
        <NCard :bordered="false" class="info-card">
          <div class="archive-header">
            <div class="header-left">
              <div class="action-buttons">
                <NSpace>
                  <NButton type="primary" @click="handleOpenDetail">
                    <template #icon>
                      <icon-material-symbols:visibility-outline />
                    </template>
                    查看详情
                  </NButton>
                </NSpace>
              </div>
              <h2 class="person-name">{{ archiveData.name }}</h2>
              <div class="person-intro">
                {{ archiveData.archive?.introduction || '暂无个人简介' }}
              </div>
              <div class="info-form">
                <NGrid :cols="3" :x-gap="20" :y-gap="12">
                  <NGridItem v-if="archiveData.archive?.gender">
                    <span class="label">性别：</span>
                    <span class="value">{{ archiveData.archive.gender }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.archive?.birthDate">
                    <span class="label">出生日期：</span>
                    <span class="value">{{ archiveData.archive.birthDate }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.archive?.nativePlace">
                    <span class="label">籍贯：</span>
                    <span class="value">{{ archiveData.archive.nativePlace }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.archive?.ethnicity">
                    <span class="label">民族：</span>
                    <span class="value">{{ archiveData.archive.ethnicity }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.archive?.graduateSchool">
                    <span class="label">毕业院校：</span>
                    <span class="value">{{ archiveData.archive.graduateSchool }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.archive?.education">
                    <span class="label">学历：</span>
                    <span class="value">{{ archiveData.archive.education }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.archive?.partyJoinDate">
                    <span class="label">入党时间：</span>
                    <span class="value">{{ archiveData.archive.partyJoinDate }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.archive?.partyBranch">
                    <span class="label">所在支部：</span>
                    <span class="value">{{ archiveData.archive.partyBranch }}</span>
                  </NGridItem>
                  <NGridItem v-if="archiveData.officeName">
                    <span class="label">部门：</span>
                    <span class="value">{{ archiveData.officeName }}</span>
                  </NGridItem>
                </NGrid>
              </div>
            </div>
            <div class="header-right">
              <img
                v-if="archiveData.photo || archiveData.archive?.photo"
                :src="`/api${archiveData.photo || archiveData.archive?.photo}`"
                :alt="archiveData.name"
                class="person-photo"
              />
              <div v-else class="photo-placeholder">
                <SvgIcon icon="material-symbols:person-outline" class="text-48px" />
              </div>
              <p class="photo-caption">{{ archiveData.name }}的照片</p>
            </div>
          </div>
        </NCard>

        <NCard :bordered="false" class="resume-card">
          <template #header>
            <div class="resume-header">
              <SvgIcon icon="material-symbols:history" class="text-20px" />
              <span class="ml-8px">人物履历</span>
            </div>
          </template>
          <NScrollbar style="max-height: 400px">
            <div v-if="archiveData.resumeList && archiveData.resumeList.length > 0" class="resume-content">
              <div
                v-for="(item, index) in archiveData.resumeList"
                :key="index"
                class="resume-item"
              >
                <span class="resume-period">{{ item.period }}</span>
                <span class="resume-text">{{ item.content }}</span>
              </div>
            </div>
            <NEmpty v-else description="暂无履历信息" />
          </NScrollbar>
        </NCard>
      </template>
      <NEmpty v-else description="未找到档案信息" />
    </NSpin>

    <ArchiveDetail
      v-model:visible="showDetail"
      :data="archiveData"
    />
  </div>
</template>

<style scoped lang="scss">
.person-archive-container {
  padding: 16px;
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}

.info-card {
  margin-bottom: 16px;
}

.archive-header {
  display: flex;
  gap: 40px;
  padding: 25px;

  .header-left {
    flex: 1;

    .action-buttons {
      text-align: right;
      margin-bottom: 12px;
    }

    .person-name {
      font-size: 24px;
      font-weight: 600;
      color: var(--n-text-color);
      margin: 0 0 16px 0;
    }

    .person-intro {
      color: var(--n-text-color-3);
      text-indent: 28px;
      margin-bottom: 24px;
      line-height: 1.8;
    }

    .info-form {
      .label {
        font-size: 12px;
        color: var(--n-text-color-3);
        margin-right: 8px;
      }

      .value {
        font-size: 14px;
        color: var(--n-text-color);
      }
    }
  }

  .header-right {
    width: 205px;
    flex-shrink: 0;

    .person-photo {
      width: 205px;
      height: 249px;
      object-fit: cover;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    .photo-placeholder {
      width: 205px;
      height: 249px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--n-color);
      border: 1px dashed var(--n-border-color);
      border-radius: 8px;
      color: var(--n-text-color-3);
    }

    .photo-caption {
      text-align: center;
      color: var(--n-text-color-2);
      margin-top: 8px;
      font-size: 12px;
    }
  }
}

.resume-card {
  .resume-header {
    display: flex;
    align-items: center;
    font-weight: 500;
    color: var(--n-text-color);
  }

  .resume-content {
    padding: 16px 0;

    .resume-item {
      display: flex;
      gap: 20px;
      margin-bottom: 24px;
      line-height: 1.6;

      .resume-period {
        flex-shrink: 0;
        width: 100px;
        color: var(--n-primary-color);
        font-weight: 500;
      }

      .resume-text {
        flex: 1;
        color: var(--n-text-color);
      }
    }
  }
}
</style>
