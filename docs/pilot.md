# 规程小人分类试训

本实验复用现有方牌定位。输入为单个 30 × 34 像素小图，输出为 144 个图鉴名称和一个非干员类别的分数。它不能找回漏框，也不能区分装置的具体名称或皮肤，因此上线前仍要保留装置过滤和人工校对。

## 在 Windows 上复现

需要 D 盘工作区、Python 3.12、uv 和 NVIDIA 显卡。先按仓库说明准备依赖，用 sources.py 下载素材，在 Vite 开发服务运行时执行 node derive.mjs 生成 output/pose。已有素材可跳过这一步。下列命令在项目根目录的单独 PowerShell 窗口内运行。trial.ps1 只调整该进程的环境变量，把虚拟环境、下载缓存和训练临时目录放在 output/trial 下。

```powershell
. ./trial.ps1
& $python -m ensurepip
& $python -m pip install numpy pillow onnx filelock typing-extensions sympy networkx jinja2 fsspec
& $python -m pip install --no-deps --index-url https://download.pytorch.org/whl/cu118 torch==2.7.1+cu118
& $python -u trial.py
```

第二轮使用 output/BV1VC*.png 中 25 帧游戏画面的 2000 块背景，未随仓库发布。缺少这些帧时只使用随机背景，效果会不同。训练过程随机合成背景、缩放、镜像、位移、局部遮挡、亮度与模糊变化。第二轮 1800 步，第四轮 3600 步，每步 128 张，样本在显存中即时生成。当前输出在 output/trial/v4 下。每 200 步覆盖保存一次权重 pilot.pt。最终输出 pilot.onnx 与 names.json。输入按 RGB 顺序排列成 NCHW，像素值除以 127.5 后减 1。

## 核验

合成测试复用相同的外观库，只衡量对随机变化的适应程度。真实截图仅用于评估。可选的本地 output/spot.json 保存按顺序导出的方牌裁图，每项含 badges.js 生成的 sample 等字段，visual.json 的对应项用 name 给出真值。另两张私有截图的裁图文件按原顺序用于待机区复核。运行 node pilot.test.mjs 可用 ONNX Runtime Web 的 WASM 后端核对输出，需有本地测试样本。截图、私有标注、模型和环境均不随源码发布。

## 本地试验记录

RTX 4060 Laptop 上第二轮训练循环耗时 18.6 秒，PyTorch 峰值预留 294 MiB，不含驱动和 CUDA 上下文。随机合成测试答对 2485/2560。首轮只有随机背景、较低的外观采样分辨率和 1200 步，真实小图首选答对 7/32。第二轮同时调整了背景、分辨率、模糊和训练步数，不能把改善归因于单一因素。

第二轮真实小图首选答对 26/32，按正确方牌阶级筛选后为 30/32。现有模板在这批开发样本首选答对 32/32，自动确认 23 个。其余 9 个中有 6 个与模型原始首选一致。另两张截图的待机区合计 8/8，装置 4 个均被分类器分到干员类别。60 个裁图在 Node 下用 ONNX Runtime Web WASM 与 PyTorch 首选一致。测试包含重复干员且参与了调试，不能推算新对局的准确率。试验模型未接入线上。

## 第四轮与跨地图检查

12 月新增四段视频，各抽取 13 帧。用[叙拉古](https://www.bilibili.com/video/BV1ytUJzvEQj/)和[二十盟约](https://www.bilibili.com/video/BV1YDUJzSEtx/)的画面补充背景。训练脚本从 output/trial/maps 读取对应 BV 号开头的 PNG。连同原有背景，共 4080 块随机图像区域。加入不同宽高、外壳、灯色和天线的模拟装置，以及血条遮挡。单轮 460800 个即时合成样本，耗时 47.1 秒，PyTorch 峰值预留 344 MiB。

[维多利亚实战](https://www.bilibili.com/video/BV1VhUnzpEi6/)与[大丑实战](https://www.bilibili.com/video/BV1hSU7zkExT/)不进训练。用其中 23 帧的 78 个检测框做诊断，含地砖、敌人、装备、重叠小人和连续帧重复位置。第三轮发现重叠干员被误排，第四轮取消把空背景当负例，增加了血条遮挡。两段视频已用于调试，没有逐项真值，不计准确率。以第 137 秒画面为例，星极、云迹、逻各斯可辨，右侧敌人也被定位器框入，仍须处理误检。

原 32 个开发样本中，第四轮单独首选 29 个正确，结合正确阶级 31 个正确。原本待确认的 9 个中有 8 个与模板首选一致。另两图待机区 8/8，装置 4/4。对这 4 个装置各做 3 次局部颜色通道置换，10/12 被归为非干员。此项只测颜色变化，未验证真实换皮覆盖率。

138 个裁图中 CUDA 和 WASM 第一名一致 137 个。新视频索引 5 的锡人与非干员得分接近，首选发生翻转。测试单独打印接近并列的情况，其他差异仍报错。第四轮仅供离线实验，未接入网站。
