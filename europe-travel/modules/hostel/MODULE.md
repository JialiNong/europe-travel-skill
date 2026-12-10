<!-- 这是 europe-travel 的 hostel 模块。由总入口 SKILL.md 分派过来；也可以单独用。 -->
# 欧洲青旅多人间比价（Hostel Finder）

## 这个模块做什么

同一张青旅床位，在 Booking、Hostelworld、青旅官网、Airbnb，以及 Google 地图价格面板里出现的其他渠道（Agoda、Trip.com、Expedia 等）价格常常不一样，差几欧到十几欧；官网有时还有会员价或「直订价保证」。手动一家家对比很费时间。

这个模块：**先列出城市里所有青旅（或用户指定的几家），只看用户要的那种多人间（下面叫「目标房型」）的一张床，逐个渠道查同一日期的价格，汇总成一个比价页**：卡片列表 + 渠道总览表 + 位置示意图，点任意一家打开弹框看每个渠道的房型、价格、评分、取消政策和链接。

## 目标房型

JSON 顶层的 `dormType` 决定比哪种床位，页面上的文字（「女生间」「混合间」「多人间床位」）跟着自动变：

| `dormType` | 比什么 | 什么算结果 |
|---|---|---|
| `female` | 女生间 | 只有女生间；只有混合间的青旅放进 `excluded`，写「只有混合间（最低 X€/晚）」作参考 |
| `mixed` | 混合间 | 只有混合间 |
| `any` | 任何多人间床位 | 女生间和混合间都算，每家报最便宜的那种，`room` 里写清是哪种 |

**怎么定**：用户这次说了就按这次的（写进 `trip.md`）；没说就按 `profile.md`「住宿偏好」里的青旅房型（「只住女生间」→ `female`；「女生间优先，没有再看混合间」→ `female`，只有混合间的青旅在 `excluded` 里写出混合间价格；「都行」→ `any`）；档案里也没写，就在第 0 步一起问一句，用户不在就用 `any` 并在页脚写明。私人房都不算结果。

## 用户的固定情况

总入口 `SKILL.md` 第 1 步已经读好了永久档案 `profile.md`、这次旅行的 `trip.md` 和（有的话）地点档案。这个模块还用到其中的：

- **Booking 会员等级**：写了 Genius 时，Booking 的价格在 note 里写「公开价，登录 Genius 后可能更低」。没写时只写「公开价」。
- 默认 **1 人、1 张床**。
- 地点档案里否掉过的青旅不再推荐（放进 `excluded` 写「你之前否掉过：原因」），看中过的排进来重新查价。
- 怎么到这个城市不归这个模块管，用 **route 模块**；小镇住宿（含周边村子、Airbnb 整套等）用 **town-stay 模块**。

## 语言

- 和用户对话用用户自己的语言。
- **页面默认中英双语**，和其他模块一样：JSON 顶层写 `"languages": ["zh", "en"]` 和 `"lang"`（默认先显示哪种，见 `profile.md` 的「页面语言」，没写就用用户的语言），每个文本字段写成 `{"zh": "…", "en": "…"}`。页面右上角有「中文 / EN」切换按钮和「导出 / 打印 PDF」，浏览者的选择会被记住；链接后面加 `?lang=en` 可以直接打开英文版。
- 两种语言的内容必须一致：数字、价格、时间、链接完全相同，只翻译文字；青旅名、地名、平台上的房型原名（`room`）保留原文。`channel` 里的「官网」写成 `{"zh": "官网", "en": "Official site"}`。
- 用户只要一种语言，或者想省 token 时，直接写普通字符串，页面就不显示切换按钮。

## 第 0 步：确认输入

| 项 | 说明 | 缺失时 |
|---|---|---|
| 城市 **或** 青旅名字 | 给城市 = 查全城青旅；给一家或几家青旅名 = 只比这几家 | 必须问 |
| 入住 / 退房日期 | 价格完全取决于日期 | 必须问 |
| 目标房型 | 见上面「目标房型」 | 按 `trip.md` → `profile.md`；都没有就问 |
| 床位数 | | 默认 1 |
| 参考点 | 算距离用，默认城市主火车站（Hbf / Gare / Centrale / Central） | 用默认，写在页脚 |
| 每晚预算、硬性要求 | 例如必须有厨房、要有储物柜、要房内卫浴 | 没说就不加，只在卡片上写出设施 |

缺的项合并成一次提问（有提问工具就用，例如 Claude 的 AskUserQuestion）。用户先只给城市、说日期之后再给时，先等日期，不要先按随便某个日期查价。

## 第 1 步：列出城市里的所有青旅（只给青旅名时跳过）

从这几个来源各列一遍，按名字 + 地址合并去重：

1. **Hostelworld 城市页**：搜城市名，带上入住日期，列表最全，也能看到每家的最低床位价（这个最低价常常不是目标房型，不能直接用）。
2. **Booking**：搜索页加「青年旅舍」筛选，`https://www.booking.com/searchresults.en-gb.html?ss=<城市>&checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&group_adults=1&no_rooms=1&group_children=0&selected_currency=EUR&nflt=ht_id%3D203`（`ht_id=203` 是 Hostels）。核对页面标题里的地名是不是这个城市。
3. **Google 地图**：搜「hostel <城市>」，再用当地语言搜一次（Jugendherberge / Hostel、auberge de jeunesse、ostello、albergue、hostel），往下滚把结果看完。
4. **国家青年旅舍协会**（HI 系）：德国 DJH、瑞士 Swiss Youth Hostels、奥地利 ÖJHV / ÖJHW、法国 HI France、意大利 AIG 等的城市页，这些青旅有时不上 Hostelworld。

去掉：已永久关闭的、名字叫 hostel 但只有私人房的（写进排除列表，一句话原因）。离参考点公共交通超过 40 分钟的郊区青旅也列进排除，除非它特别便宜（写出价格让用户自己判断）。

**青旅很多时（大城市 15 家以上）**：每家都要先确认有没有目标房型、这几晚有没有空（第 2 步里 Hostelworld 或 Booking 任意一个渠道看到就算）；然后按目标房型最低价排序，**前 15 家做完整的多渠道比价**，其余有目标房型的放进排除列表，写「排在 15 名以外，<渠道> 目标房型 X€/晚」并给链接，用户想看可以再查。

**只给青旅名时**：在 Google 地图找到这家，确认城市和地址（同名青旅很多，例如 Generator、a&o、Meininger、St Christopher's 在多个城市都有），直接做第 2 步。

## 第 2 步：逐家逐渠道查目标房型价格

### 怎么认出房型

- **女生间**：房型名里有 Female / Women / Ladies / Girls（英）、Frauen / Damen / Mädchen（德）、féminin / femmes / filles（法）、femminile / donne（意）、femenino / mujeres / chicas（西）。
- **混合间**：写 Mixed / Mixte / Gemischt，或者是多人间但没写性别的，都按混合间处理。
- 房型名记原文（例如「Bed in 6-Bed Female Dormitory Room」）写进各渠道的 `room`；这家的目标房型描述（几人间、是否房内卫浴、床位有没有帘子）写进 `dorm`。

### 各渠道

用浏览器打开（Claude 里按用户的首选浏览器设置），每个渠道都用同一组日期、1 位成人、欧元。

- **Booking**：打开这家的属性页（URL 带 `checkin`、`checkout`、`group_adults=1`、`selected_currency=EUR`），在房型表里找目标房型。记：1 张床全部晚数的**总价（含税费）**、「不含城市税」之类的提示、取消政策、付款方式、评分和评价数（如「8.6 (1,240)」）。
- **Hostelworld**：属性页带上日期，在「Rooms」里找 Female Dorm。Hostelworld 显示的是每晚每床的价格；记总价、取消政策（Hostelworld 常见「入住前 X 天免费取消」或不可退）、订金比例（例如订金 15%、余款到店付）、Hostelworld 评分和评价数。
- **官网**：从 Google 地图的「网站」或 Hostelworld / Booking 页面里的名字找到官网，进它的预订引擎（常见 Cloudbeds、Mews、Little Hotelier、Sirvoy、HotelRunner、Seekda 等），选同样的日期找目标房型。注意：
  - HI 系青旅（DJH、Swiss Youth Hostels 等）常有**会员价 / 非会员附加费**，或者要求必须是会员：记非会员的实际价格，会员价写进 note。
  - 官网写的「直订价保证」「直订 9 折」「直订含早餐」写进 note。
  - 预订引擎打不开或要邮件询价：状态 `not-found`，写清楚怎么联系。
- **Airbnb**：在 Airbnb 搜这家青旅的名字，再在城市搜索里筛「合住房间」（shared room）看一遍。很多青旅不上 Airbnb，没找到写 `not-listed`。找到的话记总价（已含清洁费和服务费）、评分和评价数。
- **Google 地图上的预订渠道**：在 Google 地图打开这家青旅，在价格面板（「查看价格 / Check availability」）里设好日期，看列出的所有渠道（官方网站、Booking、Hostelworld、Agoda、Trip.com、Expedia、Hotels.com 等）。
  - Google 显示的价格是**这家最便宜的房型**，经常是混合间或私人房，不能直接当目标房型价格。上面已经查过的渠道不用重复；**没查过的渠道点进去，在那个网站上确认目标房型的价格**，确认到了就按正常渠道记，`via` 写「Google 地图」。
  - 点进去也找不到目标房型价格的：状态 `unverified`，`perNight` 写 Google 显示的价格，note 写「Google 显示的最低价，未确认是目标房型」。页面会把它显示成「≈X€?」，不参与最低价比较。
  - Google 价格面板里的「官方网站」就是官网渠道，和上面的官网合并成一项，不要重复列。

### 每个渠道的状态

| status | 意思 |
|---|---|
| `ok`（默认，可不写） | 查到了目标房型价格 |
| `no-match` | 这个渠道上没有目标房型（例如要女生间，只卖混合间或私人房）；旧写法 `no-female` 也认 |
| `sold-out` | 有目标房型，但这几晚满房 |
| `not-listed` | 这家青旅不在这个渠道上 |
| `not-found` | 应该有，但没查到（页面打不开、要邮件询价等） |
| `blocked` | 遇到验证码 / 要登录 / 被拦截 |
| `unverified` | 只有 Google 给出的价格，未确认是目标房型 |

### 共同规则

- **价格统一成欧元，含全部税费**；城市税单独写进 `cityTax`（「约 4€/晚，到店付」或「已含在价格里」）。非欧元国家（瑞士 CHF、英国 GBP、捷克 CZK、匈牙利 HUF、波兰 PLN、丹麦 DKK、瑞典 SEK、挪威 NOK）能选欧元就选欧元；只能显示当地货币的，按查询当天汇率换算，note 写原价（如「原价 CHF 64」）。
- 只写 `total` 或只写 `perNight` 都可以，页面会按晚数互推。
- 同一家青旅不同渠道卖的目标房型大小可能不同（4 人间 vs 8 人间），每个渠道的 `room` 写清楚，差别大的在 note 里点出来。
- 每家记坐标（Google 地图 URL 里 `@纬度,经度` 的前两个数），写进 `lat` / `lng`，页面会画位置示意图并算到参考点的直线距离；再写一句实际怎么到车站（`toStation`，如「步行 6 分钟到 Hbf」「电车 12 号 4 分钟」）。
- 评分：每个渠道的评分写在各自的 `rating` 里，页面自动取评价数最多的那个作为这家的评分；10 分制换算后低于 7.5 的会自动标「评分偏低」。
- 遇到验证码、要登录或被拦截：**不要绕过**，不要在页面里批量调用平台接口；标 `blocked` 并给出链接让用户自己看。
- **绝不下单，不填写任何个人或支付信息，不登录。**

## 第 3 步：排序和结论

`hostels` 数组的顺序就是**推荐顺序**（页面上的编号 #1、#2… 按这个顺序固定，用户在页面上换排序时编号不变）：

1. 先放有目标房型可订、10 分制评分 ≥ 8.0 的，按最低目标房型价格从低到高；价格差 3€ 以内时，离参考点近、评分高的排前面。
2. 再放评分 7.5–7.9 的，最后放 < 7.5 的。
3. 所有渠道都没有可订价格（全是满房 / 未确认）的不放进 `hostels`，放进 `excluded`。

顶部结论（`verdict.items`）写：最便宜的一家和它的最低渠道、评分最高的一家、位置最方便的一家，各一句；官网 / 某个渠道明显比别处便宜的写出来（例如「官网直订比 Booking 便宜 4€」）。`verdict.alerts` 写需要注意的：Google 价格未确认、某渠道被拦截没查到、这几晚整体偏贵、目标房型很少等。

## 第 4 步：输出 JSON，用固定模板渲染比价页

页面的样式、排版和交互（排序、弹框、地图）都固定在 `template/` 里，**不要手写 HTML、CSS 和 JS**。只按 `schema/hostel.schema.json` 写一份 JSON，再用脚本渲染。字段不确定怎么写时，照着 `examples/bern-demo.json` 写（中英双语、女生间；青旅和价格全部虚构）。文件名用城市和日期，例如 `bern-hostels-2026-12-18.json`；JSON 顶层可以加 `"module": "hostel"`，方便总渲染脚本识别。

- 页面自动计算：每晚价 / 总价互推、每家的最低价渠道和其他渠道比它贵多少、全城最低和评分最高的标签、到参考点的直线距离、顶部统计（查过几家、几家有目标房型、最低每晚多少）、渠道总览表里的最低价标绿。
- **弹框**：点卡片、总览表的一行或地图上的圆点，打开这家的详情弹框（目标房型描述、设施、早餐、城市税、各渠道从低到高的价格、取消政策、链接、注意事项）。
- 标「html」的字段只保留 `<b> <i> <a> <br>` 等行内标签，链接只允许 http(s)，其他会被去掉。

### 渲染

在这个模块的目录（`modules/hostel/`）下运行，或者在仓库根目录用 `node europe-travel/scripts/render.mjs <json>`：

```bash
node scripts/render.mjs path/to/bern-hostels-2026-12-18.json      # Node 18+
python3 scripts/render.py path/to/bern-hostels-2026-12-18.json    # 只用标准库
```

生成的 HTML 是一个独立文件，样式和脚本都内联了。脚本会先检查必需字段，有问题会报出是哪一家哪个渠道的哪个字段。

### 交给用户

- **Claude（claude.ai / Claude 桌面端 / Claude Code）**：把渲染出的 HTML 用 Artifact 发布（icon 用 `bed`；同一次查询改版时发布到同一个链接，并把 `version` 加 1）。不需要再加载 `artifact-design` skill。
  - 当前环境里没有 `scripts/`（例如只同步了 SKILL.md）时：写一个小外壳（`<link rel="stylesheet" href="style.css">`、`<div id="app" class="wrap"></div>`、`<script type="application/json" id="hostel-data">…JSON…</script>`、`<script src="render.js"></script>`），发布时用 `files` 从模板 Artifact 复制这两个文件：`{"render.js": {"artifact": "https://claude.ai/artifact/FKBaAFoWiqhzNmjdFZPiW5", "path": "render.js"}, "style.css": {"artifact": "https://claude.ai/artifact/FKBaAFoWiqhzNmjdFZPiW5", "path": "style.css"}}`。注意：那个模板 Artifact 里的 `render.js` 是旧版（只有中文、只认女生间、**没有 HTML 白名单**），能跑脚本时一定用本仓库的版本。
- **Cursor、Codex、Gemini CLI 等在本地运行的 agent**：把 JSON 和 HTML 存进这次旅行的文件夹 `<数据目录>/trips/<旅行 id>/`（见 `SKILL.md`「数据目录」），并在 `trip.md` 的「产出」里记一行，告诉用户文件路径。
- **ChatGPT（代码解释器）等只能上传文件的环境**：用 `python3 scripts/render.py` 渲染，把 HTML 作为文件发给用户下载。
- **完全不能运行代码的环境**：把 JSON 发给用户，并告诉用户在本地运行上面的渲染命令。

### JSON 字段

标「html」的字段可以用 `<b>`、`<i>`、`<a href=…>`、`<br>`，其他字段是纯文本。

| 字段 | 说明 |
|---|---|
| `module` | 可选，写 `"hostel"` |
| `languages` / `lang` | 内容包含的语言 / 默认先显示哪种，见「语言」一节 |
| `dormType` | `female` / `mixed` / `any`，见「目标房型」；不写时按 `any` |
| `title` / `version` | 页面标题 / 版本号 |
| `city` / `heading` / `eyebrow` | 城市；`heading`、`eyebrow` 可覆盖默认标题（按 `dormType` 自动生成，例如「Bern 青旅女生间」） |
| `dateLabel` / `checkin` / `checkout` / `nights` / `beds` | 日期文字（如「12 月 18–20 日（周五–周日）」）、日期、晚数、床位数 |
| `currency` | 默认「€」 |
| `queriedAt` | 查询时间；页脚自动加「价格是查询时的快照、Booking 是未登录的公开价」 |
| `reference` | 参考点 `{name: "Bern Hbf", lat, lng}`，用于距离、排序和地图 |
| `intro` | html，页头说明 |
| `verdict.items` / `verdict.alerts` | html 数组：结论 / 提示框 |
| `hostels[]` | 按推荐顺序：`{name, area, address, lat, lng, toStation, dorm, facilities[], breakfast, cityTax, checkinTime, tag, oneLiner, officialUrl, mapsUrl, rating, summary(html), offers[], notes(html 数组)}`。`tag` 写特点（「老城里」「离车站最近」），不要写「最便宜」「评分最高」，这两个会自动标；`oneLiner` 是卡片底部一句话；`rating` 一般不写，自动取评价数最多的渠道 |
| `hostels[].offers[]` | 每个渠道一项：`{channel, status, room, perNight, total, rating, cancel, payment, via, url, note(html)}`。`channel` 用「Booking」「Hostelworld」「官网」（双语写 `{"zh": "官网", "en": "Official site"}`）「Airbnb」这四个固定写法（总览表按这四列排），其他渠道写平台名（Agoda、Trip.com…），会归到「其他渠道」列；`rating` 写成「8.6 (1,240)」 |
| `matrixNote` | html，渠道总览表下的说明 |
| `excluded[]` / `excludedTitle` | 没列进比价的青旅：`{name, url, why(html)}`（只有混合间、满房、太远、排在 15 名以外、已关闭） |
| `footer.paragraphs` / `footer.links` | html 数组：青旅名单的来源、假设（参考点、汇率、评分换算）、没查到的渠道和原因 / 链接行，每行 `[{text, url}, …]` |

## 最后回复

交付后在对话里用三四句话说：推荐哪一家、在哪个渠道订最便宜、多少钱一晚，以及需要用户自己再看一眼的地方（Booking 登录后的 Genius 价、被拦截的渠道、未确认的 Google 价格）。不要把表格再贴一遍。