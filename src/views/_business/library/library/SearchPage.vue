<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NIcon, NInput, NPagination } from 'naive-ui';
import { getLibraryList } from '@/service/api/library';

const route = useRoute();
const router = useRouter();

const searchValue = ref('');
const fileDatasList = ref<any[]>([]);
const total = ref(0);
const dateSort = ref(false);
const pageNo = ref(1);
const pageSize = 10;

const totalPages = computed(() => Math.ceil(total.value / pageSize));

const formatDate = (dateStr: string) => {
  if (!dateStr) return '';
  return dateStr.split(' ')[0];
};

const getFileExt = (fileName: string) => {
  if (!fileName) return '';
  const parts = fileName.split('.');
  if (parts.length === 2) {
    const ext = parts[1];
    if (ext.includes('doc') || ext.includes('pdf')) return 'w';
    if (ext.includes('ppt') || ext.includes('pptx')) return 'p';
    return 'x';
  }
  return 'x';
};

const numFix = (num: number) => {
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1)  }万`;
  }
  return num;
};

onMounted(() => {
  searchValue.value = (route.query.searchValue as string) || '';
  if (searchValue.value) {
    qetFileByconditionDetail(searchValue.value);
  }
});

const clickTime = () => {
  dateSort.value = !dateSort.value;
  qetFileByconditionDetail(searchValue.value, dateSort.value);
};

const goDetail = (id: string) => {
  router.push({ path: '/library/detail', query: { setid: id } });
};

const getSearch = () => {
  if (searchValue.value) {
    qetFileByconditionDetail(searchValue.value);
    router.replace({ query: { searchValue: searchValue.value } });
  }
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  qetFileByconditionDetail(searchValue.value, dateSort.value);
};

const qetFileByconditionDetail = (name: string, time?: boolean) => {
  const params: any = {
    title: name,
    enable: time,
    pageSize,
    pageNo: pageNo.value
  };

  getLibraryList(params).then((res: any) => {
    if (res.code === '0') {
      fileDatasList.value = res.data.fileDatas.map((item: any) => ({
        ...item,
        fileShowNames: getFileExt(item.fileName),
        score: item.score || 0,
        download: numFix(item.download || 0),
        volume: numFix(item.volume || 0)
      }));
      total.value = res.totalCount;
    }
  });
};
</script>

<template>
  <div class="search-page">
    <div class="search">
      <div class="search-input">
        <NInput
          v-model:value="searchValue"
          placeholder="搜索文档"
          size="large"
          <span
        class="search-btn"
          role="button"
          tabindex="0"
          @keyup.enter="getSearch"
          @click="getSearch"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          搜索文档
        </span>
      </div>
    </div>
    <div class="containers">
      <div class="synthesize">
        <span class="synthesize-num">找到{{ total }}条结果</span>
        <div class="synthesize-text">
          <span class="title" :class="[{ active: !dateSort }]">综合排序</span>
          <div
            role="button"
            tabindex="0"
            @click="clickTime"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <span :class="{ active: dateSort }">时间</span>
            <NIcon class="time-swap" aria-hidden="true"><Swap /></NIcon>
          </div>
        </div>
      </div>
      <div
        v-for="(item, is) in fileDatasList"
        :key="is"
        class="content"
        role="button"
       tabindex="0" @click="goDetail(item.id)" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <div class="title">
          <span v-if="item.fileShowNames === 'w'" class="img-icon-w"></span>
          <span v-if="item.fileShowNames === 'p'" class="img-icon-p"></span>
          <span v-if="item.fileShowNames === 'x'" class="img-icon-x"></span>
          <span style="margin-left: 8px">{{ item.title }}</span>
        </div>
        <div class="types">
          <div class="types-box">
            <span class="img-icon-xing" style="margin-right: 8px"></span>
            <span>{{ item.score || 0 }}分</span>
          </div>
          <div class="types-solid"></div>
          <div class="types-box">
            <span>{{ item.volume || 0 }}阅读</span>
          </div>
          <div class="types-solid"></div>
          <div class="types-box">
            <span>{{ item.download || 0 }}次下载</span>
          </div>
          <div class="types-solid"></div>
          <div class="types-box">
            <span>{{ formatDate(item.createDate) }}</span>
          </div>
          <div class="types-solid"></div>
          <div class="types-box">
            <span>{{ item.fileSize || 0 }}KB</span>
          </div>
        </div>
        <div class="solid"></div>
        <div class="text">{{ item.briefing || item.description }}</div>
      </div>
      <div v-if="!fileDatasList.length" class="none">暂无内容</div>
      <div v-if="fileDatasList.length" class="page">
        <NPagination
          v-model:page="pageNo"
          :page-count="totalPages"
          @update:page="handlePageChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-page {
  padding-bottom: 60px;
  min-height: 100vh;
}

.search {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 88px;
  background: rgb(var(--container-bg-color));
}

.search-input {
  display: flex;
  height: 38px;
}

.search-input :deep(.n-input) {
  width: 312px;
  border: 3px solid #e4e4e5;
  border-right: none;
  border-radius: 10px 0 0 10px;
}

.search-input :deep(.n-input__input-el) {
  padding: 0 10px;
}

.search-btn {
  display: inline-block;
  width: 88px;
  height: 38px;
  background: #2484fc;
  border-radius: 0px 10px 10px 0px;
  text-align: center;
  line-height: 38px;
  color: #ffffff;
  cursor: pointer;
  user-select: none;
}

.search-btn:hover {
  background: #1a70e0;
}

.containers {
  width: 1200px;
  margin: 0 auto;
}

.synthesize {
  width: 1200px;
  height: 60px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  margin-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
}

.synthesize-num {
  font-size: 14px;
  font-weight: 400;
  text-align: left;
  color: #757575;
}

.synthesize-text {
  display: flex;
  font-size: 14px;
  font-weight: 400;
}

.synthesize-text .title {
  text-align: left;
  color: #2484fc;
  margin-right: 39px;
  cursor: pointer;
}

.synthesize-text .title.active {
  color: #2484fc;
}

.synthesize-text div {
  cursor: pointer;
  display: flex;
  align-items: center;
  color: #666;
}

.synthesize-text div span.active {
  color: #2484fc;
}

.time-swap {
  transform: rotate(90deg);
  margin-left: 6px;
}

.content {
  width: 1200px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  margin-top: 20px;
  padding: 0 20px;
  cursor: pointer;
}

.content .title {
  font-size: 18px;
  font-weight: 400;
  text-align: left;
  color: #333333;
  display: flex;
  align-items: center;
  padding-top: 19px;
}

.img-icon-w,
.img-icon-p,
.img-icon-x {
  width: 16px;
  height: 16px;
  display: inline-block;
  background: #2484fc;
  margin-right: 9px;
  border-radius: 2px;
}

.types {
  font-size: 14px;
  font-weight: 400;
  text-align: left;
  color: #999999;
  display: flex;
  align-items: center;
  margin-top: 12px;
}

.types-solid {
  width: 1px;
  height: 11px;
  background: #e6e6e6;
  margin: 0 20px;
}

.types-box {
  display: flex;
  align-items: center;
}

.img-icon-xing {
  width: 8px;
  height: 9px;
  background: #ff6941;
  display: inline-block;
  margin-right: 5px;
}

.solid {
  width: 1160px;
  height: 1px;
  border: 1px solid #f2f2f2;
  margin: 20px 0;
}

.text {
  font-size: 14px;
  font-weight: 400;
  text-align: left;
  color: #666666;
  padding-bottom: 20px;
}

.none {
  text-align: center;
  margin-top: 30px;
  color: #999;
}

.page {
  display: flex;
  justify-content: center;
  margin-top: 30px;
}
</style>
