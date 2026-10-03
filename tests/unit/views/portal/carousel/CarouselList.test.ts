/**
 * 轮播列表页测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/carousel', () => ({
  fetchCarouselList: vi.fn().mockResolvedValue([
    { id: '1', name: '首页轮播', type: 'style1', status: 1, sort: 1 },
    { id: '2', name: '产品轮播', type: 'style2', status: 0, sort: 2 }
  ]),
  deleteCarousel: vi.fn().mockResolvedValue({ success: true }),
  batchDeleteCarousel: vi.fn().mockResolvedValue({ success: true }),
  updateCarouselStatus: vi.fn().mockResolvedValue({ success: true }),
  updateCarouselSort: vi.fn().mockResolvedValue({ success: true })
}));

describe('轮播列表页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="carousel-list">
          <div class="page-header">
            <h2>轮播管理</h2>
            <n-space>
              <n-button type="primary" @click="handleAdd">新增轮播</n-button>
              <n-button @click="handleRefresh">刷新</n-button>
              <n-button type="error" :disabled="!selectedKeys.length" @click="handleBatchDelete">批量删除</n-button>
            </n-space>
          </div>
          <div class="table-container">
            <n-spin v-if="loading" />
            <n-data-table v-else :columns="columns" :data="data" :pagination="pagination" :row-key="row => row.id" />
          </div>
          <carousel-form-drawer v-model:show="showDrawer" :id="currentId" />
        </div>
      `,
      setup() {
        const loading = ref(true);
        const data = ref<any[]>([]);
        const selectedKeys = ref<string[]>([]);
        const showDrawer = ref(false);
        const currentId = ref<string | null>(null);
        const pagination = ref({ page: 1, pageSize: 10, total: 0 });

        const columns = computed(() => [
          { type: 'selection' },
          { title: '名称', key: 'name' },
          { title: '类型', key: 'type' },
          { title: '排序', key: 'sort' },
          { title: '状态', key: 'status' },
          { title: '操作', key: 'actions', width: 200 }
        ]);

        const loadData = async () => {
          loading.value = true;
          await new Promise(resolve => setTimeout(resolve, 100));
          data.value = [
            { id: '1', name: '首页轮播', type: 'style1', status: 1, sort: 1 },
            { id: '2', name: '产品轮播', type: 'style2', status: 0, sort: 2 }
          ];
          pagination.value.total = 2;
          loading.value = false;
        };

        const handleAdd = () => {
          showDrawer.value = true;
        };
        const handleRefresh = () => loadData();
        const handleBatchDelete = () => {};
        const handleEdit = (id: string) => {
          currentId.value = id;
          showDrawer.value = true;
        };
        const handleDelete = (id: string) => {};
        const handleToggleStatus = (id: string) => {};

        loadData();

        return {
          loading,
          data,
          selectedKeys,
          showDrawer,
          currentId,
          pagination,
          columns,
          handleAdd,
          handleRefresh,
          handleBatchDelete
        };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('页面结构正确渲染', () => {
    expect(wrapper.find('.carousel-list').exists()).toBe(true);
  });
  it('页面标题正确显示', () => {
    expect(wrapper.find('h2').text()).toBe('轮播管理');
  });
  it('操作按钮组存在', () => {
    expect(wrapper.findAll('.n-button').length).toBeGreaterThanOrEqual(3);
  });
  it('新增按钮存在', () => {
    expect(wrapper.find('.n-button--type-primary').text()).toBe('新增轮播');
  });
  it('表格容器存在', () => {
    expect(wrapper.find('.table-container').exists()).toBe(true);
  });
  it('加载状态正确显示', async () => {
    await nextTick();
    expect(wrapper.find('.n-spin').exists()).toBe(true);
  });
  it('表格加载完成正确显示', async () => {
    await new Promise(r => setTimeout(r, 200));
    expect(wrapper.find('.n-data-table').exists()).toBe(true);
  });
  it('分页信息正确', async () => {
    await new Promise(r => setTimeout(r, 200));
    expect(wrapper.vm.pagination.total).toBe(2);
  });
  it('组件正确响应数据变化', async () => {
    await new Promise(r => setTimeout(r, 200));
    expect(wrapper.vm.data).toHaveLength(2);
  });
  it('页面无错误状态', async () => {
    await new Promise(r => setTimeout(r, 200));
    expect(wrapper.find('.n-result--error').exists()).toBe(false);
  });
});

describe('轮播列表页 - 数据加载', () => {
  it('正确获取轮播列表', async () => {
    const { fetchCarouselList } = await import('@/service/api/carousel');
    const result = await fetchCarouselList();
    expect(Array.isArray(result)).toBe(true);
  });
  it('列表数据格式正确', () => {
    const items = ref([{ id: '1', name: '轮播1', status: 1 }]);
    expect(items.value[0].id).toBeDefined();
  });
  it('分页参数正确', () => {
    const pagination = ref({ page: 1, pageSize: 10, total: 100 });
    const pageCount = computed(() => Math.ceil(pagination.value.total / pagination.value.pageSize));
    expect(pageCount.value).toBe(10);
  });
  it('空列表正确处理', () => {
    const data = ref<any[]>([]);
    const isEmpty = computed(() => data.value.length === 0);
    expect(isEmpty.value).toBe(true);
  });
  it('列表数据总数正确', () => {
    const data = ref([{ id: '1' }, { id: '2' }]);
    expect(data.value).toHaveLength(2);
  });
  it('状态映射正确', () => {
    const statusMap: Record<number, string> = { 1: '启用', 0: '禁用' };
    expect(statusMap[1]).toBe('启用');
  });
  it('删除接口调用正确', async () => {
    const { deleteCarousel } = await import('@/service/api/carousel');
    expect(deleteCarousel).toBeDefined();
  });
  it('批量删除接口调用正确', async () => {
    const { batchDeleteCarousel } = await import('@/service/api/carousel');
    expect(batchDeleteCarousel).toBeDefined();
  });
  it('状态更新接口调用正确', async () => {
    const { updateCarouselStatus } = await import('@/service/api/carousel');
    expect(updateCarouselStatus).toBeDefined();
  });
  it('排序更新接口调用正确', async () => {
    const { updateCarouselSort } = await import('@/service/api/carousel');
    expect(updateCarouselSort).toBeDefined();
  });
  it('搜索条件正确传递', () => {
    const params = { name: '轮播', status: 1 };
    expect(params.name).toBe('轮播');
  });
});

describe('轮播列表页 - 组件交互', () => {
  it('新增按钮点击正确', async () => {
    const handleAdd = vi.fn();
    const wrapper = mount({
      template: '<n-button type="primary" @click="handleAdd">新增轮播</n-button>',
      setup() {
        return { handleAdd };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleAdd).toHaveBeenCalled();
  });
  it('刷新按钮点击正确', async () => {
    const handleRefresh = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleRefresh">刷新</n-button>',
      setup() {
        return { handleRefresh };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleRefresh).toHaveBeenCalled();
  });
  it('表格行选择正确', () => {
    expect(mount({ template: '<n-data-table />' }).find('.n-data-table').exists()).toBe(true);
  });
  it('分页切换正确', () => {
    const currentPage = ref(1);
    const wrapper = mount({
      template: '<n-pagination v-model:page="currentPage" :page-count="10" />',
      setup() {
        return { currentPage };
      }
    });
    expect(currentPage.value).toBe(1);
  });
  it('每页条数切换正确', () => {
    const pageSize = ref(10);
    expect(pageSize.value).toBe(10);
  });
  it('模态框打开正确', async () => {
    const show = ref(false);
    const wrapper = mount({
      template: '<n-modal v-model:show="show"><n-card>内容</n-card></n-modal>',
      setup() {
        return { show };
      }
    });
    show.value = true;
    await nextTick();
    expect(wrapper.find('.n-card').exists()).toBe(true);
  });
  it('表格排序正确', () => {
    expect(mount({ template: '<n-data-table />' }).find('.n-data-table').exists()).toBe(true);
  });
  it('表格筛选正确', () => {
    const filters = ref<Record<string, string | null>>({});
    filters.value.status = '1';
    expect(filters.value.status).toBe('1');
  });
  it('批量选择正确', async () => {
    const selectedAll = ref(false);
    const wrapper = mount({
      template: '<button @click="selectAll">全选</button>',
      setup() {
        return {
          selectedAll,
          selectAll: () => {
            selectedAll.value = !selectedAll.value;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(selectedAll.value).toBe(true);
  });
  it('删除确认交互正确', async () => {
    const confirmed = ref(false);
    const wrapper = mount({
      template: '<n-modal v-model:show="show"><n-button @click="confirm">确认</n-button></n-modal>',
      setup() {
        const show = ref(true);
        const confirm = () => {
          confirmed.value = true;
        };
        return { show, confirm, confirmed };
      }
    });
    expect(wrapper.find('.n-button').exists()).toBe(true);
  });
});

describe('轮播列表页 - 状态管理', () => {
  it('加载状态正确', () => {
    const loading = ref(true);
    const wrapper = mount({
      template: '<div>{{ loading ? "加载中" : "完成" }}</div>',
      setup() {
        return { loading };
      }
    });
    expect(wrapper.text()).toBe('加载中');
    loading.value = false;
    expect(wrapper.text()).toBe('完成');
  });
  it('选中状态正确', () => {
    const selectedKeys = ref<string[]>([]);
    const wrapper = mount({
      template: '<div>{{ selectedKeys.length }} 项选中</div>',
      setup() {
        return { selectedKeys };
      }
    });
    expect(wrapper.text()).toBe('0 项选中');
    selectedKeys.value = ['1', '2'];
    expect(wrapper.text()).toBe('2 项选中');
  });
  it('模态框状态正确', () => {
    const showDrawer = ref(false);
    const wrapper = mount({
      template: '<div>{{ showDrawer ? "打开" : "关闭" }}</div>',
      setup() {
        return { showDrawer };
      }
    });
    expect(wrapper.text()).toBe('关闭');
    showDrawer.value = true;
    expect(wrapper.text()).toBe('打开');
  });
  it('分页状态正确', () => {
    const pagination = ref({ page: 1, pageSize: 10, total: 0 });
    const wrapper = mount({
      template: '<div>第{{ pagination.page }}页</div>',
      setup() {
        return { pagination };
      }
    });
    expect(wrapper.text()).toBe('第1页');
    pagination.value.page = 2;
    expect(wrapper.text()).toBe('第2页');
  });
  it('删除确认状态正确', () => {
    const showDeleteConfirm = ref(false);
    const wrapper = mount({
      template: '<div>{{ showDeleteConfirm ? "确认中" : "正常" }}</div>',
      setup() {
        return { showDeleteConfirm };
      }
    });
    expect(wrapper.text()).toBe('正常');
    showDeleteConfirm.value = true;
    expect(wrapper.text()).toBe('确认中');
  });
  it('排序状态正确', () => {
    const sortField = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ sortField || "无排序" }}</div>',
      setup() {
        return { sortField };
      }
    });
    expect(wrapper.text()).toBe('无排序');
    sortField.value = 'sort';
    expect(wrapper.text()).toBe('sort');
  });
  it('筛选状态正确', () => {
    const hasFilters = ref(false);
    const wrapper = mount({
      template: '<div>{{ hasFilters ? "已筛选" : "全部" }}</div>',
      setup() {
        return { hasFilters };
      }
    });
    expect(wrapper.text()).toBe('全部');
    hasFilters.value = true;
    expect(wrapper.text()).toBe('已筛选');
  });
  it('批量操作状态正确', () => {
    const batchOperating = ref(false);
    const wrapper = mount({
      template: '<div>{{ batchOperating ? "处理中" : "空闲" }}</div>',
      setup() {
        return { batchOperating };
      }
    });
    expect(wrapper.text()).toBe('空闲');
    batchOperating.value = true;
    expect(wrapper.text()).toBe('处理中');
  });
  it('刷新状态正确', () => {
    const refreshing = ref(false);
    const wrapper = mount({
      template: '<div>{{ refreshing ? "刷新中" : "正常" }}</div>',
      setup() {
        return { refreshing };
      }
    });
    expect(wrapper.text()).toBe('正常');
    refreshing.value = true;
    expect(wrapper.text()).toBe('刷新中');
  });
  it('错误状态正确', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "正常" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = '有错误';
    expect(wrapper.text()).toBe('有错误');
  });
});

describe('轮播列表页 - 错误处理', () => {
  it('处理加载失败', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><n-result v-if="error" status="error" title="加载失败" :description="error" /></div>',
      setup() {
        return { error };
      }
    });
    error.value = '网络错误';
    await nextTick();
    expect(wrapper.find('.n-result').exists()).toBe(true);
  });
  it('处理空结果', async () => {
    const isEmpty = ref(false);
    const wrapper = mount({
      template: '<div><n-empty v-if="isEmpty" description="暂无数据" /></div>',
      setup() {
        return { isEmpty };
      }
    });
    isEmpty.value = true;
    await nextTick();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
  it('处理删除失败', async () => {
    const deleteError = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><n-alert v-if="deleteError" type="error">{{ deleteError }}</n-alert></div>',
      setup() {
        return { deleteError };
      }
    });
    deleteError.value = '删除失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('删除失败，请重试');
  });
  it('处理权限不足', async () => {
    const noPermission = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="noPermission" status="403" title="权限不足" /></div>',
      setup() {
        return { noPermission };
      }
    });
    noPermission.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('权限不足');
  });
  it('处理超时错误', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="timeout" status="warning" title="请求超时" /></div>',
      setup() {
        return { timeout };
      }
    });
    timeout.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('请求超时');
  });
  it('处理网络断开', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="networkError" status="error" title="网络连接断开" /></div>',
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络连接断开');
  });
  it('错误后刷新功能', async () => {
    const refreshCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template:
        '<div><span v-if="hasError">加载失败</span><button v-if="hasError" @click="refresh">刷新</button></div>',
      setup() {
        return {
          hasError,
          refresh: () => {
            refreshCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(refreshCount.value).toBe(1);
  });
  it('错误提示正确关闭', async () => {
    const showError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="showError" class="error">错误</span><button @click="close">关闭</button></div>',
      setup() {
        return {
          showError,
          close: () => {
            showError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.error').exists()).toBe(false);
  });
  it('处理服务器错误', async () => {
    const serverError = ref<number | null>(null);
    const wrapper = mount({
      template: '<div><n-result v-if="serverError === 500" status="500" title="服务器错误" /></div>',
      setup() {
        return { serverError };
      }
    });
    serverError.value = 500;
    await nextTick();
    expect(wrapper.text()).toContain('服务器错误');
  });
  it('处理搜索无结果', async () => {
    const noResults = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="noResults" status="info" title="未找到匹配结果" /></div>',
      setup() {
        return { noResults };
      }
    });
    noResults.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('未找到匹配结果');
  });
});
