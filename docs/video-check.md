# 12 月实战视频抽帧测试

2026-12-20，线上版本 9a86f25。8 段公开视频取到 99 帧。选用其中 7 段视频的 22 张画面。另一段为桌面窗口且采样点没有完整商店。新帧均未用于训练。只记录测试数据和原视频时间点。

## 结论

- 18 张只提示核对，3 张未生成分析，1 张建议升本。升本样本的 3 金读对了，但实际升级费为 11，网站读成 1。独立复测再次出现相同错误，且场上干员全部漏读。没有一张可以直接采用操作建议。
- 资金正确 12/22。回合数正确 4/19，另 3 张的游戏界面显示问号，剔除出回合分母。无分析计作漏读。
- Edge 模拟 412 × 915 手机，每帧新开一局，按批复用页面。从选择图片到结果卡可见，19 张出卡的中位数 3.05 秒，包含核对提示。无分析的耗时含等待卡片超时，不参与中位数。
- 输入宽度 540 或 640 像素，涵盖冰面、沙地、工业地面、蓝色主题、黑边、模拟器标题栏、字幕和奖励浮层。此次是低清压力测试，不代表游戏原生截图。未逐名标注视频干员，不能给出身份准确率。

## 两组对照

1. BV1QTU7z3Erd 的三帧去除顶部 14 像素标题栏，BV1t5ULzfEpL 三帧去除上下黑边。回合数读对从 0/6 提升到 4/6，资金均为 6/6，仍未完整读出商店。
2. 原有三张开发截图缩为 640 × 360，32 名干员中自动确认 31 名，但仅输出 6 个商品名，原尺寸同版可输出 15 个。低清文字和界面定位需要单独改进。

## 逐帧结果

前两项按人工读数 / 网站读数列出。商品列为原始识别名称，不保证正确。横线表示未读出。BV1s9UVzWEC7 第 2491 秒为三选一奖励浮层，单独作为异常输入纳入压力测试。

| 视频与秒数 | 回合 | 资金 | 读出的商品名 | 结果 | 秒 |
|---|---|---|---|---|---|
| [BV1wSUEzaE72 · 398s](https://www.bilibili.com/video/BV1wSUEzaE72/?t=398) | 4 / — | 0 / 0 | — | 核对 | 3.85 |
| [BV1wSUEzaE72 · 1559s](https://www.bilibili.com/video/BV1wSUEzaE72/?t=1559) | 10 / — | 3 / 3 | 初雪、波登可 | 核对 | 3.15 |
| [BV1wSUEzaE72 · 2554s](https://www.bilibili.com/video/BV1wSUEzaE72/?t=2554) | 14 / 1 | 6 / 6 | — | 核对 | 4.40 |
| [BV1QTU7z3Erd · 561s](https://www.bilibili.com/video/BV1QTU7z3Erd/?t=561) | 5 / — | 4 / 4 | — | 核对 | 3.05 |
| [BV1QTU7z3Erd · 726s](https://www.bilibili.com/video/BV1QTU7z3Erd/?t=726) | 6 / — | 3 / 3 | — | 升本 | 2.75 |
| [BV1QTU7z3Erd · 1716s](https://www.bilibili.com/video/BV1QTU7z3Erd/?t=1716) | 11 / — | 4 / 4 | — | 核对 | 2.81 |
| [BV1t5ULzfEpL · 76s](https://www.bilibili.com/video/BV1t5ULzfEpL/?t=76) | 1 / — | 4 / 4 | — | 核对 | 1.86 |
| [BV1t5ULzfEpL · 1421s](https://www.bilibili.com/video/BV1t5ULzfEpL/?t=1421) | 9 / — | 2 / 2 | — | 核对 | 2.85 |
| [BV1t5ULzfEpL · 1997s](https://www.bilibili.com/video/BV1t5ULzfEpL/?t=1997) | 11 / — | 8 / 8 | — | 核对 | 3.39 |
| [BV18UULzvELP · 2434s](https://www.bilibili.com/video/BV18UULzvELP/?t=2434) | 14 / — | 0 / — | — | 无分析 | 4.67 |
| [BV18UULzvELP · 2592s](https://www.bilibili.com/video/BV18UULzvELP/?t=2592) | 未知 / — | 3 / — | 初雪 | 核对 | 2.56 |
| [BV18UULzvELP · 2750s](https://www.bilibili.com/video/BV18UULzvELP/?t=2750) | 未知 / — | 1 / — | — | 无分析 | 2.87 |
| [BV1SAUVztEme · 1112s](https://www.bilibili.com/video/BV1SAUVztEme/?t=1112) | 8 / — | 11 / — | — | 核对 | 4.41 |
| [BV1SAUVztEme · 1633s](https://www.bilibili.com/video/BV1SAUVztEme/?t=1633) | 10 / — | 0 / — | 山 | 核对 | 2.32 |
| [BV1SAUVztEme · 2676s](https://www.bilibili.com/video/BV1SAUVztEme/?t=2676) | 14 / — | 0 / — | — | 无分析 | 3.30 |
| [BV1JcC1zHEi7 · 733s](https://www.bilibili.com/video/BV1JcC1zHEi7/?t=733) | 6 / 6 | 0 / 0 | 拜松 | 核对 | 3.69 |
| [BV1JcC1zHEi7 · 1650s](https://www.bilibili.com/video/BV1JcC1zHEi7/?t=1650) | 10 / 10 | 0 / 0 | 水月 | 核对 | 2.34 |
| [BV1JcC1zHEi7 · 1955s](https://www.bilibili.com/video/BV1JcC1zHEi7/?t=1955) | 11 / — | 0 / 0 | 杰克 | 核对 | 2.52 |
| [BV1s9UVzWEC7 · 1144s](https://www.bilibili.com/video/BV1s9UVzWEC7/?t=1144) | 8 / 8 | 10 / — | — | 核对 | 3.84 |
| [BV1s9UVzWEC7 · 1818s](https://www.bilibili.com/video/BV1s9UVzWEC7/?t=1818) | 11 / 111 | 0 / — | 莎草 | 核对 | 2.36 |
| [BV1s9UVzWEC7 · 2491s](https://www.bilibili.com/video/BV1s9UVzWEC7/?t=2491) | 14 / 14 | 17 / 7 | — | 核对 | 3.11 |
| [BV1s9UVzWEC7 · 2828s](https://www.bilibili.com/video/BV1s9UVzWEC7/?t=2828) | 未知 / — | 5 / — | — | 核对 | 3.30 |

## 高清画面复测

从 12 月公开视频封面中选择 13 张 1920 × 1080 和 1 张 2275 × 1280 的实战图，均使用封面原文件。12 张完整商店用于逐格统计，另两张左右被裁掉，余额均未识别。见 [样本编号和人工标注](hd-cases.json)。这批图片用于调试，没有作为独立盲测集。未标注的空格、购买遮罩及不可购买位置不计入商品分母。

| 12 张完整商店 | 改动前 | 线上复测 |
|---|---:|---:|
| 余额 | 12/12 | 12/12 |
| 商品名称 | 49/63 | 63/63 |
| 商品价格 | 22/63 | 63/63 |
| 名称和价格同时正确 | 18/63 | 63/63 |

头像分类器只看图片时，在 55 个可读的干员格中首选正确 43 个。网页优先使用文字，结合价格、标签和头像。主要提升来自修正卡片变灰后的主题判断和价格位置。未新增数字模型。完整商店中仍有 8 张显示核对，4 张给出购买预估。Edge 模拟手机上传至操作卡出现的中位数为 2.84 秒，最慢 5.57 秒，包括核对提示。

两张 2800 × 1260 回归原图在线耗时 4.20 和 2.61 秒。第 9 和第 7 回合分别有 3 和 2 处小人未确认。原图与 720、1080 像素高度的缩放对照均读对 11 件商品和两张图的余额、回合及升本费。缩放对照仅在本地运行。这两张图的装备栏为空，不能用于衡量非空装备栏准确率。

## 12 月 20 日战场与中后期搜索复测

对照版本为 9bd4922。抽取另一批 B 站公开投稿中展示休整期的高清封面，排除了上一批 BV 号。图片至少 1280 × 720，包含沙地、冰面和工业地图。没有拿到高清播放流，这批只测封面。部分样本参与调试，未用于训练。

本地生产构建，Edge 模拟 412 × 915 手机，每张新开一局，复用页面。从选择文件计时至操作卡出现，包含提示核对的情况。每版每张测一次，受缓存和机器负载影响。

| 来源 | 分辨率 | 待确认（旧 → 新） | 毫秒（旧 → 新） | 新版战场自动人数 | 新版待机自动人数 |
|---|---|---|---|---|---|
| [BV12gyXzHEht](https://www.bilibili.com/video/BV12gyXzHEht/) | 1920 × 1080 | 8 → 7 | 3730 → 4425 | 2 | 8 |
| [BV131k9z8E22](https://www.bilibili.com/video/BV131k9z8E22/) | 1920 × 1080 | 6 → 5 | 4651 → 3765 | 6 | 5 |
| [BV15C19zkEQS](https://www.bilibili.com/video/BV15C19zkEQS/) | 1920 × 1080 | 9 → 4 | 4055 → 2780 | 4 | 5 |
| [BV1TpCuzhEFV](https://www.bilibili.com/video/BV1TpCuzhEFV/) | 1920 × 1080 | 6 → 3 | 2660 → 2691 | 2 | 8 |
| [BV1bDyazeEML](https://www.bilibili.com/video/BV1bDyazeEML/) | 1920 × 1080 | 8 → 0 | 5170 → 2802 | 8 | 8 |
| [BV1br1oz6EEx](https://www.bilibili.com/video/BV1br1oz6EEx/) | 1920 × 1080 | 8 → 7 | 3720 → 3297 | 7 | 4 |
| [BV1ePC8zPEo9](https://www.bilibili.com/video/BV1ePC8zPEo9/) | 1920 × 1080 | 4 → 2 | 2971 → 2553 | 4 | 4 |
| [BV1nM18zEE4S](https://www.bilibili.com/video/BV1nM18zEE4S/) | 1920 × 1080 | 7 → 5 | 3162 → 3109 | 4 | 4 |
| [BV1tL1MzPEPc](https://www.bilibili.com/video/BV1tL1MzPEPc/) | 1920 × 1080 | 10 → 4 | 5167 → 2986 | 5 | 8 |
| [BV1tfyizyEjh](https://www.bilibili.com/video/BV1tfyizyEjh/) | 1920 × 1080 | 4 → 4 | 2750 → 2729 | 5 | 7 |
| [BV1yaktzVE12](https://www.bilibili.com/video/BV1yaktzVE12/) | 1920 × 1080 | 5 → 5 | 2690 → 2531 | 3 | 8 |

11 张合计待确认 75 → 46，中位耗时 3720 → 2802 毫秒。新版 8 张提示核对，2 张建议购买，1 张建议刷新。BV1bDyazeEML 修正了四个待机位的 VI 级标记，排除了两个顶部空地框，并结合盟约确认雪猎和圣聆初雪。BV1ePC8zPEo9 的顶部遮挡仍有漏检。待确认减少可能包含漏检，未逐个标注身份，不能换算成准确率。

另用 70 组生成阵容逐项对照旧版搜索结果。固定中后期局面搜索 367588 种组合，两版前三方案一致，Node 单次计算约 2477 → 847 毫秒。搜索上限和评分规则不变。
