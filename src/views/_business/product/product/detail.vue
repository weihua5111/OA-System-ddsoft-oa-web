<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCarousel,
  NCheckbox,
  NIcon,
  NInput,
  NModal,
  NSpace,
  NTabPane,
  NTabs,
  NTooltip,
  useMessage
} from 'naive-ui';
import { fetchProductDetail } from '@/service/api/modules/product';
import type { ProductDetail } from '@/types/api/product';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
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
  const id = (route.params.id as string) || (route.query.id as string);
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
      // 历史代码直接把 flat 响应对象当 ProductDetail 使用（flat 信封下字段可能缺失，属存量缺陷）；仅做类型收敛，访问路径不变
      const detail = res as unknown as ProductDetail & {
        customerServiceId?: string | number;
        versionDifferences?: string;
      };
      productData.value = detail;
      if (detail.customerServiceId) {
        // loadCustomerInfo(detail.customerServiceId);
      }
      // 解析版本列表
      if (detail.versionDifferences) {
        try {
          versionList.value = JSON.parse(detail.versionDifferences);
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
  return tableData.value.filter(
    row => row.name?.toLowerCase().includes(keyword) || row.title?.toLowerCase().includes(keyword)
  );
});

// 隐藏相同项
const handleHideSame = (checked: boolean) => {
  hideSame.value = checked;
  const id = (route.params.id as string) || (route.query.id as string);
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
      newWin.document.write(
        '<style>table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:8px}</style>'
      );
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
    row.title,
    row.name,
    ...versionColumns.value.map(c => row[c.field] || '')
  ]);
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv' });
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

<template>
  <div class="product-detail-container" :style="{ height: containerHeight + 'px' }">
    <div class="product-main">
      <!-- 产品标题 -->
      <div v-if="productData.productName" class="product-header">
        <h1 class="product-title">{{ productData.productName }}</h1>
        <div v-if="productData.customerServiceId" class="product-actions">
          <NAvatar :size="32" :src="userInfo.photo" />
          <span class="customer-name">{{ userInfo.name }}</span>
          <NTooltip trigger="hover">
            <template #trigger>
              <NIcon size="20" class="action-icon" aria-hidden="true"><PhonePortraitIcon /></NIcon>
            </template>
            {{ userInfo.phone }}
          </NTooltip>
          <NIcon size="20" class="action-icon" aria-hidden="true" @click="goToChat"><ChatboxIcon /></NIcon>
        </div>
      </div>

      <!-- 产品轮播图 + 简介 -->
      <div v-if="productData.introImages?.length || productData.des" class="product-introduce">
        <div v-if="productData.introImages?.length" class="carousel-wrapper">
          <NCarousel :interval="4000" autoplay show-arrow>
            <div v-for="(img, idx) in productData.introImages" :key="idx" class="carousel-img">
              <img :src="img" alt="" @click="previewImages = [img]" />
            </div>
            <template #arrow="{ prev, next }">
              <div
                class="custom-arrow"
                role="button"
                tabindex="0"
                @click="prev"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NIcon aria-hidden="true"><ChevronBackIcon /></NIcon>
              </div>
              <div
                class="custom-arrow"
                role="button"
                tabindex="0"
                @click="next"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NIcon aria-hidden="true"><ChevronForwardIcon /></NIcon>
              </div>
            </template>
          </NCarousel>
        </div>
        <div v-if="productData.des" class="product-desc" v-html="sanitizeRichTextHtml(productData.des)"></div>
      </div>

      <!-- 版本卡片 -->
      <div v-if="versionList.length > 0" class="version-cards">
        <div
          v-for="(item, index) in versionList"
          :key="index"
          class="version-card"
          :class="{ recommended: item.recommend }"
        >
          <div v-if="item.recommend" class="recommend-badge">推荐</div>
          <div v-if="item.url" class="version-actions">
            <NButton text @click="viewDetail(item.url)">
              查看详情
              <NIcon aria-hidden="true"><ArrowDownIcon /></NIcon>
            </NButton>
          </div>
          <div class="version-name">{{ item.name }}</div>
          <div class="version-comment">{{ item.comment }}</div>
          <div v-if="item.referencePrice" class="version-price" :style="{ color: item.priceColor }">
            <span class="price-symbol">¥</span>
            <span class="price-value">{{ item.referencePrice }}</span>
          </div>
          <div class="version-buttons">
            <NButton v-for="btn in item.btnList" :key="btn.name" style="width: 100%" @click="goToUrl(btn.url)">
              {{ btn.name }}
            </NButton>
          </div>
          <div v-if="item.copywriting" class="version-copywriting">{{ item.copywriting }}</div>
          <div v-if="item.imgList?.length" class="version-images">
            <img v-for="(img, idx) in item.imgList" :key="idx" :src="img" alt="" />
          </div>
        </div>
      </div>

      <!-- 版本对比配置表 + 说明iframe -->
      <NTabs v-if="productData.url || tableData.length > 0" type="line" class="detail-tabs">
        <NTabPane v-if="tableData.length > 0" name="config" tab="配置对比表">
          <div class="table-toolbar">
            <NInput v-model:value="filterName" placeholder="搜索功能项..." clearable style="width: 260px" />
            <NSpace>
              <NCheckbox @update:checked="handleHideSame">隐藏相同项</NCheckbox>
              <NButton @click="printTable">打印</NButton>
              <NButton @click="exportTable">导出</NButton>
            </NSpace>
          </div>
          <VxeTable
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
            <VxeColumn field="title" title="模块" width="150" />
            <VxeColumn field="name" title="功能项" width="200">
              <template #default="{ row }">
                <span v-html="sanitizeRichTextHtml(row.name)"></span>
                <NTooltip v-if="row.tip" trigger="hover">
                  <template #trigger>
                    <NIcon size="14" aria-hidden="true"><InformationCircleIcon /></NIcon>
                  </template>
                  {{ row.tip }}
                </NTooltip>
              </template>
            </VxeColumn>
            <VxeColumn
              v-for="col in versionColumns"
              :key="col.field"
              :field="col.field"
              :title="col.title"
              :width="col.width"
            >
              <template #default="{ row }">
                <span v-if="row[col.field] === 'X'" style="color: #d03050; font-weight: 700; font-size: 18px">✗</span>
                <span v-else-if="row[col.field] === '√'" style="color: #18a058; font-weight: 700; font-size: 18px">
                  ✓
                </span>
                <span v-else>{{ row[col.field] }}</span>
              </template>
            </VxeColumn>
          </VxeTable>
        </NTabPane>
        <NTabPane v-if="productData.url" name="intro" tab="说明介绍">
          <iframe
            :src="productData.url"
            frameborder="0"
            allowtransparency="true"
            :style="{ height: iframeHeight + 'px', width: '100%', background: '#fff' }"
          ></iframe>
        </NTabPane>
      </NTabs>
    </div>

    <!-- 图片预览 -->
    <NModal v-model:show="previewVisible" preset="card" title="图片预览" style="width: 900px">
      <img :src="previewImg" style="width: 100%; border-radius: 8px" alt="" />
    </NModal>
  </div>
</template>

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
  color: var(--text-1);
  margin: 0;
}

.product-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.customer-name {
  font-weight: 500;
  color: var(--text-1);
}

.action-icon {
  cursor: pointer;
  color: var(--text-2);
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
  border: 1px solid var(--line-color);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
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
  color: var(--text-1);
  margin: 8px 0;
}

.version-comment {
  margin: 12px 0;
  color: var(--text-2);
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
