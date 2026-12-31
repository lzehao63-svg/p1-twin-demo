# P1 车间运行演示

[进入三楼工位](https://lzehao63-svg.github.io/p1-twin-demo/workshop/)　·　[省资源模式](https://lzehao63-svg.github.io/p1-twin-demo/workshop/?quality=eco)　·　[原模型设备近景](https://lzehao63-svg.github.io/p1-twin-demo/workshop/?view=machine)　·　[29 秒录屏](https://lzehao63-svg.github.io/p1-twin-demo/workshop/tour.mp4)　·　[下载离线文件与查看对比](https://lzehao63-svg.github.io/p1-twin-demo/)

![三楼 A03 模拟转运工位](workshop/poster.png)

从三楼局部进入，查看机械臂在两条输送带间转运工件。切到“跟车”观察搬运车沿设备通道往返。点“模拟堵料”查看停机、灯光和计数变化，点“模拟复位”恢复。双击设备放大，拖动旋转，右键平移，滚轮或双指缩放。点“全层”可浏览整个三楼，点 A03 标记返回。

厂房和原有设备来自 P1 三维样本。为演示状态变化，在空位中增加 A03 转运工位、机械臂、两条输送带和两台搬运车。轨迹、工艺、报警、计数、节拍均为模拟，未连接生产系统。模拟停机冻结整个演示时钟。其他楼层保持地图浏览功能。

## 运行版同机复测

| 场景 | 首屏资源量 | 可操作中位数 |
| --- | ---: | ---: |
| 原版三楼地图 | 107.11 MiB | 6.30 秒 |
| 首版轻量三楼地图 | 21.95 MiB | 1.16 秒 |
| [运行版三楼总览](https://lzehao63-svg.github.io/p1-twin-demo/workshop/?view=floor) | 4.69 MiB | 0.40 秒 |
| 运行版 A03 自动画质 | 4.68 MiB | 0.56 秒 |
| 运行版 A03 省资源模式 | 2.88 MiB | 0.41 秒 |

[25 次测试记录](workshop/trials.csv) 来自 Apple M5 Pro、48 GB、Chrome 159、Metal 硬件加速、1920 × 1080、DPR 1。本机 HTTP，每轮轮换场景顺序，新建浏览器上下文，5 轮取中位数。首屏按浏览器收到的响应正文统计。原版和首版取地图就绪后两帧，运行版取绘制完成且加载遮罩消失后两帧。操作系统文件缓存可复用。工位帧率是打开后约 1.8 秒的短时采样，自动与省资源模式分别限制在约 30 和 20 帧每秒。处于静止的全层视角时按需绘制。

运行版总览简化远处模型与材质，使用透视相机，业务图层仍在楼层地图。跨版本耗时反映各自入口的体验，视角和功能范围有区别。后文同视角截图和结构相似度只适用于原版与首版。公网加载时间还受缓存和带宽影响，低配置 Windows 电脑仍待现场实测。

## 压缩与加载

- 采用 [Three.js](https://github.com/mrdoob/three.js) 和 [Draco](https://github.com/google/draco) 解码并绘制。沿用分区加载与相同材质的刚体部件合并方式。三楼按 26 米网格划分为 64 区，另有跨区组。总览用 [meshoptimizer](https://github.com/zeux/meshoptimizer) 减面并烘入顶点色，共 862,998 个三角面，几何数据约 4.00 MB。
- 用 [glTF Transform](https://github.com/donmccurdy/glTF-Transform) 复测上一版三楼相同总览文件。输入 14.92 MB，几何重编码后 Draco 11.79 MB、Meshopt 25.47 MB，继续减面再用 Draco 8.76 MB。这里是文件字节数，以十进制 MB 计量，未计入网页及网络传输压缩。
- A03 所在分区默认保留 301,999 个三角面，选择性转码纹理并重新量化后模型与贴图合计 3.17 MB。省资源模式为 124,843 个三角面和 1.28 MB。在线版靠近其他区域时补充相应的精细分区，内存中限制保留的最近分区数。
- [单文件离线体验](workshop/P1-offline.html) 可在对比页下载后用 Chrome 或 Edge 打开，包含模拟运行、A03 精细分区、三楼总览和内置二维底图。其他区域的精细模型及其他楼层可在完整版查看。渲染器需要 WebGL 2，关闭 WebGL 的浏览器可打开二维底图。
- 运行版源码位于 [workshop/src](workshop/src)，运行时使用 three 0.180.0 和 lucide 0.545.0，通过 esbuild 0.25.10 打包。依赖许可见 [Three.js](workshop/LICENSE-three.txt)、[Draco](workshop/decoder/LICENSE.txt)、[Lucide](workshop/LICENSE-lucide.txt)。

## 楼层地图与首轮同视角对比

[打开三楼总览](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=3f&mode=section)　·　[原版与轻量版画面对比](https://lzehao63-svg.github.io/p1-twin-demo/)　·　[18 秒同机录屏](https://lzehao63-svg.github.io/p1-twin-demo/review/compare.mp4)

在浏览器中切换三层厂房，查看二维俯视图和 2.5D 剖切模型。全层先加载轻量模型，放大后只补充附近的设备、管道和通道细节。报警、人员、风险分区等业务数据均为模拟数据，未连接生产系统。

### 地图体验路径

1. [三楼总览](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=3f&mode=section)　左键旋转，右键平移，滚轮缩放。点击楼层与图层按钮切换显示内容。
2. [三楼气体报警](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=3f&mode=section&object=AL-3F-02)　查看报警卡片，等左上角显示“分区精细模型”，观察中轴通廊的门洞、护栏和设备边缘。
3. [一楼温度报警](https://lzehao63-svg.github.io/p1-twin-demo/app/hse-demo/index.html?floor=1f&mode=section&object=AL-1F-04)　在画质菜单中切换“仅轻量模型”和“自动精细化”，观察细管和设备外壳。
4. [画面对比](https://lzehao63-svg.github.io/p1-twin-demo/)　选择场景后拖动分隔线，用相同视角核对细节。点击“业务图层”查看点位。

![P1 三楼轻量模型](review/3F-lite.png)

## 首轮本机实测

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
