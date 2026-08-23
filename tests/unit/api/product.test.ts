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
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('产品管理 - fetchProductList', () => {
  it('should return product list', async () => {
    const mockData = { data: [{ id: 'p1', name: '产品1' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/list`).reply(200, mockData);

    const result = await fetchProductList({ pageNum: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(1);
  });

  it('should filter by keyword', async () => {
    mock.onGet(`${BASE_URL}/market/product/list`).reply(200, { data: [], totalCount: 0 });
    await fetchProductList({ keyword: '手机' });
    expect(mock.history.get[0].params.keyword).toBe('手机');
  });
});

describe('fetchProductDetail - 获取产品详情', () => {
  it('should return product detail', async () => {
    const mockData = { id: 'p1', name: '产品1', price: 2999 };
    mock.onGet(`${BASE_URL}/market/product/p1`).reply(200, mockData);

    const result = await fetchProductDetail('p1');
    expect(result.data.price).toBe(2999);
  });
});

describe('saveProduct - 保存产品', () => {
  it('should save product successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product`).reply(200, 'new-product-id');

    const data = { name: '新产品', price: 1999 };
    const result = await saveProduct(data);
    expect(result.data).toBe('new-product-id');
  });
});

describe('deleteProduct - 删除产品', () => {
  it('should delete product successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/product/p1`).reply(200);

    await expect(deleteProduct('p1')).resolves.toBeDefined();
  });
});

describe('copyProduct - 复制产品', () => {
  it('should copy product successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/p1/copy`).reply(200);

    await expect(copyProduct('p1')).resolves.toBeDefined();
  });
});

describe('fetchProductStatistics - 获取产品统计', () => {
  it('should return product statistics', async () => {
    const mockData = { total: 100, online: 80, offline: 20 };
    mock.onGet(`${BASE_URL}/community/oa/product/statistics`).reply(200, mockData);

    const result = await fetchProductStatistics();
    expect(result.data.total).toBe(100);
  });
});

describe('fetchPriceList - 获取商品列表', () => {
  it('should return price list', async () => {
    const mockData = { data: [{ id: 'price-1', productName: '产品1' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/price/list`).reply(200, mockData);

    const result = await fetchPriceList();
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchPriceDetail - 获取商品详情', () => {
  it('should return price detail', async () => {
    const mockData = { id: 'price-1', price: 2999, stock: 100 };
    mock.onGet(`${BASE_URL}/market/product/price/price-1`).reply(200, mockData);

    const result = await fetchPriceDetail('price-1');
    expect(result.data.stock).toBe(100);
  });
});

describe('savePrice - 保存商品', () => {
  it('should save price successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/price`).reply(200, 'new-price-id');

    const data = { productId: 'p1', price: 2999 };
    const result = await savePrice(data);
    expect(result.data).toBe('new-price-id');
  });
});

describe('deletePrice - 删除商品', () => {
  it('should delete price successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/product/price/price-1`).reply(200);

    await expect(deletePrice('price-1')).resolves.toBeDefined();
  });
});

describe('copyPrice - 复制商品', () => {
  it('should copy price successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/price/price-1/copy`).reply(200);

    await expect(copyPrice('price-1')).resolves.toBeDefined();
  });
});

describe('updatePriceState - 上下线商品', () => {
  it('should update price state successfully', async () => {
    mock.onPut(`${BASE_URL}/market/product/price/price-1/status`).reply(200);

    await expect(updatePriceState('price-1', 1)).resolves.toBeDefined();
  });
});

describe('fetchOrderList - 获取订单列表', () => {
  it('should return order list', async () => {
    const mockData = {
      data: [{ id: 'order-1', totalAmount: 2999 }],
      totalCount: 1,
    };
    mock.onPost(`${BASE_URL}/community/oa/order/list`).reply(200, mockData);

    const result = await fetchOrderList({ pageNum: 1 });
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchOrderStatistics - 获取订单统计', () => {
  it('should return order statistics', async () => {
    const mockData = { total: 500, paid: 400, unpaid: 100 };
    mock.onGet(`${BASE_URL}/market/product/order/statistics`).reply(200, mockData);

    const result = await fetchOrderStatistics();
    expect(result.data.total).toBe(500);
  });
});

describe('deleteOrder - 删除订单', () => {
  it('should delete order successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/product/order/order-1`).reply(200);

    await expect(deleteOrder('order-1')).resolves.toBeDefined();
  });
});

describe('addToCart - 加入购物车', () => {
  it('should add to cart successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/cart`).reply(200);

    const data = { priceId: 'price-1', number: 2 };
    await expect(addToCart(data)).resolves.toBeDefined();
  });
});

describe('settlementPay - 合并结算', () => {
  it('should settlement successfully', async () => {
    const mockData = { orderId: 'order-new', payUrl: 'https://pay.example.com' };
    mock.onPost(`${BASE_URL}/market/product/order/settlement`).reply(200, mockData);

    const data = { cartIds: ['cart-1', 'cart-2'] };
    const result = await settlementPay(data);
    expect(result.data.orderId).toBe('order-new');
  });
});

describe('payOrder - 订单支付', () => {
  it('should pay order successfully', async () => {
    const mockData = { success: true, transactionId: 'tx-123' };
    mock.onPost(`${BASE_URL}/market/product/order/pay`).reply(200, mockData);

    const result = await payOrder('order-1', 1);
    expect(result.data.transactionId).toBe('tx-123');
  });
});

describe('writeOffOrder - 核销/反核销', () => {
  it('should write off successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/writeoff`).reply(200);

    const data = { orderId: 'order-1', illustrate: '已核销', type: 1 };
    await expect(writeOffOrder(data)).resolves.toBeDefined();
  });
});

describe('refundOrder - 申请退款', () => {
  it('should apply refund successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/refund`).reply(200);

    const data = { orderId: 'order-1', illustrate: '退款原因' };
    await expect(refundOrder(data)).resolves.toBeDefined();
  });
});

describe('approveRefund - 同意退款', () => {
  it('should approve refund successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/order/approve-refund`).reply(200);

    const data = { orderId: 'order-1', illustrate: '同意退款' };
    await expect(approveRefund(data)).resolves.toBeDefined();
  });
});

describe('updateOrderPrice - 修改订单价格', () => {
  it('should update price successfully', async () => {
    mock.onPut(`${BASE_URL}/market/product/order/price`).reply(200);

    const data = { orderId: 'order-1', amountMoney: 1999, illustrate: '价格调整' };
    await expect(updateOrderPrice(data)).resolves.toBeDefined();
  });
});

describe('fetchPriceLog - 获取价格修改日志', () => {
  it('should return price log', async () => {
    const mockData = [
      { oldPrice: 2999, newPrice: 2499, time: '2024-01-01' },
    ];
    mock.onGet(`${BASE_URL}/market/product/order/price-log`).reply(200, mockData);

    const result = await fetchPriceLog('order-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchTradeList - 获取交易流水列表', () => {
  it('should return trade list', async () => {
    const mockData = { data: [{ id: 'trade-1', amount: 2999 }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/order/trade-list`).reply(200, mockData);

    const result = await fetchTradeList({ pageNum: 1 });
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchPurchaseRecords - 获取购买成功记录', () => {
  it('should return purchase records', async () => {
    const mockData = { data: [{ productName: '产品1' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/order/purchase-records`).reply(200, mockData);

    const result = await fetchPurchaseRecords();
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchProductCategoryTree - 获取产品分类树', () => {
  it('should return category tree', async () => {
    const mockData = [
      { id: 1, name: '电子产品', children: [{ id: 2, name: '手机' }] },
    ];
    mock.onGet(`${BASE_URL}/market/product/category/tree`).reply(200, mockData);

    const result = await fetchProductCategoryTree();
    expect(result.data).toHaveLength(1);
    expect(result.data[0].children).toHaveLength(1);
  });
});

describe('fetchProductCategoryList - 获取产品分类列表', () => {
  it('should return category list', async () => {
    const mockData = { data: [{ id: 1, name: '分类1' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/market/product/category/list`).reply(200, mockData);

    const result = await fetchProductCategoryList();
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchProductCategoryDetail - 获取产品分类详情', () => {
  it('should return category detail', async () => {
    const mockData = { id: 1, name: '电子产品', sort: 1 };
    mock.onGet(`${BASE_URL}/market/product/category/1`).reply(200, mockData);

    const result = await fetchProductCategoryDetail('1');
    expect(result.data.sort).toBe(1);
  });
});

describe('saveProductCategory - 保存产品分类', () => {
  it('should save category successfully', async () => {
    mock.onPost(`${BASE_URL}/market/product/category`).reply(200, 'new-category-id');

    const data = { name: '新产品分类', sort: 1 };
    const result = await saveProductCategory(data);
    expect(result.data).toBe('new-category-id');
  });
});

describe('updateProductCategory - 更新产品分类', () => {
  it('should update category successfully', async () => {
    mock.onPut(`${BASE_URL}/market/product/category`).reply(200);

    const data = { id: '1', name: '已更新分类' };
    await expect(updateProductCategory(data)).resolves.toBeDefined();
  });
});

describe('deleteProductCategory - 删除产品分类', () => {
  it('should delete category successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/product/category/1`).reply(200);

    await expect(deleteProductCategory('1')).resolves.toBeDefined();
  });
});
