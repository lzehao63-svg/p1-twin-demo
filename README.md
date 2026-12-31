# P1 厂房轻量化数字孪生

[打开三楼总览](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=3f&mode=section)　·　[原版与轻量版画面对比](https://lzehao63-svg.github.io/p1-twin-demo/)　·　[18 秒同机录屏](https://lzehao63-svg.github.io/p1-twin-demo/review/compare.mp4)

在浏览器中切换三层厂房，查看二维俯视图和 2.5D 剖切模型。全层先加载轻量模型，放大后只补充附近的设备、管道和通道细节。报警、人员、风险分区等业务数据均为模拟数据，未连接生产系统。

## 体验路径

1. [三楼总览](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=3f&mode=section)　左键旋转，右键平移，滚轮缩放。点击楼层与图层按钮切换显示内容。
2. [三楼气体报警](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=3f&mode=section&object=AL-3F-02)　查看报警卡片，等左上角显示“分区精细模型”，观察中轴通廊的门洞、护栏和设备边缘。
3. [一楼温度报警](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=1f&mode=section&object=AL-1F-04)　在画质菜单中切换“仅轻量模型”和“自动精细化”，观察细管和设备外壳。
4. [画面对比](https://lzehao63-svg.github.io/p1-twin-demo/)　选择场景后拖动分隔线，用相同视角核对细节。点击“业务图层”查看点位。

![P1 三楼轻量模型](review/3F-lite.png)

## 本机实测

| 场景 | 原版可操作 | 轻量版可操作 | 轻量版细节就绪 | 首屏资源量变化 | 画面结构相似度 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 一楼总览 | 3.32 秒 | 0.88 秒 | 按需 | 50.54 → 15.26 MiB | 0.9745 |
| 二楼总览 | 4.02 秒 | 0.81 秒 | 按需 | 54.26 → 13.65 MiB | 0.9839 |
| 三楼总览 | 6.96 秒 | 1.23 秒 | 按需 | 107.11 → 21.95 MiB | 0.9435 |
| 一楼温度报警 | 3.37 秒 | 0.92 秒 | 2.14 秒 | 50.54 → 15.26 MiB | 0.9995 |
| 三楼气体报警 | 7.02 秒 | 1.23 秒 | 3.20 秒 | 107.11 → 21.95 MiB | 0.9993 |
| 一楼二维俯视 | 0.20 秒 | 0.14 秒 | — | 12.45 → 0.87 MiB | 0.9984 |

Apple M5 Pro、48 GB 内存、Chrome 159、1920 × 1080。本机 HTTP 服务，每个场景每版使用独立浏览器上下文测 5 次，时间取中位数。[查看 60 次原始计时](review/trials.csv)

- 可操作时间包含地图就绪、控件可用和两次动画帧回调。报警场景另要求定位完成并显示详情。细节就绪从打开页面开始累计计时。
- 结构相似度 SSIM 基于首轮同视角截图，剔除纯背景和业务浮层，报警近景使用分区精细模型。该指标仅反映画面相似程度。
- 在线加载时间还受网络、缓存和设备性能影响。低配置 Windows 电脑尚未实机验证。建议使用支持 WebGL 2 的浏览器，三维不可用时可查看二维底图。

## 发布内容

公开版使用独立的演示坐标，包含 P1 三层轻量总览、重新分区编码的精细模型和二维底图。原版保留对比截图、同机录屏与计时数据。页面资源可公开下载。

本地预览可在仓库根目录执行 `python3 -m http.server 8080 --bind 127.0.0.1`，然后在浏览器打开本机的 8080 端口。

第三方许可见 [CesiumJS](vendor/Cesium/LICENSE.md)、[Lucide](LICENSE-Lucide.txt) 和 [meshoptimizer](LICENSE-meshoptimizer.md)。本演示移除了 CesiumJS 中随包提供的示例访问令牌。
