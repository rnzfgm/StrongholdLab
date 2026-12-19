# 卫戍终端 · StrongholdLab

[打开网站](https://stronghold.jjgmax.workers.dev/) · 明日方舟「卫戍协议 · 规程」非官方玩家工具

在休整期上传完整横屏截图，核对干员、商店、资金和人数，比较买卖与换人建议。手机只显示上传截图。电脑还可粘贴截图或选择游戏窗口，截取一帧后立即停止共享。

## 使用

- 待确认的小人会在原图标号。点击头像纠错，可切换头部、半身和全身。人群密集时用「严重遮挡」按不同区域重排候选，核对后才能批量采用。
- 低分辨率截图会额外尝试增强 OCR。卡片名、价格和人数均可校正。输入干员名称后按回车。动态售价请按游戏实际修改，禁售和锁定按名字生效。
- 在阵容模拟中比较最多三个候选方案。计算包含人数升档、待机区激活、出售筹资和容量，最多评估 40 万个候选。排名为启发式估计，未精确模拟合成、特殊出售触发、站位、装备、随机刷新或实战伤害。默认调和只补基础激活。
- 支持同回合刷新和跳回合。截图在浏览器内处理，原图不进入历史。普通模式在当前浏览器配置中保存最近 30 局及已确认的外观特征。共用设备可使用隐私模式，不提供跨端同步或账号隔离。
- 首次识别需下载 OCR 和推理运行库。省流量模式关闭时页面加载后预取。现有定位适配两类 16:9 休整期界面，严重遮挡、皮肤和视频压缩可能造成误认或漏检。

## 开发与发布

使用 Node.js 24 和 npm。在项目根目录执行以下命令。

```sh
npm ci
npm test
npm run dev
```

首次构建从 PRTS 取得阿米娅立绘，转换为 WebP，并从已安装的 ONNX Runtime Web 复制 WASM。执行 npm run build 和 npm run preview 后，可在安装 Edge 的机器运行 node browser.test.mjs。环境变量 SAMPLE 可指向本机测试截图，SITE_URL 可覆盖预览地址。

npm run deploy 在本地测试、构建并通过已授权的 Wrangler 发布到当前账户的 stronghold Worker。Fork 后请先修改 wrangler.jsonc 中的服务名称。GitHub 不保存 Cloudflare 凭据。

## 版本同步

本地开发主工作区通过 Git post-commit 钩子在 main 每次提交后推送到 origin，推送失败时应手动核对。克隆项目不会复制本地钩子。线上发布单独执行 npm run deploy，避免将未验证版本直接推送至生产。

## 数据与许可

- 本项目原创代码采用 [MIT](LICENSE)。下述第三方数据、美术和模型保留各自许可与权利。
- db.json 整理自 [PRTS 盟约记录](https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录) 的干员、装备与盟约页面，改编数据遵循 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。data.py 用于更新数据。
- 阿米娅立绘来自 [PRTS 阿米娅](https://prts.wiki/w/阿米娅)。游戏素材、角色及相关商标归鹰角网络等权利人所有，仅供非商业玩家交流。参考特征不代表官方授权或背书。
- references.json 含 144 个图鉴条目、643 份外观特征。sources.py 使用 [ArknightsGameData](https://github.com/Kengxxiao/ArknightsGameData) 的角色 ID 和 PRTS 各角色的战斗模型索引，derive.mjs 与 features.py 提取静止姿态的特征。原始 Spine 文件未提交。ranks.json 为方牌采样特征。
- public/rec.onnx 使用 RapidOCR ONNX Runtime 1.2.3 中的 PP-OCRv3 中文识别模型，public/keys.txt 取自 [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)，参见 [Apache 2.0](LICENSE-PaddleOCR)。
