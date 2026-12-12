"""生成速查页数据：代码速记表 + 应试统计 + 高频易错点

输入: scripts/source/memo-table.html（站点速记表快照）, src/data/theory.json
输出: src/data/cheatsheet.json
"""
import re, os, json, html
from collections import Counter

HERE = os.path.dirname(__file__)
MEMO = os.path.join(HERE, "source", "memo-table.html")
THEORY = os.path.join(HERE, "..", "src", "data", "theory.json")
PRACTICAL = os.path.join(HERE, "..", "src", "data", "practical.json")
OUT = os.path.join(HERE, "..", "src", "data", "cheatsheet.json")


def text_of(cell):
    t = re.sub(r"<br\s*/?>", " / ", cell)
    t = html.unescape(re.sub(r"<[^>]+>", "", t))
    return re.sub(r"\s+", " ", t).strip()


def parse_memo():
    h = open(MEMO, encoding="utf-8").read()
    rows = re.findall(r"<tr>(.*?)</tr>", h, re.S)[1:]  # 跳过表头
    out, chapter = [], ""
    for r in rows:
        cells = re.findall(r"<td([^>]*)>(.*?)</td>", r, re.S)
        vals, rs_chapter = [], None
        for attrs, body in cells:
            m = re.search(r'rowspan="(\d+)"', attrs)
            if m:
                rs_chapter = text_of(body)
                chapter = rs_chapter
                continue
            vals.append(text_of(body))
        if len(vals) >= 5:
            out.append({
                "chapter": chapter,
                "point": vals[0],
                "meaning": vals[1],
                "code": vals[2],
                "analogy": vals[3],
                "mnemonic": vals[4],
            })
    return out


def theory_stats(theory):
    kinds = Counter(q["kind"] for q in theory)
    judge = Counter(q["answer"] for q in theory if q["kind"] == "judge")
    multi_len = Counter(len(q["answer"]) for q in theory if q["kind"] == "multi")
    single = Counter(q["answer"] for q in theory if q["kind"] == "single")
    abs_words = ["只有", "一定", "必须", "所有", "完全", "唯一", "都不", "均不", "不能", "无法"]
    judge_abs = [q for q in theory if q["kind"] == "judge" and any(w in q["stem"] for w in abs_words)]
    abs_wrong = sum(1 for q in judge_abs if q["answer"] == "×")
    return {
        "count": len(theory),
        "kinds": dict(kinds),
        "judgeAnswer": {"√": judge.get("√", 0), "×": judge.get("×", 0)},
        "multiAnswerLen": {str(k): v for k, v in sorted(multi_len.items())},
        "singleAnswer": dict(sorted(single.items())),
        "judgeAbsolute": {
            "total": len(judge_abs),
            "wrong": abs_wrong,
            "rate": round(abs_wrong / len(judge_abs) * 100) if judge_abs else 0,
            "words": abs_words,
        },
    }


# ---- 高频易错点（人工整理：来自官方评分细则的扣分点 + 题库中的共性陷阱）----
PITFALLS = [
    {"tag": "实操·交付", "level": "致命", "title": "截图文件名必须逐字对上",
     "body": "题干要求「1.1.1-1.jpg」就写 1.1.1-1.jpg，大小写、横线、序号都不能变。评分细则里 M1~M3 通常按「数据正确得 1 分」给分，文件没上传等于这几分直接零。",
     "code": None},
    {"tag": "实操·交付", "level": "致命", "title": "考生文件夹命名：准考证号 + 身份证后六位",
     "body": "所有结果落在这个文件夹里，考完要上传的 ipynb 也要按题目要求导出 HTML（File → Download as → HTML）。",
     "code": None},
    {"tag": "实操·代码", "level": "高", "title": "只填下划线，别动其他代码",
     "body": "骨架里 print 语句、区间定义都是给分依据，随意增删会导致输出对不上，评分项成片丢分。",
     "code": None},
    {"tag": "实操·代码", "level": "高", "title": "pd.cut 的 right=False 不要漏",
     "body": "题目写「18.5～23.9、24.0～27.9」这种左闭右开区间，必须 right=False，否则边界值会落错桶，后面比例全错。",
     "code": "pd.cut(data['BMI'], bins=bmi_bins, labels=bmi_labels, right=False)"},
    {"tag": "实操·代码", "level": "高", "title": "比例 = 计数 / len(data)",
     "body": "value_counts() 出来的是计数，除以总行数才是占比。分母写成 risk_counts.sum() 在同一份数据上碰巧也对，但清洗过行数后容易出错。",
     "code": "ratio = risk_counts['高风险患者'] / len(data)"},
    {"tag": "实操·代码", "level": "高", "title": "分组求比例：groupby + apply(lambda … .mean())",
     "body": "布尔序列的 mean() 就是比例，这是评分细则里反复出现的一行 2 分。",
     "code": "data.groupby('BMIRange')['RiskLevel'].apply(lambda x: (x == '高风险患者').mean())"},
    {"tag": "实操·代码", "level": "中", "title": "np.where 做二分类打标",
     "body": "先建新列再统计，题目要求「创建新列 RiskLevel」时不能只打印布尔结果。",
     "code": "data['RiskLevel'] = np.where(data['DaysInHospital'] > 7, '高风险患者', '低风险患者')"},
    {"tag": "实操·代码", "level": "中", "title": "缺失值顺序：先看行数，再删，再比行数",
     "body": "2.1.x 数据清洗常见「记录删除行数」的给分点，要先 shape[0] 存变量再 dropna()。",
     "code": "n0 = data.shape[0]\ndata = data.dropna()\nprint(n0 - data.shape[0])"},
    {"tag": "实操·代码", "level": "中", "title": "标准化：fit_transform 用训练数据的那一套",
     "body": "StandardScaler 只对数值列做，且列名要先挑出来，不要整个 DataFrame 丢进去（含字符串列会报错）。",
     "code": "scaler = StandardScaler()\ndata[num_cols] = scaler.fit_transform(data[num_cols])"},
    {"tag": "实操·代码", "level": "中", "title": "画图出口径：饼图要 autopct",
     "body": "3.1.x / 2.1.5 常要求占比饼图，(value_counts).plot.pie(autopct='%1.1f%%') 一行搞定，截图只截输出结果。",
     "code": "counts.plot.pie(autopct='%1.1f%%', startangle=90)"},
    {"tag": "实操·代码", "level": "中", "title": "onnx 推理三步：预处理 → run → argmax",
     "body": "3.2.x 的模型部署题，输入张量形状要和 session.get_inputs()[0].shape 对齐，np.expand_dims 补 batch 维是常见 1 分点。",
     "code": "sess = ort.InferenceSession('resnet.onnx')\nout = sess.run(None, {sess.get_inputs()[0].name: x})\nlabel = np.argmax(out[0])"},
    {"tag": "理论·答题", "level": "高", "title": "判断题没把握时优先判「√」",
     "body": "本题库 300 道判断题里 203 道答案是 √（68%），只有 97 道是 ×。绝对化措辞（只有/唯一/所有）只在一半左右是错的，别当作铁律，见下方统计。",
     "code": None},
    {"tag": "理论·答题", "level": "高", "title": "多选题基本是 3~5 项，别只敢选两个",
     "body": "本题库 300 道多选题：正解 4 项 106 道、3 项 96 道、5 项全选 72 道，只选 2 项的仅 26 道（9%）。拿不准时凑到 3 项以上。",
     "code": None},
    {"tag": "理论·答题", "level": "中", "title": "先扫完 180 道判断+单选，再回来啃 10 道多选",
     "body": "整卷 190 题 90 分钟：判断 40 + 单选 140 每题 0.5 分，多选 10 道每题 1 分。多选性价比最低又最耗时，留到最后。",
     "code": None},
]


# ---- 出题套路与答题技巧（900 题全量统计 + 逐题核对）----

JUDGE_SIGNALS = [
    ("只能 / 只需", "只能|只需", "x", "判 ×", "无条件限定，本题库这类题全部判错"),
    ("无需", "无需", "x", "判 ×", "5 道全判错"),
    ("所有 / 完全 / 任何 / 唯一", "所有|完全|任何|唯一", "x", "偏 ×", "绝对化概括；但「完全」只有 57% 错，别当铁律"),
    ("不需要 / 不能 / 无法", "不需要|不能|无法", "x", "偏 ×", "否定能力或必要性，多数判错"),
    ("必须", "必须", "y", "判 √", "反常识：本题库「必须」全部判对，别见它就叫错"),
    ("通常 / 一般 / 往往", "通常|一般|往往", "y", "判 √", "留有余地的表述，极少出错"),
    ("能够 / 可以 / 有助于 / 应当", "能够|可以|有助于|应当", "y", "判 √", "柔性表述，命中率 77%~100%"),
    ("…等（列举收尾）", "等", "y", "判 √", "29 道里 28 道对，列举句几乎都是对的"),
    ("不仅仅…还… / 并非…而是…", "不仅仅|并非|并不", "y", "判 √", "递进或纠正句式，本题库全部判对"),
    ("一定能 / 一定会", "一定能|一定会|一定可以", "x", "判 ×", "对结果下绝对断言"),
    ("一定的比例 / 程度 / 规则", "一定(的|比例|程度|规则|条件)", "y", "判 √", "这里的「一定」是「某种」，不是「必定」"),
]


def _pct(hit, pred):
    return round(sum(1 for q in hit if pred(q)) / len(hit) * 100) if hit else 0


TRAPS = [
    {"id": "single-114", "kind": "单选", "type": "文字残缺", "severity": "高",
     "title": "召回率公式被拼坏，选项本身读不通",
     "body": "选项 A 写成「真正例数/ 真正例数+ 真正例数/ 假负例数」，正确应为 TP/(TP+FN)，B 也同样错乱。这道题只能靠解析硬记答案 A。"},
    {"id": "single-219", "kind": "单选", "type": "解析矛盾", "severity": "高",
     "title": "置信度公式：答案和解析正好相反",
     "body": "选项 A 写「前件出现次数 / 后件出现次数」，解析却说「后件次数除以前件次数」，两者互为倒数。按解析答案应是「后件/前件」，标答 A 存疑。"},
    {"id": "single-137", "kind": "单选", "type": "答案存疑", "severity": "高",
     "title": "「数据白化」被解释成脱敏",
     "body": "机器学习里的白化是把特征去相关、方差归一化，主要目的是减少冗余。这道单选却选「保护隐私」，而且和 multi-137 的答案自相矛盾。"},
    {"id": "single-45", "kind": "单选", "type": "答案存疑", "severity": "中",
     "title": "「无限期拥有」的知识产权",
     "body": "商标权可以无限次续展，通常视为可无限期拥有；答案给「著作权」，依据是署名权等人身权永久，属于偷换概念。"},
    {"id": "single-29", "kind": "单选", "type": "答案存疑", "severity": "中",
     "title": "Excel 切换工作簿的快捷键",
     "body": "Ctrl+Tab 与 Ctrl+Shift+Tab 在 Excel 里就是切换工作簿窗口，题面却说「不可以」，答案 D 站不住。"},
    {"id": "single-61", "kind": "单选", "type": "答案存疑", "severity": "中",
     "title": "网络数据采集优先方法",
     "body": "题问「网络数据采集」，答案却选「访谈」。网络采集优先应是爬虫，A 更合理。"},
    {"id": "single-110", "kind": "单选", "type": "选项重复", "severity": "中",
     "title": "过滤法的准则不止一个",
     "body": "信息增益、相关性系数、方差阈值、互信息都是过滤法常用准则（信息增益本质上就是互信息），四项都讲得通，答案不唯一。"},
    {"id": "single-243", "kind": "单选", "type": "选项重复", "severity": "中",
     "title": "四种负载均衡算法都成立",
     "body": "轮询、最少连接数、源地址哈希、随机都是负载均衡算法，单选题却只有一个答案。"},
    {"id": "single-223", "kind": "单选", "type": "选项重复", "severity": "中",
     "title": "C 和 D 是同一个意思",
     "body": "「A 和 B 同时发生的概率」与「A 和 B 的联合概率」完全等价，两个选项重复。"},
    {"id": "single-224", "kind": "单选", "type": "选项重复", "severity": "低",
     "title": "A 和 B 同义",
     "body": "「对每个数据进行随机抽样」与「对每个样本进行随机抽样」，数据就是样本，无法区分。"},
    {"id": "single-68", "kind": "单选", "type": "选项重复", "severity": "低",
     "title": "选项与题干同义反复",
     "body": "题干已说「脱敏处理」，B 选项就是「数据脱敏」，等于把题干抄回来当答案。"},
    {"id": "multi-131", "kind": "多选", "type": "答案存疑", "severity": "高",
     "title": "与题干限定词冲突的选项被选中",
     "body": "题干要求「尽量减少信息损失」，E「删除所有含有缺失值的记录」恰恰信息损失最大，却被判正确。"},
    {"id": "multi-137", "kind": "多选", "type": "答案存疑", "severity": "高",
     "title": "白化 ≠ 脱敏（与单选 137 矛盾）",
     "body": "解析把白化说成「删除或模糊身份标识、去标识化」，据此选 D 保护隐私。这偏离了机器学习里白化的本义，也和 single-137 互相印证同一个错误。"},
    {"id": "multi-177", "kind": "多选", "type": "解析矛盾", "severity": "高",
     "title": "解析说它是性能指标，却把它选上",
     "body": "E 是「处理时间」，解析原文写「处理时间为性能类指标」，答案却是 ABCDE 全选。"},
    {"id": "multi-168", "kind": "多选", "type": "答案存疑", "severity": "高",
     "title": "问「区别」却选了共同点",
     "body": "题干问容器与虚拟机的「区别」，E「都能用于云计算」是共同点却被选中；D「虚拟机隔离性优于容器」是真区别却没选。"},
    {"id": "multi-257", "kind": "多选", "type": "答案存疑", "severity": "中",
     "title": "电阻屏的缺点选反了",
     "body": "电阻屏公认缺点是透光性差（C），而「抗干扰能力弱」通常不是它的问题，答案却是 ABD。"},
    {"id": "multi-83", "kind": "多选", "type": "答案存疑", "severity": "中",
     "title": "拉格朗日乘数法没被算进最优化方法",
     "body": "拉格朗日乘数法是求解约束优化的经典方法，E 应入选，答案只有 ABCD。"},
    {"id": "multi-42", "kind": "多选", "type": "答案存疑", "severity": "中",
     "title": "公共场所播放音乐也算侵权",
     "body": "未经许可在公共场所播放他人音乐涉及表演权，E 应入选，答案只有 AC。"},
    {"id": "multi-144", "kind": "多选", "type": "答案存疑", "severity": "中",
     "title": "加密和可追溯性不是一回事",
     "body": "题问数据可追溯性，B「传输中可被加密」属于保密性、不体现追踪；D 时间戳、E 身份验证更贴题，答案却是 BD。"},
    {"id": "multi-26", "kind": "多选", "type": "答案存疑", "severity": "中",
     "title": "公式也能查找、匹配",
     "body": "Excel 里 VLOOKUP、MATCH 等函数就是查找/匹配，B、C 应入选；解析用「不属于基础公式操作」把它们排除，理由牵强。"},
    {"id": "multi-63", "kind": "多选", "type": "答案存疑", "severity": "低",
     "title": "成本也是选型因素",
     "body": "抓取成本是选择抓取技术绕不开的因素，解析「成本虽重要但非唯一标准」不构成排除理由。"},
    {"id": "multi-37", "kind": "多选", "type": "选项重复", "severity": "中",
     "title": "B、C 被 E 概括，三个一起选是冗余",
     "body": "E「发明人、企事业单位和个人都可以」已经包含 B、C，三个同时选中说明出题人没处理包含关系。"},
    {"id": "multi-198", "kind": "多选", "type": "选项重复", "severity": "中",
     "title": "「选最佳配置」和「调超参数」重叠",
     "body": "验证集用于调参本身就是选配置，C、E 语义高度重叠，只选 C 不选 E 很难自圆其说。"},
    {"id": "multi-287", "kind": "多选", "type": "选项重复", "severity": "中",
     "title": "结尾部分与总结部分同义",
     "body": "C「结尾部分」和 D「总结部分」说的是同一件事，答案取 D 舍 C。"},
    {"id": "multi-235", "kind": "多选", "type": "选项重复", "severity": "低",
     "title": "上位概念与下位概念一起选",
     "body": "A「计算复杂度」是 B「时间复杂度」与 C「空间复杂度」的上位概念，三个都选是冗余。"},
    {"id": "judge-229", "kind": "判断", "type": "文字残缺", "severity": "高",
     "title": "题干自己和自己打架",
     "body": "「保留主要信息（即减少信息损失的程度），而不是简单地减少信息损失」前后矛盾，无法准确判断，只能记答案。"},
    {"id": "judge-64", "kind": "判断", "type": "解析矛盾", "severity": "中",
     "title": "解析承认它属于优化方法，却判错",
     "body": "题干「优化方法包括使用更快的抓取工具」，解析说「不仅是工具选择」，等于承认工具选择确实属于优化方法，却判 ×。"},
    {"id": "judge-106", "kind": "判断", "type": "解析矛盾", "severity": "中",
     "title": "「包括」不等于「只有」",
     "body": "机器学习基础流程确实包括特征工程、模型选择和评估；解析列的是更完整的流程，用它否定「包括」不成立。"},
]

RULES = {
    "judge": [
        {"title": "句子越长越可能判 √", "body": "25 字以内只有 36% 是 √；41–60 字升到 85%，60 字以上 95%。长句通常加了条件、列举或补充说明，把绝对断言软化了。"},
        {"title": "「只能 / 只需 / 无需」是明确的错题信号", "body": "只出现这些词（后面不带「不」）的题全部判 ×。它们把做法限定死，几乎没有例外。"},
        {"title": "递进和纠正句式基本都对", "body": "「不仅仅…还包括…」「并非…而是…」「并不能完全…」这类句子在本题库全部判 √，因为它先否掉一个片面说法再补全。"},
        {"title": "「一定」要看位置", "body": "「一定能/一定会/一定可以」判 ×；「一定的比例/程度/规则/条件」判 √。前者是对结果下断言，后者只是「某种」。"},
        {"title": "「必须」不背锅", "body": "很多人把「必须」当绝对化判错，但本题库 5 道「必须」全部判对。真正该警惕的是「只能 / 只有…才」。"},
    ],
    "single": [
        {"title": "先找否定词", "body": "「不属于 / 不正确 / 错误的是 / 不包括 / 除外」这类题占单选 37 道（约 12%）。读题先把否定词圈出来，想清楚问的是「错的那个」，而不是「对的那个」。"},
        {"title": "别按选项位置蒙", "body": "真实考试会把选项顺序打乱，本题库的 A/B/C/D 分布只在练习时成立，考场上没有位置规律可用。四个选项逐一判断才是稳的。"},
        {"title": "「选最长」在这套题里不灵", "body": "唯一最长的选项只有 22% 是正确答案；正确项平均 8.3 字，干扰项 7.6 字，几乎没有差别。"},
        {"title": "没有「以上都是」送分项", "body": "全库 300 道单选没有一道带「以上都是 / 以上都不对」，选项全是实打实的内容，必须逐个判断。"},
    ],
    "multi": [
        {"title": "默认它至少三个对", "body": "300 道多选平均正解 3.75 项；只对 2 项的只有 26 道（9%）。实在没把握时凑到 3 项以上。"},
        {"title": "正面罗列的全选题占四分之一", "body": "72 道（24%）答案是全选。题干是「包括哪些 / 应遵循哪些」这种正面清单时，全选率升到 33%。"},
        {"title": "选项字母不可靠", "body": "多选同样会打乱顺序，别记「哪个字母常不选」。先独立判断每个选项对不对，项数自然就出来了。"},
    ],
}

TACTICS = [
    {"title": "先扫 180 道判断+单选，再回来做 10 道多选", "body": "判断题和单选题每题 0.5 分，多选每题 1 分但最费时、最容易纠结。多选留到最后 10 分钟。"},
    {"title": "判断题控制在 15–20 秒", "body": "拿不准就按语气信号蒙，别反复读——读第二遍通常还是同样的结论，只会浪费时间。"},
    {"title": "多选题每个选项单独判断", "body": "先想「应该选几个」会自我暗示。逐个判「这句对不对」，最后自然会得到项数。"},
    {"title": "碰到有毛病的题，按解析走", "body": "公式乱码、两个选项同义、答案与解析相反——这些题争不出分。记住它的标答，考场上照抄。"},
    {"title": "记考点，不记答案位置", "body": "考场是随机组卷，原题命中率不可预期；这份题库的价值在考点和语气规律，不在具体 ABCD。"},
]


def build_tips(theory):
    import re as _re
    judge = [q for q in theory if q["kind"] == "judge"]
    single = [q for q in theory if q["kind"] == "single"]
    multi = [q for q in theory if q["kind"] == "multi"]

    bands = []
    for label, lo, hi in [("25 字以内", 0, 25), ("26–40 字", 25, 41), ("41–60 字", 41, 61), ("60 字以上", 61, 9999)]:
        hit = [q for q in judge if lo <= len(q["stem"]) < hi]
        bands.append({"label": label, "n": len(hit), "yesRate": _pct(hit, lambda q: q["answer"] == "√")})

    signals = []
    for label, pat, basis, call, note in JUDGE_SIGNALS:
        hit = [q for q in judge if _re.search(pat, q["stem"])]
        if not hit:
            continue
        rate = _pct(hit, (lambda q: q["answer"] == "×") if basis == "x" else (lambda q: q["answer"] == "√"))
        signals.append({"label": label, "n": len(hit), "rate": rate, "basis": basis, "call": call, "note": note})

    # 注意：真实考试会把选项顺序打乱，所以这里只统计与位置无关的特征
    neg_words = ["不属于", "不是", "不正确", "不包括", "错误的是", "不能", "除外", "无法", "有误"]
    neg = [q for q in single if any(w in q["stem"] for w in neg_words)]
    longest = 0
    for q in single:
        lens = [len(o["t"]) for o in q["options"]]
        mx = max(lens)
        if lens.count(mx) == 1:
            ai = next(i for i, o in enumerate(q["options"]) if o["k"] == q["answer"])
            if lens[ai] == mx:
                longest += 1
    avg_correct = sum(len(o["t"]) for q in single for o in q["options"] if o["k"] == q["answer"]) / len(single)
    avg_distract = sum(len(o["t"]) for q in single for o in q["options"] if o["k"] != q["answer"]) / (len(single) * 3)

    lens = [len(q["answer"]) for q in multi]
    len_dist = [{"len": n, "n": sum(1 for x in lens if x == n)} for n in (2, 3, 4, 5)]
    all5 = sum(1 for q in multi if q["answer"] == "ABCDE")
    incl = [q for q in multi if "包括" in q["stem"]]

    return {
        "judge": {
            "total": len(judge),
            "yes": sum(1 for q in judge if q["answer"] == "√"),
            "no": sum(1 for q in judge if q["answer"] == "×"),
            "bands": bands,
            "signals": signals,
        },
        "single": {
            "total": len(single),
            "negCount": len(neg),
            "negRate": round(len(neg) / len(single) * 100),
            "longestN": longest,
            "longestRate": round(longest / len(single) * 100),
            "avgCorrectLen": round(avg_correct, 1),
            "avgDistractorLen": round(avg_distract, 1),
            "aboveCount": 0,
        },
        "multi": {
            "total": len(multi),
            "avgLen": round(sum(lens) / len(lens), 2),
            "twoCount": sum(1 for n in lens if n == 2),
            "all5": all5,
            "all5Rate": round(all5 / len(multi) * 100),
            "lenDist": len_dist,
            "inclAll5Rate": round(sum(1 for q in incl if q["answer"] == "ABCDE") / len(incl) * 100) if incl else 0,
            "inclCount": len(incl),
        },
        "note": "真实考试会把选项顺序打乱，所以这里所有结论都不依赖 A / B / C / D 的位置；涉及字母的只是「本站题库」里的定位方式。",
        "traps": TRAPS,
        "rules": RULES,
        "tactics": TACTICS,
    }


def main():
    memo = parse_memo()
    theory = json.load(open(THEORY, encoding="utf-8"))
    practical = json.load(open(PRACTICAL, encoding="utf-8"))
    stats = theory_stats(theory)

    chapters = []
    seen = []
    for row in memo:
        if row["chapter"] not in seen:
            seen.append(row["chapter"])
            chapters.append({"name": row["chapter"], "rows": []})
        chapters[-1]["rows"].append(row)

    tips = build_tips(theory)
    data = {
        "memo": chapters,
        "memoCount": len(memo),
        "stats": stats,
        "pitfalls": PITFALLS,
        "tips": tips,
        "practicalCount": len(practical),
        "blankCount": sum(len(t["blanks"]) for t in practical),
    }
    json.dump(data, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("memo rows", len(memo), "chapters", [c["name"] for c in chapters])
    print("traps", len(tips["traps"]), "judge signals", len(tips["judge"]["signals"]))
    print(json.dumps(tips["judge"]["bands"], ensure_ascii=False))
    print(json.dumps({k: v for k, v in tips["single"].items() if k != "negPositions"}, ensure_ascii=False))
    print(json.dumps(tips["multi"], ensure_ascii=False))


if __name__ == "__main__":
    main()
