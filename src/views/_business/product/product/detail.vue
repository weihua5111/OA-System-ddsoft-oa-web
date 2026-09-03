<template>
  <div class="product-detail-container" :style="{ height: containerHeight + 'px' }">
    <div class="product-main">
      <!-- 产品标题 -->
      <div class="product-header" v-if="productData.productName">
        <h1 class="product-title">{{ productData.productName }}</h1>
        <div class="product-actions" v-if="productData.customerServiceId">
          <n-avatar :size="32" :src="userInfo.photo" />
          <span class="customer-name">{{ userInfo.name }}</span>
          <n-tooltip trigger="hover">
            <template #trigger>
              <n-icon size="20" class="action-icon" aria-hidden="true"><phone-portrait-icon /></n-icon>
            </template>
            {{ userInfo.phone }}
          </n-tooltip>
          <n-icon size="20" class="action-icon" @click="goToChat" aria-hidden="true"><chatbox-icon /></n-icon>
        </div>
      </div>

      <!-- 产品轮播图 + 简介 -->
      <div class="product-introduce" v-if="productData.introImages?.length || productData.des">
        <div class="carousel-wrapper" v-if="productData.introImages?.length">
          <n-carousel :interval="4000" autoplay show-arrow>
            <div class="carousel-img" v-for="(img, idx) in productData.introImages" :key="idx">
              <img :src="img" alt="" @click="previewImages = [img]" />
            </div>
            <template #arrow="{ prev, next }">
              <div class="custom-arrow" @click="prev" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <n-icon aria-hidden="true"><chevron-back-icon /></n-icon>
              </div>
              <div class="custom-arrow" @click="next" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <n-icon aria-hidden="true"><chevron-forward-icon /></n-icon>
              </div>
            </template>
          </n-carousel>
        </div>
        <div class="product-desc" v-if="productData.des" v-html="productData.des"></div>
      </div>

      <!-- 版本卡片 -->
      <div class="version-cards" v-if="versionList.length > 0">
        <div
          v-for="(item, index) in versionList"
          :key="index"
          class="version-card"
          :class="{ recommended: item.recommend }"
        >
          <div class="recommend-badge" v-if="item.recommend">推荐</div>
          <div class="version-actions" v-if="item.url">
            <n-button text @click="viewDetail(item.url)">查看详情 <n-icon aria-hidden="true"><arrow-down-icon /></n-icon></n-button>
          </div>
          <div class="version-name">{{ item.name }}</div>
          <div class="version-comment">{{ item.comment }}</div>
          <div class="version-price" :style="{ color: item.priceColor }" v-if="item.referencePrice">
            <span class="price-symbol">¥</span>
            <span class="price-value">{{ item.referencePrice }}</span>
          </div>
          <div class="version-buttons">
            <n-button v-for="btn in item.btnList" :key="btn.name" @click="goToUrl(btn.url)" style="width: 100%">{{ btn.name }}</n-button>
          </div>
          <div class="version-copywriting" v-if="item.copywriting">{{ item.copywriting }}</div>
          <div class="version-images" v-if="item.imgList?.length">
            <img v-for="(img, idx) in item.imgList" :key="idx" :src="img" alt="" />
          </div>
        </div>
      </div>

      <!-- 版本对比配置表 + 说明iframe -->
      <n-tabs v-if="productData.url || tableData.length > 0" type="line" class="detail-tabs">
        <n-tab-pane name="config" tab="配置对比表" v-if="tableData.length > 0">
          <div class="table-toolbar">
            <n-input v-model:value="filterName" placeholder="搜索功能项..." clearable style="width: 260px" />
            <n-space>
              <n-checkbox @update:checked="handleHideSame">隐藏相同项</n-checkbox>
              <n-button @click="printTable">打印</n-button>
              <n-button @click="exportTable">导出</n-button>
            </n-space>
          </div>
          <vxe-table
            ref="xGridRef"
            border
            resizable
            show-overflow
            :data="filteredTableData"
            :column-config="{ resizable: true }"
            :scroll-y="{ enabled: false }"
            :height="tableHeight"
            :merge-cells="mergeCells"
            :span-method="mergeRowMethod"
          >
            <vxe-column field="title" title="模块" width="150" />
            <vxe-column field="name" title="功能项" width="200">
              <template #default="{ row }">
                <span v-html="row.name"></span>
                <n-tooltip trigger="hover" v-if="row.tip">
                  <template #trigger>
                    <n-icon size="14" aria-hidden="true"><information-circle-icon /></n-icon>
                  </template>
                  {{ row.tip }}
                </n-tooltip>
              </template>
            </vxe-column>
            <vxe-column
              v-for="col in versionColumns"
              :key="col.field"
              :field="col.field"
              :title="col.title"
              :width="col.width"
            >
              <template #default="{ row }">
                <span v-if="row[col.field] === 'X'" style="color: #d03050; font-weight: 700; font-size: 18px">✗</span>
                <span v-else-if="row[col.field] === '√'" style="color: #18a058; font-weight: 700; font-size: 18px">✓</span>
                <span v-else>{{ row[col.field] }}</span>
              </template>
            </vxe-column>
          </vxe-table>
        </n-tab-pane>
        <n-tab-pane name="intro" tab="说明介绍" v-if="productData.url">
          <iframe
            :src="productData.url"
            frameborder="0"
            allowtransparency="true"
            :style="{ height: iframeHeight + 'px', width: '100%', background: '#fff' }"
          ></iframe>
        </n-tab-pane>
      </n-tabs>
    </div>

    <!-- 图片预览 -->
    <n-modal v-model:show="previewVisible" preset="card" title="图片预览" style="width: 900px">
      <img :src="previewImg" style="width: 100%; border-radius: 8px" alt="" />
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  NCarousel, NIcon, NAvatar, NTooltip, NButton, NTabs, NTabPane,
  NInput, NSpace, NCheckbox, NModal, useMessage
} from 'naive-ui';
;
import { fetchProductDetail } from '@/service/api/modules/product';
import type { ProductDetail } from '@/types/api/product';

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);
const productData = ref<ProductDetail>({});
const userInfo = ref<any>({});
const versionList = ref<any[]>([]);
const tableData = ref<any[]>([]);
const versionColumns = ref<any[]>([]);
const mergeCells = ref<any[]>([]);
const filterName = ref('');
const hideSame = ref(false);
const containerHeight = ref(800);
const tableHeight = ref(600);
const iframeHeight = ref(800);
const previewVisible = ref(false);
const previewImg = ref('');
const previewImages = ref<string[]>([]);

onMounted(() => {
  const id = route.params.id as string || route.query.id as string;
  if (id) {
    loadDetail(id);
  }
  containerHeight.value = window.innerHeight - 80;
  tableHeight.value = window.innerHeight - 200;
});

const loadDetail = async (id: string) => {
  loading.value = true;
  try {
    const res = await fetchProductDetail(id);
    if (res) {
      productData.value = res;
      if (res.customerServiceId) {
        // loadCustomerInfo(res.customerServiceId);
      }
      // 解析版本列表
      if (res.versionDifferences) {
        try {
          versionList.value = JSON.parse(res.versionDifferences);
          versionList.value.forEach((v: any) => {
            if (v.introduction) {
              v.imgList = v.introduction.split(',');
            }
          });
        } catch {
          versionList.value = [];
        }
      }
    }
  } catch {
    message.error('加载产品详情失败');
  } finally {
    loading.value = false;
  }
};

// 加载配置对比表
const loadVersionConfig = async (id: string, type: number = 1) => {
  // type 1=全部, 2=隐藏相同项
  // const res = await fetchVersionConfig(id, type);
  // if (res?.data) {
  //   tableData.value = res.data;
  // }
};

const loadVersionColumns = async (id: string) => {
  // const res = await fetchVersionColumns(id);
  // if (res?.data) {
  //   versionColumns.value = res.data.map((col: any) => ({
  //     field: col.field,
  //     title: col.title,
  //     width: 150
  //   }));
  // }
};

// 过滤表格数据
const filteredTableData = computed(() => {
  if (!filterName.value) return tableData.value;
  const keyword = filterName.value.toLowerCase();
  return tableData.value.filter(row =>
    row.name?.toLowerCase().includes(keyword) ||
    row.title?.toLowerCase().includes(keyword)
  );
});

// 隐藏相同项
const handleHideSame = (checked: boolean) => {
  hideSame.value = checked;
  const id = route.params.id as string || route.query.id as string;
  if (id) {
    loadVersionConfig(id, checked ? 2 : 1);
  }
};

// 打印
const printTable = () => {
  const grid = document.querySelector('.vxe-table');
  if (grid) {
    const newWin = window.open('', '', 'width=1200,height=800');
    if (newWin) {
      newWin.document.write('<html><head><title>打印</title>');
      newWin.document.write('<style>table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:8px}</style>');
      newWin.document.write('</head><body>');
      newWin.document.write(grid.innerHTML);
      newWin.document.write('</body></html>');
      newWin.document.close();
      newWin.print();
    }
  }
};

// 导出
const exportTable = () => {
  const headers = ['模块', '功能项', ...versionColumns.value.map(c => c.title)];
  const rows = filteredTableData.value.map(row => [
    row.title, row.name, ...versionColumns.value.map(c => row[c.field] || '')
  ]);
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `产品配置对比_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

// 查看详情URL
const viewDetail = (url: string) => {
  if (url) window.open(url, '_blank');
};

// 跳转到URL（支持内部聊天）
const goToUrl = (url: string) => {
  if (!url) return;
  const str = url.split('=');
  if (str[0] === 'showIm') {
    message.info('发起聊天功能（需集成IM模块）');
  } else {
    window.open(url, '_blank');
  }
};

// 发起聊天
const goToChat = () => {
  message.info('发起聊天功能（需集成IM模块）');
};

// 合并行方法（按模块分组合并）
const mergeRowMethod = ({ row, rowIndex, column, visibleData }: any) => {
  const fields = ['title'];
  if (!fields.includes(column.property)) return;
  const cellValue = row[column.property];
  const prevRow = visibleData[rowIndex - 1];
  const nextRow = visibleData[rowIndex + 1];
  if (prevRow && prevRow[column.property] === cellValue) {
    return { rowspan: 0, colspan: 0 };
  }
  let count = 1;
  let current = nextRow;
  while (current && current[column.property] === cellValue) {
    count++;
    current = visibleData[rowIndex + count];
  }
  if (count > 1) {
    return { rowspan: count, colspan: 1 };
  }
};
</script>

<style scoped>
.product-detail-container {
  padding: 20px;
  max-width: 1440px;
  margin: 0 auto;
  overflow-y: auto;
}

.product-main {
  width: 100%;
}

.product-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding: 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.product-title {
  font-size: 32px;
  font-weight: 700;
  color: #333;
  margin: 0;
}

.product-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.customer-name {
  font-weight: 500;
  color: #333;
}

.action-icon {
  cursor: pointer;
  color: #666;
  transition: color 0.3s;
}

.action-icon:hover {
  color: #2080f0;
}

.product-introduce {
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
  min-height: 400px;
}

.carousel-wrapper {
  flex: 0 0 65%;
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
}

.carousel-img {
  height: 400px;
  cursor: pointer;
}

.carousel-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 12px;
}

.custom-arrow {
  width: 40px;
  height: 40px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 20px;
  cursor: pointer;
  transition: background 0.3s;
}

.custom-arrow:hover {
  background: rgba(0, 0, 0, 0.5);
}

.product-desc {
  flex: 1;
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 12px;
  overflow-y: auto;
}

.version-cards {
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.version-card {
  flex: 1;
  min-width: 200px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  text-align: center;
  position: relative;
  border: 1px solid #f0f0f0;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.version-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.version-card.recommended {
  border-color: #2080f0;
  box-shadow: 0 0 0 2px rgba(32, 128, 240, 0.2);
}

.recommend-badge {
  position: absolute;
  top: 0;
  left: 0;
  background: linear-gradient(135deg, #2080f0, #18a058);
  color: #fff;
  padding: 2px 12px;
  border-radius: 12px 0 12px 0;
  font-size: 12px;
  font-weight: 600;
}

.version-actions {
  text-align: right;
  height: 24px;
}

.version-name {
  font-size: 24px;
  font-weight: 700;
  color: #333;
  margin: 8px 0;
}

.version-comment {
  margin: 12px 0;
  color: #666;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  min-height: 60px;
}

.version-price {
  margin: 12px 0;
}

.price-symbol {
  font-size: 16px;
  font-weight: 600;
}

.price-value {
  font-size: 28px;
  font-weight: 700;
}

.version-buttons {
  margin: 12px 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.version-copywriting {
  margin-top: 12px;
  color: #e0496b;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  min-height: 54px;
}

.version-images {
  margin-top: 12px;
}

.version-images img {
  width: 100%;
  border-radius: 8px;
  margin-bottom: 8px;
}

.detail-tabs {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px;
}

.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  gap: 16px;
}
</style>
