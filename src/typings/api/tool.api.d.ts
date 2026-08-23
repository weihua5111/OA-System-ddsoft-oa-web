/**
 * Namespace Api
 *
 * All backend api type
 */
declare namespace Api {
  /**
   * namespace Tool
   *
   * backend api module: "tool"
   */
  namespace Tool {
    /** 生成模板 */
    type TplCategory = 'crud' | 'tree';

    /** Java类型 */
    type JavaType = 'Long' | 'String' | 'Integer' | 'Double' | 'BigDecimal' | 'Date' | 'Boolean';

    /** 查询方式 */
    type QueryType = 'EQ' | 'NE' | 'GT' | 'GE' | 'LT' | 'LE' | 'LIKE' | 'BETWEEN';

    /** 显示类型 */
    type HtmlType =
      | 'input'
      | 'textarea'
      | 'select'
      | 'radio'
      | 'checkbox'
      | 'datetime'
      | 'imageUpload'
      | 'fileUpload'
      | 'editor';

    /**
     * 生成代码方式
     *
     * - 0: zip压缩包
     * - 1: 自定义路径
     */
    type GenType = '0' | '1';

    /** 代码生成业务表 */
    export type GenTable = Common.CommonRecord<{
      /** 生成业务名 */
      businessName: string;
      /** 实体类名，第一个字母大写 */
      className: string;
      /** 列表信息 */
      columns?: GenTableColumn[];
      /** 是否单表（增删改查） */
      crud?: boolean;
      /** 数据源名 */
      dataName: string;
      /** 生成作者 */
      functionAuthor: string;
      /** 生成功能名 */
      functionName: string;
      /** 生成路径（不生成到默认项目路径） */
      genPath?: string;
      /** 生成代码方式：zip压缩包/自定义路径 */
      genType?: GenType;
      /** 菜单 id 列表 */
      menuIds?: CommonType.IdType[];
      /** 生成模块名 */
      moduleName: string;
      /** 其他生成选项 */
      options?: string;
      /** 生成包路径 */
      packageName: string;
      /** 上级菜单ID字段 */
      parentMenuId?: CommonType.IdType;
      /** 上级菜单名称字段 */
      parentMenuName?: string;
      /** 主键信息 */
      pkColumn?: GenTableColumn;
      /** 备注 */
      remark?: string;
      /** 主表关联父表的外键名 */
      subTableFkName?: string;
      /** 关联父表的表名 */
      subTableName?: string;
      /** 表说明 */
      tableComment: string;
      /** 编号 */
      tableId?: CommonType.IdType;
      /** 表名 */
      tableName: string;
      /** 使用的模板（crud单表操作 tree树表操作 sub主子表操作） */
      tplCategory?: TplCategory;
      /** 是否树表操作 */
      tree?: boolean;
      /** 树编码字段 */
      treeCode?: string;
      /** 树名称字段 */
      treeName?: string;
      /** 树父编码字段 */
      treeParentCode?: string;
      params: { [key: string]: any };
    }>;

    /** 代码生成业务字段 */
    export type GenTableColumn = Common.CommonRecord<{
      /** 字段说明 */
      columnComment?: string;
      /** 编号 */
      columnId?: CommonType.IdType;
      /** 字段名 */
      columnName?: string;
      /** 字段类型 */
      columnType?: string;
      /** 字段类型 */
      dictType?: string;
      /** 是否编辑字段：是/否 */
      edit?: boolean;
      /** 显示类型（input文本框/textarea文本域/select下拉框/checkbox复选框/radio单选框/datetime日期组件/image图片上传组件/upload文件上传组件/editor富文本） */
      htmlType?: HtmlType;
      /** 是否自增：是/否 */
      increment?: boolean;
      /** 是否为插入字段（1是） */
      insert?: boolean;
      /** 是否编辑字段：是/否 */
      isEdit?: string;
      /** 是否自增：是/否 */
      isIncrement?: string;
      /** 是否为插入字段（1是） */
      isInsert?: string;
      /** 是否列表字段：是/否 */
      isList?: string;
      /** 是否主键：是/否 */
      isPk?: string;
      /** 是否查询字段：是/否 */
      isQuery?: string;
      /** 是否必填：是/否 */
      isRequired?: string;
      /** JAVA字段名 */
      javaField: string;
      /** JAVA类型 */
      javaType?: JavaType;
      /** 是否列表字段：是/否 */
      list?: boolean;
      /** 是否主键：是/否 */
      pk?: boolean;
      /** 是否查询字段：是/否 */
      query?: boolean;
      /** 查询方式（EQ等于/NE不等于/GT大于/LT小于/LIKE模糊/BETWEEN范围） */
      queryType?: QueryType;
      /** 是否必填：是/否 */
      required?: boolean;
      /** 排序 */
      sort?: number;
      /** 是否基础字段 */
      superColumn?: boolean;
      /** 所属表编号 */
      tableId?: CommonType.IdType;
      /** 可用字段 */
      usableColumn?: boolean;
    }>;

    /** gen table search params */
    type GenTableSearchParams = CommonType.RecordNullable<
      Pick<GenTable, 'dataName' | 'tableName' | 'tableComment'> & Common.CommonSearchParams
    >;

    /** gen table list */
    type GenTableList = Common.PaginatingQueryRecord<GenTable>;

    /** gen table search params */
    type GenTableDbSearchParams = CommonType.RecordNullable<
      Pick<GenTable, 'dataName' | 'tableName' | 'tableComment'> & Common.CommonSearchParams
    >;

    /** gen table preview */
    type GenTablePreview = Record<string, string>;

    /** gen table db list */
    type GenTableDbList = Common.PaginatingQueryRecord<
      Common.CommonRecord<Pick<GenTable, 'tableName' | 'tableComment'>>
    >;

    /** gen table info */
    type GenTableInfo = {
      /** 字段信息 */
      rows: GenTableColumn[];
      /** 生成信息 */
      tables: GenTable[];
      /** 基本信息 */
      info: GenTable;
    };
  }
}
