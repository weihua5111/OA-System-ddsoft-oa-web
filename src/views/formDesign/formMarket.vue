<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { CaretDownOutline, CaretUpOutline } from '@vicons/ionicons5';
import { getFormDesignPage } from '@/service/api/formDesign/formDesign';

defineOptions({
  name: 'FormMarket'
});

const searchOptions = ref([
  { label: 'Apples', value: 'Apples' },
  { label: 'Nails', value: 'Nails' },
  { label: 'Bananas', value: 'Bananas' },
  { label: 'Helicopters', value: 'Helicopters' }
]);

const selectedItems = ref<string[]>([]);

const category = ref([
  { lable: '全部' },
  { lable: '小编推荐' },
  { lable: '精品表单' },
  { lable: '行业表单' },
  { lable: '使用最多' },
  { lable: '最新' }
]);

const label = ref([
  { lable: '全部' },
  { lable: '通用' },
  { lable: '政府' },
  { lable: '国企' },
  { lable: '科技' },
  { lable: '制造' },
  { lable: '服务' },
  { lable: '流通' },
  { lable: '电商' },
  { lable: '文化' },
  { lable: '能源' },
  { lable: '地产' },
  { lable: '工程' }
]);

const type = ref([
  { lable: '全部' },
  { lable: '行政' },
  { lable: '人事' },
  { lable: '财务' },
  { lable: '费控' },
  { lable: '服务' },
  { lable: '市场' },
  { lable: '业务' },
  { lable: '办公' },
  { lable: '资产' },
  { lable: '工单' },
  { lable: '项目' },
  { lable: '合同' }
]);

const pay = ref([{ lable: '全部' }, { lable: '免费' }, { lable: '付费' }, { lable: '限免' }]);

const imgUrl = '/api';

const categoryIndex = ref(0);
const labelIndex = ref(0);
const typeIndex = ref(0);
const payIndex = ref(0);

const categoryList = ref<any[]>([]);
const expanded = ref(true);

const pagination = reactive({
  pageSize: 3,
  pageNo: 1,
  total: 0
});

const getData = () => {
  const params = {
    pageSize: pagination.pageSize,
    pageNo: pagination.pageNo
  };
  getFormDesignPage(params).then((res: any) => {
    if (res.code === 200) {
      categoryList.value = res.data || [];
      pagination.pageSize = res.pageSize || 3;
      pagination.pageNo = res.pageNo || 1;
      pagination.total = res.totalCount || 0;
    }
  });
};

const handlePageChange = (page: number) => {
  pagination.pageNo = page;
  getData();
};

const handleSizeChange = (pageSize: number) => {
  pagination.pageSize = pageSize;
  getData();
};

const toggleExpand = () => {
  expanded.value = !expanded.value;
};

const selectCategory = (index: number) => {
  categoryIndex.value = index;
};

const selectLabel = (index: number) => {
  labelIndex.value = index;
};

const selectType = (index: number) => {
  typeIndex.value = index;
};

const selectPay = (index: number) => {
  payIndex.value = index;
};

onMounted(() => {
  getData();
});
</script>

<template>
  <div class="form-market">
    <NCard :bordered="false">
      <template #header>
        <div class="header-content">
          <div class="header-banner" />
          <NGrid :cols="24" style="padding-top: 10px; margin-bottom: 10px">
            <NGi :span="16">
              <div class="filter-row">
                <span class="filter-label">分类：</span>
                <NSpace>
                  <NButton
                    v-for="(item, index) in category"
                    :key="index"
                    :type="categoryIndex === index ? 'primary' : 'default'"
                    size="small"
                    quaternary
                    @click="selectCategory(index)"
                  >
                    {{ item.lable }}
                  </NButton>
                </NSpace>
              </div>
            </NGi>
            <NGi :span="8">
              <div style="text-align: right">
                <NSelect
                  v-model:value="selectedItems"
                  multiple
                  filterable
                  placeholder="请输入内容"
                  :options="searchOptions"
                  style="width: 100%"
                />
              </div>
            </NGi>
          </NGrid>
          <div class="border"></div>
        </div>
      </template>

      <div v-if="expanded" class="filter-section">
        <NGrid :cols="24" class="filter-row">
          <NGi :span="24">
            <div class="filter-row">
              <span class="filter-label">标签：</span>
              <NSpace>
                <NButton
                  v-for="(item, index) in label"
                  :key="index"
                  :type="labelIndex === index ? 'primary' : 'default'"
                  size="small"
                  quaternary
                  @click="selectLabel(index)"
                >
                  {{ item.lable }}
                </NButton>
              </NSpace>
            </div>
          </NGi>
        </NGrid>
        <NGrid :cols="24" class="filter-row" style="margin-top: 10px">
          <NGi :span="24">
            <div class="filter-row">
              <span class="filter-label">类型：</span>
              <NSpace>
                <NButton
                  v-for="(item, index) in type"
                  :key="index"
                  :type="typeIndex === index ? 'primary' : 'default'"
                  size="small"
                  quaternary
                  @click="selectType(index)"
                >
                  {{ item.lable }}
                </NButton>
              </NSpace>
            </div>
          </NGi>
        </NGrid>
        <NGrid :cols="24" class="filter-row" style="margin-top: 10px">
          <NGi :span="24">
            <div class="filter-row">
              <span class="filter-label">付费：</span>
              <NSpace>
                <NButton
                  v-for="(item, index) in pay"
                  :key="index"
                  :type="payIndex === index ? 'primary' : 'default'"
                  size="small"
                  quaternary
                  @click="selectPay(index)"
                >
                  {{ item.lable }}
                </NButton>
              </NSpace>
            </div>
          </NGi>
        </NGrid>
      </div>

      <div class="border"></div>
      <div
        class="expand"
        role="button"
        tabindex="0"
        @click="toggleExpand"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span class="expand-text">
          {{ expanded ? '收起选项' : '展开选项' }}
          <NIcon :component="expanded ? CaretUpOutline : CaretDownOutline" aria-hidden="true" />
        </span>
      </div>
    </NCard>

    <NCard style="margin-top: 20px">
      <template #header>
        <div class="card-header">
          <span class="sort">排序:</span>
          <span class="rule">
            最多安装
            <NIcon :component="CaretDownOutline" aria-hidden="true" />
          </span>
        </div>
      </template>
      <template #header-extra>
        <span>共 {{ pagination.total }} 个筛选结果</span>
      </template>

      <div class="content">
        <div v-for="(item, index) in categoryList" :key="index" class="list">
          <NCard hoverable style="width: 240px; margin-bottom: 20px" content-style="padding: 12px">
            <template #cover>
              <img :src="imgUrl + item.cover" alt="" width="208px" height="312px" style="object-fit: cover" />
            </template>
            <div class="form-card-content">
              <div class="form-name">{{ item.formName }}</div>
              <div class="form-description">{{ item.description }}</div>
            </div>
          </NCard>
        </div>
      </div>

      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.pageNo"
          v-model:page-size="pagination.pageSize"
          :item-count="pagination.total"
          :page-sizes="[3, 6, 9, 12]"
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
        >
          <template #prefix="{ itemCount }">
            <span>共 {{ itemCount }} 条</span>
          </template>
        </NPagination>
      </div>
    </NCard>
  </div>
</template>

<style lang="less" scoped>
.border {
  border-bottom: 1px solid #e8e8e8;
}

.form-market {
  padding: 16px;
  background: transparent;
}

.header-content {
  padding: 0;
}

.header-banner {
  width: 100%;
  height: 120px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 8px;
  margin-bottom: 12px;
}

.filter-section {
  margin: 12px 0;
}

.filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}

.filter-label {
  flex-shrink: 0;
  width: 50px;
}

.expand {
  height: 32px;
  line-height: 32px;
  text-align: center;
  cursor: pointer;

  .expand-text {
    color: rgba(80, 80, 80, 1);
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
}

.card-header {
  .sort {
    font-size: 15px;
    color: rgba(128, 128, 128, 1);
    margin-right: 20px;
  }

  .rule {
    font-size: 15px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
}

.content {
  display: flex;
  flex-wrap: wrap;
  width: 100%;
  align-content: space-between;

  .list {
    margin-right: 64px;
  }
}

.form-card-content {
  .form-name {
    font-weight: 500;
    margin-bottom: 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .form-description {
    color: rgba(128, 128, 128, 1);
    font-size: 12px;
    width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin: 20px 8px 0 0;
}

:deep(.n-card-header) {
  padding: 0 0 12px 0;
  border-bottom: none;
}

:deep(.n-card__footer) {
  padding: 12px 0 0 0;
}
</style>
