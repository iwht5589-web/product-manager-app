/** 市调模块固定渠道结构（PRD v1.3，渠道不变，按用户提供的市调表预置；v2.0 社区渠道新增快乐猴、KA/LKA 移除折扣牛(睿海中心)） */

export interface ChannelGroup {
  name: string
  channels: string[]
}

export const CHANNEL_GROUPS: ChannelGroup[] = [
  {
    name: '社区渠道',
    channels: ['折扣牛', '京小盒', '鲜风生活(梧桐里)', '盒马NB', '奥乐齐', '赵一鸣', '好想来', '快乐猴'],
  },
  {
    name: '前置仓/社区团购',
    channels: ['多多买菜', '小象生活'],
  },
  {
    name: '线上电商',
    channels: ['拼多多', '淘宝'],
  },
  {
    name: 'KA/LKA',
    channels: ['淘小胖', '盒马鲜生', '大张', '华豫佰佳', '鲜风生活', '永辉'],
  },
]

export const ALL_CHANNELS: string[] = CHANNEL_GROUPS.flatMap((g) => g.channels)
