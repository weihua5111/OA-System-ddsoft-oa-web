/**
 * 商品管理类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  ProductItem,
  ProductDetail,
  ProductVersion,
  ProductButton,
  ProductQuery,
  ProductSaveParams,
  PriceItem,
  PriceDetail,
  UserPriceLevel,
  ProductSpec,
  ProductCopywriting,
  PriceQuery,
  PriceSaveParams,
  ORDER_STATE,
  OrderItem,
  WriteOffItem,
  RefundItem,
  OrderQuery,
  OrderStatistics,
  SettlementParams,
  PayResult,
  PriceLogItem,
  TradeItem,
  ProductStatistics,
  ProductCategory,
  ProductCategoryQuery,
  ProductCategorySaveParams,
} from '@/types/api/product';

describe('product.ts 类型定义测试', () => {
  describe('ProductItem 产品列表项', () => {
    it('应该允许创建完整的产品项', () => {
      const product: ProductItem = {
        id: 'P001',
        productName: 'FlowEngine企业版',
        version: 'v2.0',
        url: 'https://flowengine.example.com',
        des: '企业级工作流引擎',
        createBy: 'admin',
        companyName: 'FlowEngine Inc.',
        createDate: '2026-01-01',
        updateTime: '2026-04-01',
      };

      expect(product.productName).toBe('FlowEngine企业版');
      expect(product.version).toBe('v2.0');
    });
  });

  describe('ProductDetail 产品详情', () => {
    it('应该允许创建完整的产品详情', () => {
      const detail: ProductDetail = {
        id: 'P001',
        productName: 'FlowEngine企业版',
        version: 'v2.0',
        url: 'https://flowengine.example.com',
        des: '企业级工作流引擎',
        createBy: 'admin',
        companyName: 'FlowEngine Inc.',
        createDate: '2026-01-01',
        updateTime: '2026-04-01',
        productVersions: [
          { id: 'V1', productId: 'P001', versionName: '基础版', versionPrice: 1000 },
          { id: 'V2', productId: 'P001', versionName: '专业版', versionPrice: 5000 },
        ],
        introImages: ['img1.jpg', 'img2.jpg'],
        introUrl: 'https://flowengine.example.com/intro',
        customerServiceId: 'CS001',
        menuClassifyId: 'MENU001',
        description: '详细描述...',
        versionDifferences: '版本差异说明',
        buttons: [
          { id: 'B1', name: '立即购买', type: 'primary', url: '/buy' },
        ],
      };

      expect(detail.productVersions).toHaveLength(2);
      expect(detail.introImages).toHaveLength(2);
      expect(detail.buttons).toHaveLength(1);
    });
  });

  describe('ProductVersion 产品版本', () => {
    it('应该正确表示产品版本信息', () => {
      const version: ProductVersion = {
        id: 'V001',
        productId: 'P001',
        versionName: '旗舰版',
        versionPrice: 10000,
        versionContent: '包含所有功能',
        versionIntro: '旗舰版介绍',
      };

      expect(version.versionName).toBe('旗舰版');
      expect(version.versionPrice).toBe(10000);
    });
  });

  describe('PriceItem 商品列表项', () => {
    it('应该正确表示商品列表项', () => {
      const item: PriceItem = {
        priceId: 'PR001',
        id: 'PR001',
        name: 'FlowEngine旗舰版订阅',
        productId: 'P001',
        selectedProductId: 'P001',
        selectedVersionId: 'V001',
        selectedVersionName: '旗舰版',
        productName: 'FlowEngine企业版',
        createBy: 'admin',
        createDate: '2026-01-01',
        state: 0,
        versionName: '旗舰版',
        versionId: 'V001',
        specifications: '规格说明',
        specificationsContent: '规格详情',
        selectedVersionPrice: 10000,
      };

      expect(item.state).toBe(0);
      expect(item.selectedVersionPrice).toBe(10000);
    });
  });

  describe('PriceDetail 商品详情', () => {
    it('应该包含用户价格等级和规格参数', () => {
      const detail: PriceDetail = {
        priceId: 'PR001',
        name: 'FlowEngine订阅',
        selectedProductId: 'P001',
        selectedVersionId: 'V001',
        userCoefficient: [
          { userStarLevel: 'VIP', userLevelPrice: 0.8 },
        ],
        params: [
          { paramName: '用户数', paramImage: 'img.png', paramUnit: '个', paramPrice: 100 },
        ],
        copywriting: {
          title: '限时优惠',
          content: '现在订阅享8折优惠',
          images: ['promo.jpg'],
        },
        refundDays: 7,
        paymentNotificationEmail: 'finance@example.com',
        coverImage: 'cover.jpg',
        previewImages: ['preview1.jpg', 'preview2.jpg'],
      };

      expect(detail.userCoefficient).toHaveLength(1);
      expect(detail.params).toHaveLength(1);
      expect(detail.refundDays).toBe(7);
    });
  });

  describe('ORDER_STATE 订单状态枚举', () => {
    it('应该包含正确的订单状态', () => {
      expect(ORDER_STATE.PENDING).toBe(0);
      expect(ORDER_STATE.PAID).toBe(1);
      expect(ORDER_STATE.REFUNDED).toBe(3);
    });

    it('应该使用as const断言', () => {
      expect(ORDER_STATE).toEqual({
        PENDING: 0,
        PAID: 1,
        REFUNDED: 3,
      });
    });
  });

  describe('OrderItem 订单项', () => {
    it('应该正确表示完整的订单项', () => {
      const order: OrderItem = {
        orderId: 'ORD001',
        priceId: 'PR001',
        priceName: 'FlowEngine订阅',
        productName: 'FlowEngine企业版',
        versionName: '旗舰版',
        specificationsContent: '100用户版',
        number: 1,
        createById: 'U001',
        createBy: '张三',
        createDate: '2026-04-01',
        amountMoney: 10000,
        remark: '企业采购',
        state: 1,
        payType: 0,
        colourType: 0,
        isorderUser: true,
        isoPerateUser: false,
        iswriteoffUser: false,
        writeoffButton: false,
        fanWriteoffButton: false,
        payButton: false,
        okRefundButton: false,
        isrequestRefundButton: false,
        delSign: 0,
        oaProductOrderWriteOff: [
          { id: 'W1', orderId: 'ORD001', illustrate: '核销说明' },
        ],
        oaProductOrderRefund: [
          { id: 'R1', orderId: 'ORD001', illustrate: '退款说明' },
        ],
      };

      expect(order.orderId).toBe('ORD001');
      expect(order.amountMoney).toBe(10000);
      expect(order.oaProductOrderWriteOff).toHaveLength(1);
    });
  });

  describe('WriteOffItem 核销项', () => {
    it('应该正确表示核销项', () => {
      const item: WriteOffItem = {
        id: 'W001',
        orderId: 'ORD001',
        illustrate: '现场核销完成',
        type: 1,
        filePath: '/uploads/writeoff.jpg',
        createBy: 'admin',
        createDate: '2026-04-01 14:00:00',
      };

      expect(item.type).toBe(1);
      expect(item.illustrate).toBe('现场核销完成');
    });
  });

  describe('OrderStatistics 订单统计', () => {
    it('应该包含完整的订单统计数据', () => {
      const stats: OrderStatistics = {
        total: 1000,
        pendingPay: 100,
        paid: 800,
        shipped: 50,
        completed: 750,
        cancelled: 50,
        allCount: 1000,
      };

      expect(stats.total).toBe(1000);
      expect(stats.pendingPay).toBe(100);
      expect(stats.completed).toBe(750);
    });
  });

  describe('PayResult 支付结果', () => {
    it('应该正确表示支付结果', () => {
      const result: PayResult = {
        orderId: 'ORD001',
        amountMoney: 10000,
        codeUrl: 'weixin://wxpay/xxx',
        payUrl: 'https://pay.example.com/xxx',
        bank: '中国银行',
        accountName: '公司名称',
        accountNumber: '1234567890',
        mailbox: 'finance@example.com',
      };

      expect(result.codeUrl).toBe('weixin://wxpay/xxx');
    });
  });

  describe('ProductCategory 产品分类', () => {
    it('应该正确表示产品分类', () => {
      const category: ProductCategory = {
        id: 'C001',
        name: '工作流产品',
        parentId: '0',
        sort: 1,
        status: 1,
        remark: '工作流相关产品',
        createTime: '2026-01-01',
        updateTime: '2026-04-01',
        children: [
          { id: 'C002', name: '引擎', parentId: 'C001', sort: 1, status: 1 },
        ],
      };

      expect(category.children).toHaveLength(1);
    });
  });

  describe('ProductCategoryQuery 产品分类查询参数', () => {
    it('应该支持正确的查询参数', () => {
      const query: ProductCategoryQuery = {
        name: '工作流',
        parentId: '0',
        status: 1,
      };

      expect(query.name).toBe('工作流');
    });
  });

  describe('ProductCategorySaveParams 产品分类保存参数', () => {
    it('应该支持创建新分类', () => {
      const params: ProductCategorySaveParams = {
        name: '新建分类',
        parentId: '0',
        sort: 1,
        status: 1,
        remark: '备注',
      };

      expect(params.name).toBe('新建分类');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有分类', () => {
      const params: ProductCategorySaveParams = {
        id: 'C001',
        name: '更新分类',
        sort: 2,
      };

      expect(params.id).toBe('C001');
    });
  });

  describe('TradeItem 交易流水项', () => {
    it('应该正确表示交易流水', () => {
      const trade: TradeItem = {
        payOrder: 'PAY001',
        orderId: 'ORD001',
        amountMoney: 10000,
        createBy: 'admin',
        createDate: '2026-04-01 10:00:00',
        payType: 0,
        remark: '微信支付',
      };

      expect(trade.amountMoney).toBe(10000);
      expect(trade.payType).toBe(0);
    });
  });
});
