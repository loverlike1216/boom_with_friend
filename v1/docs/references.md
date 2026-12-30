# 设计和实现依据

2026-12-29 查阅。仅观察视觉语言，未下载或复用下列美术。三个方向用相同的 9 × 12 测试局面，样张由 tests/samples.mjs 生成。头像、雷、旗、星轨、背景和主视觉在本项目用 SVG 与 CSS 自绘。音效为本机合成。

|方向|参考与许可|转化|
|---|---|---|
|奶油岛|[Kenney UI Pack](https://kenney.nl/assets/ui-pack) CC0|糖果按钮下沿、留白和软圆角|
|星夜航线|[Purple Nebula](https://freesvg.org/spaceship-and-asteroids-in-purple-nebula) CC0|紫色星云与青色星点的远近层次|
|经典工坊|[Artcraft Pixel Icons](https://github.com/moduldesign/artcraft-pixel-icons) 作者标注 CC0|用少量轮廓与高反差区分状态|

[Socket.IO 交付语义](https://socket.io/docs/v4/delivery-guarantees/) 默认至多一次，采用应用回执与全量状态。参考 [W3C 大目标](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) 设计主按钮。对照 [Tauri Windows](https://v2.tauri.app/distribute/windows-installer/) 和 [Android](https://v2.tauri.app/distribute/google-play/) 后选择直接用 [WebView2 虚拟主机](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/working-with-local-content) 和 [Android 本地资源拦截](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) 走相同的内置资源路径。用 [apksigner](https://developer.android.com/tools/apksigner) 核对 APK。

第三方程序库以 package-lock.json、安装包附带的许可与 WebView2 SDK 的 LICENSE、NOTICE 为准。界面通用图标来自 Lucide（ISC / MIT），字体调用系统字库。
