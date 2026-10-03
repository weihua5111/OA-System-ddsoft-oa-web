<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NIcon, NPagination, NSelect, NTabPane, NTabs } from 'naive-ui';
import { getLibraryClasses, getLibraryColumns, getLibraryList } from '@/service/api/library';

const route = useRoute();
const router = useRouter();

const docList2 = ref<any[]>([]);
const docList1 = ref<any[]>([]);
const fileDatasBrandList = ref<any[]>([]);
const typeList = ref<any[]>([]);
const total = ref(0);
const childId = ref('');
const activeHotType = ref('');
const propertyShow = ref(true);
const propertyName = ref('展开');
const activeType = ref<any>('');
const columnName = ref('互联网');
const selectedColumn = ref('');
const columnOptions = ref<any[]>([]);
const activeTab = ref('2');
const pageNo = ref(1);
const pageSize = 10;

const totalPages = computed(() => Math.ceil(total.value / pageSize));

const getImageUrl = (path: string) => {
  if (!path) return '/placeholder.png';
  if (path.startsWith('http')) return path;
  return `/api${path}`;
};

onMounted(() => {
  qetFileBycondition();
  if (route.query.setid) {
    selectedColumn.value = route.query.setid as string;
    activeHotType.value = route.query.setid as string;
    activeType.value = route.query.childId ? route.query.childId : '';
    handleEditClisk();
  } else {
    handleEditClisk(1);
  }
});

const qetFileBycondition = () => {
  const params = {
    mold: '7716979c6176450586aec363b1d5f939',
    pageSize: 5,
    pageNo: 1
  };
  getLibraryList(params).then((res: any) => {
    if (res.code === '0') {
      docList2.value = res.data.fileDatas.slice(0, 5).map((item: any) => ({
        label: item.label?.split(',')[0],
        id: item.id,
        name: item.title
      }));
    }
  });
};

const handleEditClisk = (num?: number) => {
  getLibraryColumns({ moduleId: 7 }).then((res: any) => {
    if (res.code === '0') {
      columnOptions.value = res.data.map((item: any) => ({
        label: item.name,
        value: item.id
      }));
      if (num == 1) {
        docList1.value = res.data;
        handleEditClassClisk1(res.data[0].id, num);
        activeHotType.value = res.data[0].id;
        selectedColumn.value = res.data[0].id;
        columnName.value = res.data[0].name;
        return;
      }
      if (route.query.setid) {
        handleEditClassClisk1(route.query.setid as string);
        docList1.value = res.data;
      }
    }
  });
};

const handleColumnChange = (val: string) => {
  const item = docList1.value.find(d => d.id === val);
  if (item) {
    columnName.value = item.name;
    hotTypeClick(0, val);
  }
};

const qetFileByconditionBrand = (id: string, name?: string | number) => {
  const params: any = {
    mold: id,
    pageSize,
    pageNo: pageNo.value
  };

  if (name == 2) {
    params.rank = 'volume desc';
  } else if (name == 3) {
    params.rank = 'create_by desc';
  }

  getLibraryList(params).then((res: any) => {
    if (res.code === '0') {
      fileDatasBrandList.value = res.data.fileDatas;
      total.value = res.totalCount;
    }
  });
};

const handleEditClassClisk1 = (id: string, num?: number) => {
  getLibraryClasses({ moduleId: 7, columnId: id }).then((res: any) => {
    if (res.code === '0') {
      if (num == 1) {
        if (res.data.length) {
          typeList.value = res.data;
          qetFileByconditionBrand(res.data[0].id);
          childId.value = res.data[0].id;
          activeType.value = res.data[0].id;
        } else {
          typeList.value = [];
          fileDatasBrandList.value = [];
        }
      } else if (res.data.length) {
        typeList.value = res.data;
        if (route.query.childId) {
          qetFileByconditionBrand(route.query.childId as string);
        } else {
          qetFileByconditionBrand(res.data[0].id);
        }
        childId.value = route.query.childId as string;
        activeType.value = route.query.childId ? route.query.childId : res.data[0].id;
      } else {
        typeList.value = [];
        fileDatasBrandList.value = [];
      }
    }
  });
};

const handleTabChange = (val: string | number) => {
  const id = childId.value;
  qetFileByconditionBrand(id, val);
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  const id = childId.value;
  qetFileByconditionBrand(id, activeTab.value);
};

const hotTypeClick = (num: number, val: string) => {
  activeHotType.value = val;
  propertyName.value = '收起';
  handleEditClassClisk1(val, 1);
};

const selectType = (val: any, id: string) => {
  activeType.value = val;
  childId.value = id;
  qetFileByconditionBrand(id);
  propertyName.value = '收起';
};

const resetClick = () => {
  activeType.value = route.query.childId;
  handleEditClisk(1);
};

const goDetail = (id: string) => {
  router.push({ path: '/library/detail', query: { setid: id } });
};

const handleSearch = (keyword: string) => {
  router.push({ path: '/library/search', query: { searchValue: keyword } });
};
</script>

<template>
  <div class="list-page">
    <div class="list">
      <div class="img-icon-bag-list"></div>
      <div class="title">
        <span style="margin-right: 14px; margin-top: 4px">{{ columnName }}</span>
        <NSelect
          v-model:value="selectedColumn"
          :options="columnOptions"
          size="small"
          style="width: 120px"
          @update:value="handleColumnChange"
        />
      </div>
    </div>
    <div class="list-content">
      <div class="contents">
        <div class="left">
          <div class="style-name">
            <div class="style-title">
              <div class="style-title-box">
                <div class="style-title-name">栏目选择:</div>
                <div class="style-title-text">
                  <span
                    v-for="(item, i) in docList1"
                    v-show="propertyShow ? i <= 8 : true"
                    :key="i"
                    :style="{ color: item.id === activeHotType ? '#4E80FD' : '#222222' }"
                    role="button"
                    tabindex="0"
                    @click="hotTypeClick(i, item.id)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    {{ item.name }}
                  </span>
                </div>
              </div>
            </div>
            <div class="p1"></div>
            <div class="style-title" style="padding-top: 22px">
              <div class="style-title-box" style="padding-bottom: 17px">
                <div class="style-title-name">属性选择:</div>
                <div class="style-title-text">
                  <span
                    v-for="(item, i) in typeList"
                    :key="i"
                    :style="{ color: item.id === activeType ? '#4E80FD' : '#222222' }"
                    role="button"
                    tabindex="0"
                    @click="selectType(item.id, item.id)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    {{ item.name }}
                  </span>
                </div>
                <div class="open open-order">
                  <span
                    style="border-bottom: 1px solid #222222"
                    role="button"
                    tabindex="0"
                    @click="resetClick"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    重置筛选
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div class="content-show">
            <NTabs v-model:value="activeTab" @update:value="handleTabChange">
              <NTabPane name="1" tab="综合排序" />
              <NTabPane name="2" tab="阅读最多" />
              <NTabPane name="3" tab="上传时间最多" />
              <NTabPane name="4" tab="收藏最多" />
            </NTabs>
            <div class="content-box">
              <div
                v-for="(item, i) in fileDatasBrandList"
                :key="i"
                class="content-meg"
                role="button"
                tabindex="0"
                @click="goDetail(item.id)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="imgs">
                  <img :src="getImageUrl(item.cover)" :alt="item.title" />
                </div>
                <div class="num">
                  <div>
                    <span style="margin-right: 4px" class="img-icon-xing"></span>
                    <span>{{ item.score || 0 }}</span>
                  </div>
                  <span>{{ item.download || 0 }}下载</span>
                </div>
                <div class="text">{{ item.title }}</div>
              </div>
            </div>
            <div v-if="!fileDatasBrandList.length" class="none">暂无文档内容</div>
            <div v-if="fileDatasBrandList.length" class="page">
              <div class="page-num">
                <NPagination v-model:page="pageNo" :page-count="totalPages" @update:page="handlePageChange" />
              </div>
            </div>
          </div>
        </div>
        <div class="right">
          <SearchHot :hot-list="docList2" @search="handleSearch"></SearchHot>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.list-page {
  position: relative;
  min-height: 100vh;
}

.list {
  height: 238px;
  background: #5689fc;
  position: relative;
  width: 100%;
}

.title {
  position: relative;
  width: 1212px;
  margin: 0 auto;
  font-size: 24px;
  font-weight: 400;
  text-align: left;
  color: #ffffff;
  line-height: 17px;
  letter-spacing: 1px;
  padding-top: 45px;
  display: flex;
}

.list-content {
  width: 1212px;
  margin: 0 auto;
  position: relative;
  padding-top: 50px;
}

.contents {
  display: flex;
  padding-bottom: 60px;
}

.left {
  width: 936px;
}

.right {
  margin-left: 12px;
}

.style-name {
  margin-top: 36px;
  width: 936px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow: -9px 0px 18px 18px rgba(219, 214, 214, 0.14);
}

.style-title {
  padding-left: 28px;
  padding-top: 28px;
}

.style-title-box {
  display: flex;
  padding-bottom: 14px;
}

.style-title-name {
  font-size: 14px;
  font-weight: 400;
  text-align: left;
  color: #999999;
  line-height: 17px;
  letter-spacing: 0px;
  margin-right: 28px;
}

.style-title-text span {
  margin-right: 28px;
  display: inline-block;
  cursor: pointer;
  margin-bottom: 10px;
}

.open {
  cursor: pointer;
}

.open span {
  display: inline-block;
}

.open-order {
  border-bottom: 1px solid #222222;
  padding-bottom: 4px;
}

.p1 {
  width: 876px;
  height: 1px;
  background: #eeeeee;
  margin: 0 auto;
  margin-top: 2px;
}

.content-show {
  position: relative;
  width: 938px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow: -9px 0px 18px 18px rgba(219, 214, 214, 0.14);
  margin-top: 12px;
  padding-top: 18px;
  padding-left: 28px;
  padding-right: 30px;
}

.page {
  position: absolute;
  bottom: 20px;
  width: 100%;
}

.page-num {
  display: flex;
  justify-content: center;
  align-items: center;
}

.content-box {
  display: flex;
  flex-wrap: wrap;
  width: 938px;
  padding-bottom: 120px;
}

.content-meg {
  width: 205px;
  margin-right: 22px;
  margin-bottom: 20px;
  cursor: pointer;
}

.content-meg .imgs {
  width: 205px;
  height: 222px;
  background: #5689fc;
  border-radius: 10px;
  overflow: hidden;
}

.content-meg .imgs img {
  width: 205px;
  height: 222px;
  border-radius: 10px;
  object-fit: cover;
}

.content-meg .num {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 300;
  text-align: left;
  color: #666666;
  line-height: 19px;
  letter-spacing: 0px;
  margin-top: 20px;
}

.content-meg .text {
  font-size: 14px;
  font-weight: 300;
  text-align: left;
  color: #222222;
  line-height: 19px;
  letter-spacing: 0px;
  margin-top: 16px;
  text-overflow: -o-ellipsis-lastline;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
}

.content-meg:nth-child(4n) {
  margin-right: 0px;
}

.none {
  text-align: center;
  margin-top: 20px;
  padding-bottom: 100px;
}

.right {
  margin-top: 36px;
}
</style>
