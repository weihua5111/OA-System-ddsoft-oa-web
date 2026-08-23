/**
 * 商品管理 API 测试
 * @description 测试 modules/product.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchProductList,
  fetchProductDetail,
  saveProduct,
  deleteProduct,
  copyProduct,
  fetchProductStatistics,
  fetchPriceList,
  fetchPriceDetail,
  savePrice,
  deletePrice,
  copyPrice,
  updatePriceState,
  fetchOrderList,
  fetchOrderStatistics,
  deleteOrder,
  addToCart,
  settlementPay,
  payOrder,
  writeOffOrder,
  refundOrder,
  approveRefund,
  updateOrderPrice,
  fetchPriceLog,
  fetchTradeList,
  fetchPurchaseRecords,
  fetchProductCategoryTree,
  fetchProductCategoryList,
  fetchProductCategoryDetail,
  saveProductCategory,
  updateProductCategory,
  deleteProductCategory,
} from '@/service/api/modules/product';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchProductList - 获取产品列表', () => {
  it('应正确返回产品列表', async () => {
    const mockData = { data: [{ id: 'p1', name: '产品A' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/list`).reply(200, mockData);
    const result = await fetchProductList({ pageNum: 1, pageSize: 10 });
    expect(result.data?.data).toHaveLength(1);
    expect(result.data?.totalCount).toBe(1);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/market/product/list`).reply(200, { data: [], totalCount: 0 });
    await fetchProductList({ name: '测试产品', category: 'electronics' });
    expect(mock.history.get[0].params.name).toBe('测试产品');
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/market/product/list`).reply(200, { data: [], totalCount: 0 });
    const result = await fetchProductList({});
    expect(result.data?.data).toHaveLength(0);
  });
});

describe('fetchProductDetail - 获取产品详情', () => {
  it('应正确返回产品详情', async () => {
    const mockData = { id: 'p1', name: '产品详情', price: 99.9 };
    mock.onGet(`${BASE_URL}/market/product/p1`).reply(200, mockData);
    const result = await fetchProductDetail('p1');
    expect(result.data?.name).toBe('产品详情');
    expect(result.data?.price).toBe(99.9);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/market/product/notfound`).reply(404);
    await expect(fetchProductDetail('notfound')).rejects.toThrow();
  });
});

describe('saveProduct - 保存产品', () => {
  it('应正确保存产品', async () => {
    mock.onPost(`${BASE_URL}/market/product`).reply(200, 'new-product-id');
    const result = await saveProduct({ name: '新产品' } as any);
    expect(result.data).toBe('new-product-id');
  });

  it('应发送产品数据', async () => {
    mock.onPost(`${BASE_URL}/market/product`).reply(200, 'p-id');
    await saveProduct({ name: '测试产品', price: 50 } as any);
    expect(mock.history.post[0].data.name).toBe('测试产品');
  });
});

describe('deleteProduct - 删除产品', () => {
  it('应正确删除产品', async () => {
    mock.onDelete(`${BASE_URL}/market/product/p1`).reply(200);
    await expect(deleteProduct('p1')).resolves.toBeDefined();
  });
});

describe('copyProduct - 复制产品', () => {
  it('应正确复制产品', async () => {
    mock.onPost(`${BASE_URL}/market/product/p1/copy`).reply(200);
    await expect(copyProduct('p1')).resolves.toBeDefined();
  });
});

describe('fetchProductStatistics - 获取产品统计', () => {
  it('应正确返回统计数据', async () => {
    const mockData = { totalProducts: 50, activeProducts: 40, soldCount: 1000 };
    mock.onGet(`${BASE_URL}/community/oa/product/statistics`).reply(200, mockData);
    const result = await fetchProductStatistics();
    expect(result.data?.totalProducts).toBe(50);
  });
});

describe('fetchPriceList - 获取商品列表', () => {
  it('应正确返回商品列表', async () => {
    const mockData = { data: [{ id: 'pr1', name: '商品A', price: 100 }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/price/list`).reply(200, mockData);
    const result = await fetchPriceList({ pageNum: 1, pageSize: 10 });
    expect(result.data?.data).toHaveLength(1);
  });
});

describe('fetchPriceDetail - 获取商品详情', () => {
  it('应正确返回商品详情', async () => {
    const mockData = { id: 'pr1', name: '商品详情', price: 199 };
    mock.onGet(`${BASE_URL}/market/product/price/pr1`).reply(200, mockData);
    const result = await fetchPriceDetail('pr1');
    expect(result.data?.price).toBe(199);
  });
});

describe('savePrice - 保存商品', () => {
  it('应正确保存商品', async () => {
    mock.onPost(`${BASE_URL}/market/product/price`).reply(200, 'new-price-id');
    const result = await savePrice({ name: '新商品' } as any);
    expect(result.data).toBe('new-price-id');
  });
});

describe('deletePrice - 删除商品', () => {
  it('应正确删除商品', async () => {
    mock.onDelete(`${BASE_URL}/market/product/price/pr1`).reply(200);
    await expect(deletePrice('pr1')).resolves.toBeDefined();
  });
});

describe('copyPrice - 复制商品', () => {
  it('应正确复制商品', async () => {
    mock.onPost(`${BASE_URL}/market/product/price/pr1/copy`).reply(200);
    await expect(copyPrice('pr1')).resolves.toBeDefined();
  });
});

describe('updatePriceState - 上下线商品', () => {
  it('应正确更新商品状态', async () => {
    mock.onPut(`${BASE_URL}/market/product/price/pr1/status`).reply(200);
    await expect(updatePriceState('pr1', 1)).resolves.toBeDefined();
  });

  it('应发送状态参数', async () => {
    mock.onPut(`${BASE_URL}/market/product/price/pr1/status`).reply(200);
    await updatePriceState('pr1', 0);
    expect(mock.history.put[0].params.status).toBe(0);
  });
});

describe('fetchOrderList - 获取订单列表', () => {
  it('应正确返回订单列表', async () => {
    const mockData = { data: [{ id: 'o1', status: 'pending' }], totalCount: 1 };
    mock.onPost(`${BASE_URL}/community/oa/order/list`).reply(200, mockData);
    const result = await fetchOrderList({ pageNum: 1, pageSize: 10 });
    expect(result.data?.data).toHaveLength(1);
  });
});

describe('fetchOrderStatistics - 获取订单统计', () => {
  it('应正确返回订单统计', async () => {
    const mockData = { total: 100, pending: 20, completed: 80 };
    mock.onGet(`${BASE_URL}/market/product/order/statistics`).reply(200, mockData);
    const result = await fetchOrderStatistics();
    expect(result.data?.total).toBe(100);
  });
});

describe('deleteOrder - 删除订单', () => {
  it('应正确删除订单', async () => {
    mock.onDelete(`${BASE_URL}/market/product/order/o1`).reply(200);
    await expect(deleteOrder('o1')).resolves.toBeDefined();
  });
});

describe('addToCart - 加入购物车', () => {
  it('应正确加入购物车', async () => {
    mock.onPost(`${BASE_URL}/market/product/cart`).reply(200);
    const result = await addToCart({ priceId: 'pr1', number: 2, remark: '备注' });
    expect(result).toBeDefined();
  });

  it('应发送购物车数据', async () => {
    mock.onPost(`${BASE_URL}/market/product/cart`).reply(200);
    await addToCart({ priceId: 'pr2', specifications: '红色/L', number: 1 });
    expect(mock.history.post[0].data.priceId).toBe('pr2');
    expect(mock.history.post[0].data.number).toBe(1);
  });
});

describe('settlementPay - 合并结算', () => {
  it('应正确发起结算', async () => {
    const mockData = { payUrl: 'http://pay.example.com', orderId: 'o-settled' };
    mock.onPost(`${BASE_URL}/market/product/order/settlement`).reply(200, mockData);
    const result = await settlementPay({ cartIds: ['c1', 'c2'] } as any);
    expect(result.data?.payUrl).toBeDefined();
  });
});

describe('payOrder - 订单支付', () => {
  it('应正确发起支付', async () => {
    const mockData = { payUrl: 'http://alipay.com' };
    mock.onPost(`${BASE_URL}/market/product/order/pay`).reply(200, mockData);
    const result = await payOrder('o1', 1);
    expect(result.data?.payUrl).toBeDefined();
  });

  it('应发送订单ID和支付方式', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/pay`).reply(200, {});
    await payOrder('o2', 2);
    expect(mock.history.post[0].params.orderId).toBe('o2');
    expect(mock.history.post[0].params.payType).toBe(2);
  });
});

describe('writeOffOrder - 核销/反核销', () => {
  it('应正确核销订单', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/writeoff`).reply(200);
    const result = await writeOffOrder({ orderId: 'o1', illustrate: '已核销', type: 1 });
    expect(result).toBeDefined();
  });

  it('应发送核销数据', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/writeoff`).reply(200);
    await writeOffOrder({ orderId: 'o2', illustrate: '说明', type: 1, filePath: '/uploads/proof.pdf' });
    expect(mock.history.post[0].data.orderId).toBe('o2');
    expect(mock.history.post[0].data.type).toBe(1);
  });
});

describe('refundOrder - 申请退款', () => {
  it('应正确申请退款', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/refund`).reply(200);
    const result = await refundOrder({ orderId: 'o1', illustrate: '不想要了' });
    expect(result).toBeDefined();
  });
});

describe('approveRefund - 同意退款', () => {
  it('应正确同意退款', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/approve-refund`).reply(200);
    const result = await approveRefund({ orderId: 'o1', illustrate: '同意退款' });
    expect(result).toBeDefined();
  });
});

describe('updateOrderPrice - 修改订单价格', () => {
  it('应正确修改订单价格', async () => {
    mock.onPut(`${BASE_URL}/market/product/order/price`).reply(200);
    const result = await updateOrderPrice({ orderId: 'o1', amountMoney: 88.8, illustrate: '调价' });
    expect(result).toBeDefined();
  });
});

describe('fetchPriceLog - 获取价格修改日志', () => {
  it('应正确返回价格日志', async () => {
    const mockData = [{ id: 1, oldPrice: 100, newPrice: 90 }];
    mock.onGet(`${BASE_URL}/market/product/order/price-log`).reply(200, mockData);
    const result = await fetchPriceLog('o1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchTradeList - 获取交易流水列表', () => {
  it('应正确返回交易流水', async () => {
    const mockData = { data: [{ id: 't1', amount: 100 }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/order/trade-list`).reply(200, mockData);
    const result = await fetchTradeList({ pageNum: 1, pageSize: 20 });
    expect(result.data?.data).toHaveLength(1);
  });
});

describe('fetchPurchaseRecords - 获取购买成功记录', () => {
  it('应正确返回购买记录', async () => {
    const mockData = { data: [{ id: 'r1', productName: '产品A' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/order/purchase-records`).reply(200, mockData);
    const result = await fetchPurchaseRecords({});
    expect(result.data?.data).toHaveLength(1);
  });
});

describe('fetchProductCategoryTree - 获取产品分类树', () => {
  it('应正确返回分类树', async () => {
    const mockData = [{ id: 'c1', name: '分类A', children: [{ id: 'c2', name: '子分类' }] }];
    mock.onGet(`${BASE_URL}/market/product/category/tree`).reply(200, mockData);
    const result = await fetchProductCategoryTree();
    expect(result.data).toHaveLength(1);
    expect(result.data?.[0].children).toHaveLength(1);
  });
});

describe('fetchProductCategoryList - 获取产品分类列表', () => {
  it('应正确返回分类列表', async () => {
    const mockData = { data: [{ id: 'c1', name: '分类A' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/category/list`).reply(200, mockData);
    const result = await fetchProductCategoryList({});
    expect(result.data?.data).toHaveLength(1);
  });
});

describe('fetchProductCategoryDetail - 获取产品分类详情', () => {
  it('应正确返回分类详情', async () => {
    const mockData = { id: 'c1', name: '分类详情', parentId: null };
    mock.onGet(`${BASE_URL}/market/product/category/c1`).reply(200, mockData);
    const result = await fetchProductCategoryDetail('c1');
    expect(result.data?.name).toBe('分类详情');
  });
});

describe('saveProductCategory - 保存产品分类', () => {
  it('应正确保存分类', async () => {
    mock.onPost(`${BASE_URL}/market/product/category`).reply(200, 'new-cat-id');
    const result = await saveProductCategory({ name: '新分类' } as any);
    expect(result.data).toBe('new-cat-id');
  });
});

describe('updateProductCategory - 更新产品分类', () => {
  it('应正确更新分类', async () => {
    mock.onPut(`${BASE_URL}/market/product/category`).reply(200);
    const result = await updateProductCategory({ id: 'c1', name: '已更新' } as any);
    expect(result).toBeDefined();
  });
});

describe('deleteProductCategory - 删除产品分类', () => {
  it('应正确删除分类', async () => {
    mock.onDelete(`${BASE_URL}/market/product/category/c1`).reply(200);
    await expect(deleteProductCategory('c1')).resolves.toBeDefined();
  });
});
