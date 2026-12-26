<script setup lang="ts">
/**
 * 简历列表组件
 * @author chenweihua
 */
import { h, onMounted, reactive, ref } from 'vue';
import type { VNode } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NPagination,
  NPopconfirm,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useI18n } from 'vue-i18n';
import type { Resume, ResumeQuery } from '@/service/api/recruit';
import { fetchCancelApply, fetchDeleteResume, fetchMyResumeList, fetchResumeList } from '@/service/api/recruit';
import { useLoading } from '@/hooks';
import { getLocale } from '@/utils/format';
import { SvgIcon } from '@/components/common';

defineOptions({ name: 'ResumeList' });

/**
 * 历史 R 信封视图模型：flat 请求层运行时成功 resolve { data, error, response }，
 * 旧代码仍按 res.code/res.data.list 读取；仅在 await 边界做类型收敛，不改变访问路径。
 */
type LegacyEnvelope<T = any> = {
  code?: number;
  msg?: string;
  data?: T;
  rows?: any[];
  total?: number;
  totalCount?: number;
};

const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();

/** 列表数据 */
const dataList = ref<Resume[]>([]);

/** 总数 */
const total = ref(0);

/** 当前页 */
const page = ref(1);

/** 每页条数 */
const pageSize = ref(10);

/** 加载状态 */
const { loading, startLoading, endLoading } = useLoading();

/** 是否为我的投递列表 */
const isMyList = ref(false);

/** 查询参数 */
const queryParams = reactive<ResumeQuery>({});

/** 列配置 */
const columns: DataTableColumns<Resume> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (row, index) => {
      return String((page.value - 1) * pageSize.value + index + 1);
    }
  },
  {
    title: '姓名',
    key: 'name',
    width: 100
  },
  {
    title: '联系电话',
    key: 'phone',
    width: 120
  },
  {
    title: '应聘岗位',
    key: 'targetPostName',
    width: 150,
    ellipsis: {
      tooltip: true
    }
  },
  {
    title: '最高学历',
    key: 'education',
    width: 100,
    render: row => {
      return getEducationText(row.education);
    }
  },
  {
    title: '工作年限',
    key: 'workYears',
    width: 100,
    render: row => {
      return getWorkYearsText(row.workYears);
    }
  },
  {
    title: '投递时间',
    key: 'applyTime',
    width: 180,
    render: row => {
      return formatDate(row.applyTime);
    }
  },
  {
    title: '审核状态',
    key: 'auditStatus',
    width: 100,
    render: row => {
      return getStatusTag(row.auditStatus);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: (row: Resume) => {
      const actionBtns: VNode[] = [];

      // 查看详情按钮
      actionBtns.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleView(row)
          },
          { default: () => '查看' }
        )
      );

      // 取消投递按钮（仅我的投递列表显示）
      if (isMyList.value && row.auditStatus === '0') {
        actionBtns.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleCancel(row)
            },
            {
              default: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'error',
                    text: true,
                    class: 'ml-2'
                  },
                  { default: () => '取消投递' }
                )
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actionBtns });
    }
  }
];

/** 获取学历文本 */
function getEducationText(value?: string): string {
  const map: Record<string, string> = {
    '1': '初中及以下',
    '2': '高中/中专',
    '3': '大专',
    '4': '本科',
    '5': '硕士',
    '6': '博士'
  };
  return value ? map[value] || value : '-';
}

/** 获取工作年限文本 */
function getWorkYearsText(value?: number | string): string {
  if (value === 0 || value === '0') return '应届毕业生';
  if (!value) return '-';
  const val = Number(value);
  if (val < 1) return '1年以下';
  if (val < 3) return '1-3年';
  if (val < 5) return '3-5年';
  if (val < 10) return '5-10年';
  return '10年以上';
}

/** 获取审核状态标签 */
function getStatusTag(status?: number | string) {
  const statusConfig: Record<string, { type: 'success' | 'warning' | 'error' | 'info'; text: string }> = {
    '0': { type: 'warning', text: '待审核' },
    '1': { type: 'success', text: '已通过' },
    '2': { type: 'error', text: '未通过' }
  };
  const config = statusConfig[String(status)] || { type: 'info', text: '未知' };
  return h(NTag, { type: config.type, size: 'small' }, { default: () => config.text });
}

/** 加载列表数据 */
async function loadData() {
  startLoading();
  try {
    const params: ResumeQuery = {
      pageNum: page.value,
      pageSize: pageSize.value,
      ...queryParams
    };

    const res = (isMyList.value ? await fetchMyResumeList(params) : await fetchResumeList(
      params
    )) as unknown as LegacyEnvelope<{
      list?: Resume[];
      rows?: Resume[];
      total?: number;
      totalCount?: number;
    }>;

    if (res.code === 200 && res.data) {
      dataList.value = res.data.list || res.data.rows || [];
      total.value = res.data.total || res.data.totalCount || 0;
    }
  } catch (error) {
    console.error('加载简历列表失败:', error);
  } finally {
    endLoading();
  }
}

/** 查看详情 */
function handleView(row: Resume) {
  message.info('查看简历详情功能开发中');
}

/** 取消投递 */
async function handleCancel(row: Resume) {
  try {
    const res = (await fetchCancelApply(row.id)) as unknown as LegacyEnvelope;
    if (res.code === 200) {
      message.success('取消投递成功');
      loadData();
    } else {
      message.error(res.msg || '取消投递失败');
    }
  } catch (error) {
    console.error('取消投递失败:', error);
    message.error('取消投递失败');
  }
}

/** 分页变化 */
function handlePageChange(newPage: number) {
  page.value = newPage;
  loadData();
}

/** 每页条数变化 */
function handlePageSizeChange(newSize: number) {
  pageSize.value = newSize;
  page.value = 1;
  loadData();
}

/** 刷新列表 */
function refresh() {
  loadData();
}

/** 设置为我的投递列表 */
function setMyList(value: boolean) {
  isMyList.value = value;
}

/** 格式化日期 */
function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleString(getLocale());
}

// 暴露方法和属性
defineExpose({
  refresh,
  setMyList,
  loadData
});

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="resume-list">
    <NCard :bordered="false">
      <div v-if="dataList.length === 0 && !loading" class="py-12">
        <NEmpty :description="t('recruit.noResume')" />
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="dataList"
        :loading="loading"
        :scroll-x="1000"
        :pagination="false"
        striped
      />
      <div v-if="total > 0" class="mt-4 flex justify-end">
        <NPagination
          v-model:page="page"
          v-model:page-size="pageSize"
          :page-count="Math.ceil(total / pageSize)"
          :total="total"
          show-size-picker
          :page-sizes="[10, 20, 50]"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
/* 自定义样式 */
</style>
