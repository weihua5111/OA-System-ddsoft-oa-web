/**
 * 把 BPMN XML 里的自闭合元素展开成显式配对闭合。
 *
 * 为什么要做：bpmn-js 18 + moddle-xml 会把没有子元素的 userTask / serviceTask / 各类
 * flowable: 扩展标签序列化成 <bpmn:userTask .../> 形式，而 Flowable 的解析链要求显式闭合。
 *
 * 为什么只有这一份实现：历史上前端「保存钩子」和「取 XML 出口」各抄了一份正则，其中一份把
 * 整个标签（含属性）作为捕获组，再用 </$1> 收尾，于是属性被复制进了闭标签：
 *   <bpmn:userTask id="A" name="B" ></bpmn:userTask id="A" name="B" >
 * 这不是合法 XML，bpmn-js 报 "closing tag mismatch"、Flowable 直接拒绝部署；
 * 而「只比标签名」的粗粒度自检照样通过，坏 XML 会被写进库、两个编辑器同时打不开，
 * 只能手工订正数据。因此这里只保留一份实现，改之前先看 self-closing-tags.spec.ts 的回归用例。
 *
 * 属性段为什么不写 [^>]*：XML 属性值里允许出现 '>'（bpmn-js 不转义），用 [^>]* 会被截断在
 * 属性中间，进而把后半截当标签名。这里先按「成对引号整体」匹配，再用 [^>"'] 兜住其余字符。
 * 正则天然幂等：已经配对闭合的标签不含 '/>'，重复执行不会被二次改写。
 */
export function expandSelfClosingTags(xml: string): string {
  // 正则写在函数内：带 g 标志的 RegExp 会持有 lastIndex 状态，复用同一个实例容易被外部调用踩到
  const bpmnTags = /<(bpmn:[a-zA-Z]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/>/g;
  const flowableTags = /<(flowable:[a-zA-Z]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/>/g;
  return xml.replace(bpmnTags, '<$1$2></$1>').replace(flowableTags, '<$1$2></$1>');
}
