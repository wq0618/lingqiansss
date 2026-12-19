/* ============================================================
   灵签 · 数据层
   包含：预设模板、默认签筒、内置 AI 解读 mock、签文生成器
   ============================================================ */

const Data = (() => {

  /* ---------- 吉凶等级映射 ---------- */
  const FORTUNE = {
    ji:    { label: '上吉', cls: 'seal-ji',    weight: 0.25 },
    zhong: { label: '中平', cls: 'seal-zhong', weight: 0.55 },
    xiong: { label: '下下', cls: 'seal-xiong', weight: 0.20 },
  };

  /* ---------- 预设模板 ---------- */
  const TEMPLATES = {
    blessing: {
      name: '2026 新春祝福签',
      desc: '一支好签，万事顺遂',
      sticks: [
        { no: '一', poem: '春回大地百花鲜,福满门庭喜相连', jie: '家庭和乐,福气自来' },
        { no: '二', poem: '紫气东来照九州,贵人引路在前头', jie: '贵人相助,诸事顺遂' },
        { no: '三', poem: '梅开五福迎新岁,竹报平安贺吉年', jie: '平安健康,新年开运' },
        { no: '四', poem: '财源滚滚如春水,喜事频传胜往昔', jie: '财运亨通,宜守宜进' },
        { no: '五', poem: '月到中秋分外明,人逢喜事精神爽', jie: '心情舒畅,人缘佳善' },
        { no: '六', poem: '高山流水遇知音,缘分天定莫相疑', jie: '感情顺遂,良缘可期' },
        { no: '七', poem: '乘风破浪会有时,直挂云帆济沧海', jie: '事业上升,大胆前行' },
        { no: '八', poem: '读书破万卷功成,金榜题名正当时', jie: '学业进步,考试顺利' },
        { no: '九', poem: '身体健康似古松,精神矍铄如少年', jie: '精力充沛,作息宜调' },
        { no: '十', poem: '阖家团圆共此时,灯火可亲最是真', jie: '珍惜当下,家和万事兴' },
      ],
    },

    fortune: {
      name: '今日运势签',
      desc: '摇一签,看今日吉凶',
      sticks: [
        { no: '一', poem: '今日东方紫气来,宜行大事莫迟疑', jie: '宜:签约、表白、启动新项目' },
        { no: '二', poem: '今日诸事稳如山,守成胜过急进取', jie: '宜:复盘、整理、沉淀' },
        { no: '三', poem: '今日桃花忽入心,偶遇良缘君知否', jie: '宜:社交、赴约、微笑待人' },
        { no: '四', poem: '今日小人暗算计,谨言慎行莫出头', jie: '宜:低调、守口、远离是非' },
        { no: '五', poem: '今日财运小敲门,偏财正财皆有份', jie: '宜:理财、购物、开奖' },
        { no: '六', poem: '今日身心略疲惫,午后小憩最相宜', jie: '宜:休息、喝水、早睡' },
        { no: '七', poem: '今日灵感如泉涌,提笔成章思如飞', jie: '宜:写作、策划、创意工作' },
        { no: '八', poem: '今日出行多波折,能不出门便不出', jie: '宜:居家、看书、陪家人' },
        { no: '九', poem: '今日口舌易生非,一笑置之免灾非', jie: '宜:忍让、倾听、宽心' },
        { no: '十', poem: '今日旧缘忽相逢,是念是放君自决', jie: '宜:静心、观照、不冲动' },
        { no: '十一', poem: '今日饮食需清淡,重油重辣易伤身', jie: '宜:素食、多蔬果、少应酬' },
        { no: '十二', poem: '今日诸事大圆满,举杯相庆正当时', jie: '宜:庆祝、答谢、分享喜悦' },
      ],
    },

    task: {
      name: '团建任务签',
      desc: '抽到什么做什么',
      sticks: [
        { no: '一', poem: '为全队点一份下午茶', jie: '预算自付,心意无价' },
        { no: '二', poem: '给左邻右座唱一首歌', jie: '跑调也没关系,勇气可嘉' },
        { no: '三', poem: '明天带一份家乡特产', jie: '让大家尝尝你的味道' },
        { no: '四', poem: '当众夸一位同事三句', jie: '要真诚,不能敷衍' },
        { no: '五', poem: '组织一次下班团建活动', jie: '时间地点你说了算' },
        { no: '六', poem: '为同事们拍一张合照', jie: '光线角度都要讲究' },
        { no: '七', poem: '分享一本你最近读的书', jie: '一句话推荐也算数' },
        { no: '八', poem: '抽到这签的人请喝咖啡', jie: '美式拿铁,全凭自选' },
      ],
    },

    trick: {
      name: '整蛊签',
      desc: '朋友之间,无伤大雅',
      sticks: [
        { no: '一', poem: '接下来一小时,请叫身边人"老板"', jie: '语气要真挚,表情要到位' },
        { no: '二', poem: '发一条朋友圈:"今天真好"', jie: '不能配图,不能解释' },
        { no: '三', poem: '给最近联系最多的人发"在吗"', jie: '然后立刻撤回' },
        { no: '四', poem: '用偶像剧语气说一句"我没事"', jie: '语速放慢,眼神含泪' },
        { no: '五', poem: '接下来十句话都用反问句', jie: '例如:"难道不是吗?"' },
        { no: '六', poem: '当众表演一段才艺(任何都算)', jie: '不会也没关系,态度最重要' },
        { no: '七', poem: '夸一位异性同事"今天真好看"', jie: '要自然,要突然' },
        { no: '八', poem: '给老板发一个表情包', jie: '要慎重,要选可爱的' },
        { no: '九', poem: '模仿一位在场的人说话', jie: '让大家猜你在模仿谁' },
        { no: '十', poem: '宣布一个你编的"事实"', jie: '看几个人会信' },
      ],
    },
  };

  /* ---------- 默认内置签筒（首次打开即用） ---------- */
  const DEFAULT_TUBE = {
    id: 'default-guanyin',
    name: '观音灵签',
    desc: '心诚则灵,有求必应',
    cover: 'red',
    createdAt: Date.now(),
    drawCount: 0,
    sticks: [
      { no: '一', level: 'ji',    poem: '日出东来复入海,一轮明月照高台', jie: '诸事顺遂,所求可成,宜把握时机乘势而上' },
      { no: '二', level: 'ji',    poem: '春风得意马蹄疾,一日看尽长安花', jie: '心情舒畅,喜讯将至,可大胆行事' },
      { no: '三', level: 'zhong', poem: '山重水复疑无路,柳暗花明又一村', jie: '暂时困境,但转机已现,需耐心等待' },
      { no: '四', level: 'zhong', poem: '采菊东篱下悠然,见南山心自安', jie: '宜守不宜攻,静心度日为佳' },
      { no: '五', level: 'xiong',  poem: '欲渡黄河冰塞川,将登太行雪满山', jie: '阻碍较多,宜暂缓重大决策,韬光养晦' },
      { no: '六', level: 'zhong', poem: '海内存知己天涯,若比邻共此时', jie: '人缘佳善,宜多联络老朋友' },
      { no: '七', level: 'ji',    poem: '会当凌绝顶一览,众山小志在千里', jie: '事业上升期,宜进取,贵人相助' },
      { no: '八', level: 'xiong',  poem: '落花有意随流水,流水无情恋落花', jie: '感情不宜强求,顺其自然为佳' },
      { no: '九', level: 'zhong', poem: '宝剑锋从磨砺出,梅花香自苦寒来', jie: '努力将有回报,但需再坚持一段' },
      { no: '十', level: 'ji',    poem: '乘风破浪会有时,直挂云帆济沧海', jie: '时机成熟,可放手一搏,必有收获' },
    ],
  };

  /* ---------- AI 解读 mock 生成器（前端兜底） ---------- */
  const AI_MOCK = {
    classic: (stick, cause) => {
      const causeMap = {
        career: '于事业而言,', love: '于感情而言,', study: '于学业而言,', health: '于健康而言,',
      };
      const causePrefix = causeMap[cause] || '于诸事而言,';
      return `【古典解签】\n${causePrefix}\n此签「${stick.no}号 ${FORTUNE[stick.level].label}」——\n签诗所云:"${stick.poem.split(',').join('，')}，${stick.jie}。"\n\n正所谓:心静则明,心诚则灵。君所问之事,如签文所示, ${stick.jie}。宜顺天时,应地利,求人和。切不可急躁冒进,亦不可妄自菲薄。\n\n诗曰:\n  签中自有乾坤在,\n  只待君心自领会。\n\n—— 解签毕,善自珍重。`;
    },

    modern: (stick, cause) => {
      const causeMap = {
        career: '搞事业的方向', love: '感情方面', study: '学习这块', health: '身体上',
      };
      const prefix = causeMap[cause] || '整体运势';
      const tips = {
        ji: '放心大胆冲,这波稳了。该表白表白,该签约签约,你就是今天最亮的崽。',
        zhong: '不温不火,平平淡淡才是真。今天宜摸鱼,不宜搞大事。',
        xiong: '兄弟稳住,这签主打一个"别折腾"。少说话多干活,躺平也是一种智慧。',
      };
      return `【现代幽默版】\n${prefix}: ${tips[stick.level] || tips.zhong}\n\n📜 签诗翻译:"${stick.poem}" —— 老祖宗其实在说:${stick.jie}。\n\n💡 今日建议:\n• 手机电量满格,快乐也要满格\n• 遇到杠精,微笑就好\n• 晚上吃顿好的,治愈一切\n\n—— 祝你今天开心 🌈`;
    },

    savage: (stick, cause) => {
      const savage = {
        ji: '上吉?别飘了,上吉不代表你躺赢。该努力还是得努力,只是这次运气站你这边。',
        zhong: '中平就是"还行,但别得意"的官方说法。说白了就是:你也就那样,继续吧。',
        xiong: '下下签也别丧。反正你丧不丧,事情都不会因为你难过就变好。倒不如起来该干嘛干嘛。',
      };
      return `【毒舌吐槽版】\n${savage[stick.level] || savage.zhong}\n\n📌 签文吐槽:${stick.poem} —— 翻译成大白话就是:${stick.jie}。\n\n别想太多,该来的总会来,不该来的你求也求不到。今天少刷手机多做事,比什么签都管用。`;
    },
  };

  /* ---------- AI 一键生成签文（mock） ---------- */
  const GEN_POOL = {
    poem: ['日出东方照高台','春风得意马蹄疾','高山流水遇知音','明月松间照清泉','长风破浪会有时','云开雾散见青天','梅花香自苦寒来','柳暗花明又一村','紫气东来满庭芳','心有灵犀一点通'],
    jie: ['诸事顺遂','贵人相助','需耐心等待','宜守不宜攻','大胆前行','感情顺遂','财运亨通','健康平安','人缘佳善','学业进步'],
  };
  const genSticksMock = (count = 10) => {
    const list = [];
    const cn = ['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'];
    const levels = ['ji','zhong','xiong'];
    for (let i = 0; i < count; i++) {
      list.push({
        no: cn[i] || String(i + 1),
        level: levels[Math.floor(Math.random() * levels.length)],
        poem: GEN_POOL.poem[Math.floor(Math.random() * GEN_POOL.poem.length)] + ',' + GEN_POOL.poem[Math.floor(Math.random() * GEN_POOL.poem.length)],
        jie: GEN_POOL.jie[Math.floor(Math.random() * GEN_POOL.jie.length)],
      });
    }
    return list;
  };

  return {
    FORTUNE, TEMPLATES, DEFAULT_TUBE, AI_MOCK, genSticksMock,
  };
})();
