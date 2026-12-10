# Europe Travel · 欧洲旅行 skill

[English](README.md) · **中文**

**一个会记住你口味的欧洲旅行 AI skill。** 一个总入口：读你的旅行档案，给每次旅行建上下文，同一个地方一个月内问了两次就给它建档案，然后把具体的查询交给四个模块：

| 模块 | 做什么 | 示例 |
|---|---|---|
| **city-culture** 城市文艺行程 | 欧洲中大型城市排几天行程：官方旅游网站按口味筛选、这几天的展览、大型演唱会和英语脱口秀、主题 free walking tour、本地电影和书 | [伦敦 2027 复活节](https://htmlpreview.github.io/?https://github.com/JialiNong/europe-travel-skill/blob/main/europe-travel/modules/city-culture/examples/london-2027-03.html) |
| **town-stay** 小镇住宿 | 小镇 + 公交 1 小时圈内的村子一起找住宿，Booking 和 Airbnb 比价，周边户外教练和 komoot 高分徒步 | [Garmisch-Partenkirchen](https://htmlpreview.github.io/?https://github.com/JialiNong/europe-travel-skill/blob/main/europe-travel/modules/town-stay/examples/garmisch-2027-01.html) |
| **route** 交通路线 | 比价网站搜不到的走法：两端扩展枢纽、夜车、白天大巴越过贵的门户城市、官网真实票价 | [莱比锡 → 维也纳](https://htmlpreview.github.io/?https://github.com/JialiNong/europe-travel-skill/blob/main/europe-travel/modules/route/examples/leipzig-vienna.html) |
| **hostel** 青旅比价 | 一个城市所有青旅的女生间，逐家对比 Booking、Hostelworld、官网、Airbnb 和 Google 上的其他渠道 | [伯尔尼（虚构数据）](https://htmlpreview.github.io/?https://github.com/JialiNong/europe-travel-skill/blob/main/europe-travel/modules/hostel/examples/bern-demo.html) |

总入口自己还做两件事：**多城市长线大框架**（「第一次去英国，先伦敦和爱尔兰」：顺序、每站几晚、每站用哪个模块），以及**旅行复盘**（记下让你开心、治愈的时刻，下次推荐时去找类似的）。

适用于 Claude、Claude Code、Cursor、Codex、ChatGPT、Gemini 等能上网的 AI agent。

> 这个仓库合并了之前的三个仓库 [europe-route-finder-skill](https://github.com/JialiNong/europe-route-finder-skill)、[europe-town-stay-finder-skill](https://github.com/JialiNong/europe-town-stay-finder-skill)、[europe-city-culture-planner-skill](https://github.com/JialiNong/europe-city-culture-planner-skill)，以及一个没发布过的青旅比价 skill。每个模块的流程、schema、模板和示例都原样保留。

---

## 怎么工作

1. **读档案**：你是什么样的旅行者——住哪、有什么车票、不坐夜间大巴、青旅住什么房型、城市里喜欢什么，以及「开心和治愈的时刻」。没有档案就问一轮（最多 6 个问题）再建。
2. **分派**：城市、小镇、怎么去、青旅床位，还是一整条多城市路线。一次要好几样时按顺序做：先交通（到达时间影响行程头尾），再城市，再住哪。
3. **这次旅行的上下文**：日期、各站、预算和**这次特有的条件**（「这次和朋友一起」）写在 `trip.md` 里，模块不再重复问；它优先于永久档案。
4. **反复问的地方建档案**：每次查询记一行进 `history.jsonl`。同一个地方 30 天内第二次出现，就建地点档案：问过什么、看中什么、否掉什么（否掉的不再推荐）。
5. **运行模块**：完整按它的 `MODULE.md` 做，最后只提一个最自然的下一步（例如路线里有中途过夜 → 比一下那个城市的青旅）。

## 档案不放在仓库里

档案和旅行记录是个人信息，所以从不放在 skill 目录里（更新时会被覆盖，仓库也是公开的）。三个位置按顺序（写入用 1、2 里第一个存在的；`profile.md` 从第一个有这个文件的位置读）：

1. 环境变量 `EUROPE_TRAVEL_HOME` 指向的文件夹
2. `~/.europe-travel/`
3. skill 里的 `europe-travel/user/`（打包上传到 Claude 用，不进 git）

```
<数据目录>/
├── profile.md          永久：固定情况、口味、开心和治愈的时刻、踩过的坑
├── history.jsonl       每次查询一行
├── places/<地点>.md    地点档案
└── trips/<旅行 id>/    trip.md + 这次旅行生成的所有页面
```

想在多台设备、多个 agent 之间共用，把 `EUROPE_TRAVEL_HOME` 指到 iCloud 或 Obsidian 文件夹。模板和格式见 [`europe-travel/memory/`](europe-travel/memory/)。作者自己的档案作为示例放在 [`examples/profile-jiali.md`](europe-travel/examples/profile-jiali.md)，agent 不会把它当成别人的档案。

## 安装

```bash
git clone https://github.com/JialiNong/europe-travel-skill.git
cd europe-travel-skill
npm run init                      # 建 ~/.europe-travel/ 和一份空档案（也可以让 agent 问你几个问题来建）
# 或者从示例开始改：
node europe-travel/scripts/travel.mjs init --from europe-travel/examples/profile-jiali.md
```

| Agent | 怎么用 |
|---|---|
| **Claude Code** | 打开仓库即可，会自动读 `CLAUDE.md` 和 `.claude/skills/europe-travel`；或者把 `europe-travel/` 复制到 `~/.claude/skills/`。 |
| **Claude（网页 / 桌面端）** | `npm run package`，把 `europe-travel.zip` 作为 skill 上传。想带上自己的档案，先把它复制到 `europe-travel/user/profile.md`（这样 zip 里就有你的个人信息，别分享给别人）。之前装过四个独立的旅行 skill 的，先删掉，免得它们抢同一个请求。 |
| **Cursor / Codex / Gemini CLI** | 打开仓库即可，`AGENTS.md`、`.cursor/rules/`、`GEMINI.md` 会把 agent 指到总入口。 |
| **ChatGPT** | 把 zip 上传到自定义 GPT 或带代码解释器的对话里；Python 渲染脚本只用标准库。 |

## 设计取舍

| 决定 | 原因 |
|---|---|
| **一个总入口 + 四个模块**，而不是四个 skill | 分开时 agent 要猜触发哪个，每个都重新问一遍同样的问题。总入口读一次上下文再传下去；模块仍然可以单独用。 |
| **两层记忆：永久档案 + 每次旅行的上下文** | 「我从不坐夜间大巴」和「这次和朋友一起」是两种事实，混在一起会让一次性的例外带到以后的旅行里。 |
| **问第二次才建地点档案**（30 天内 2 次） | 大多数地方只问一次，每次都建文件会把真正重要的几个淹没。 |
| **把开心和治愈的时刻当数据** | 推荐理由能指向具体的经历（「像哥本哈根的港口轮渡那次」），而不是泛泛的类别；每次复盘后会更准。 |
| **agent 只写数据，固定模板渲染页面** | 省 token、每次版式一致；所有模块的文本字段都过同一个 HTML 白名单（只留 `<b> <i> <a> <br>`，链接只允许 http(s)），抓来的文字不能往分享出去的页面里注入脚本。 |
| **零依赖工具** | 每个模块有 `render.mjs` / `render.py`，一个总渲染脚本按 JSON 自动选模块，`travel.mjs` 管数据目录。Node 18+ 或 Python 3 标准库。 |
| **安全规则** | 不下单、不付款、不登录、不填写个人信息；不绕过验证码；只用网站的普通网页界面。没核实的价格会标出来。 |

## 还没做的

- 青旅比价页只有中文，而且只比女生间；另外三个页面都是中英双语。
- 多城市长线大框架只在对话里回答，还没有页面模板。

## License

MIT
