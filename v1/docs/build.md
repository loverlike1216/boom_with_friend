# 复现与交接

## 工具

测试主机为 Windows 11 专业版 10.0.26300，PowerShell 7.6.9，Node 24.21.0，npm 11.19.0，Git 2.55.0.5，Chrome 159.0.8154.113，Playwright 1.66.1。React、Vite、Socket.IO、TypeScript、esbuild 等以 v1/package-lock.json 为准。测试执行使用 Node 24 的 node:sqlite。系统 .NET Framework 64 位 csc 和 WebView2 Runtime 159.0.4402.78，WebView2 SDK 1.0.3351.48，NSIS 3.04。MSVC 14.44.35207 已安装但未参与本构建。

使用 Java 和 C# 直接打包系统 WebView，共享应用逻辑。该方案不依赖 Rust、NDK、Gradle，三项均为不适用。Microsoft JDK 17.0.21.1+2，Android API 35 r2，Build Tools 35.0.0，ADB 37.0.3，Android Emulator 37.3.10.0，Android 14 API 34 AOSP x86_64，WebView 113。Android 无 JNI 和 ABI 限制，含 arm64-v8a 设备适用的 DEX。ARM 真机仍需单独安装检查。

## 从新目录构建

使用有权限的 Windows 开发机，确保 PowerShell 7、Node 24、Chrome、.NET Framework 可用。在仓库根运行。setup 将下载工具并验证 SHA-256，仅写入 v1 内的 .tools 与 .cache。JDK、ADB 的下载地址指向滚动版本，校验值变化时先核对下载版本与来源，可复用已归档的同版工具压缩包。使用 Android SDK 前需满足其许可条件。

```powershell
cd v1
pwsh -File scripts/setup.ps1
pwsh -File scripts/test.ps1
pwsh -File scripts/build.ps1
pwsh -File scripts/steam.ps1
pwsh -File scripts/verify.ps1
```

测试脚本使用隔离测试数据库、回环端口和真实 Socket.IO。-Soak 附加半小时八人局。-Port 可指定端口，下一端口用于账号重启验证。测试日志保存在 artifacts/reports。Vite 可能报告 Lucide 的 use client 指令被忽略，客户端页面和控件已单独验证。构建前停止同目录服务。新候选建议在全新目录构建，避免不同哈希资源残留。完全独立的源代码包如无 Git 可使用 SOURCE_COMMIT 标识来源。

APK 采用随机生成的本地测试签名。只将 .cache/test.jks、.cache/sign.local 留在构建机受保护的项目缓存，二者不进入仓库和交付包。新环境重建会使用不同签名。字节一致只针对可比较的资源，签名、归档时间、编译器生成元数据可能变化。正式签名前需另行配置密钥托管和版本号。

## 扩展测试

在独立终端运行服务，另一个终端进入 v1。仅针对专用测试服务器设置 URL，避免在真实账号库注册测试用户。

```powershell
$env:URL='http://127.0.0.1:3210'
node tests/ui.mjs
node tests/party.mjs
node tests/network.mjs
node tests/soak.mjs
node tests/store.mjs
node tests/samples.mjs
```

可将 LAN 设置成同台服务器的可达内网 URL，长测会让八个独立会话交替使用两种地址。store.mjs 使用六个独立页面生成 1920×1080 对局截图。companion.mjs 需要正在等待的房间及可操作的安装端。ROOM 为该房间的六位码，COUNT=6，PARTY=1 时第一个浏览器入房准备，其余五人进入进阶八人局匹配。Windows 和 Android 作为前两位玩家，由房主在三人准备后选择进阶八人局组队匹配。观察全员同步、首开高亮、插旗、超时、进程重启恢复、淘汰透视及最终排名。不要将测试脚本部署到应用。

## Android 自动化环境

模拟器不随游戏交付。复验使用 Android 官方 emulator-windows_x64-16970787.zip 解压到 .tools、sys-img/android/x86_64-34_r04.zip 解压到 .tools/system-images/android-34/default，使用 WHPX 加速和独立 ADB 端口 5047。以下两条命令分别启动测试设备，先确认端口空闲。

```powershell
pwsh -File scripts/emulator.ps1
pwsh -File scripts/emulator.ps1 -Second
.tools/adb/platform-tools/adb.exe -P 5047 devices
.tools/adb/platform-tools/adb.exe -P 5047 -s emulator-5582 install --no-incremental artifacts/android/BoomWithFriend-v1-android-test.apk
.tools/adb/platform-tools/adb.exe -P 5047 -s emulator-5582 shell am start -W -n io.boomwithfriend.game/.Main
```

第二台端口为 5584。两台使用相同的局域网服务地址，分别注册不同测试账号。操作结束后仅关闭上述测试设备。Windows 端安装在隔离目录，启动后用 UI Automation 触发控件，测试完成后卸载并检查程序文件、快捷方式和注册表项。

## 最小验证

tests/probe.mjs 与 scripts/native.ps1 -Probe 是单独的端到端收发探针。仅供受控开发机使用，使用 39147 端口，模拟器可通过 adb reverse 连接。正式客户端、服务和 Steam 目录均不包含探针。游戏联机测试未依赖探针。

## 整包归档和核对

完成正式构建和 Steam 目录生成后，准备测试专用的新服务，在 v1 中设置 URL 并运行 node tests/store.mjs，确认七张截图可用。另一次设置 MIXED=1 后重复该命令可复验六人桌面与触控视口混合局，证据写入 reports/six。结束后清除当前测试终端的 MIXED 环境变量。邮件流程可用 node --import tsx tests/mail.mjs 复验，仅替换独立测试进程的邮件传输，避免对外发信。

在干净工作树执行以下命令。若文件已存在，给两条命令附加相同的 -Label 并使用新文件名。脚本会从当前提交归档源代码，复制两款安装包、独立服务、Web、Steam 材料、说明与指定的本地证据。新构建须另行记录真实验收，不能套用旧版报告。

```powershell
pwsh -File scripts/pack.ps1
pwsh -File scripts/check-pack.ps1
```

完整包的 manifest.csv 列出包内各文件的相对路径、字节数和 SHA-256。单独的 SteamPipe 包只需解压到工作目录，不要把整个压缩包放进 Depot。校验脚本解压到独立目录，核对两个包、源提交、资源和哈希，解压位置记录在 .cache/checked-v1。对归档版启动服务时请使用其中 server/start.ps1，复验端口独立指定。服务数据不进入归档。

从 source.zip 恢复后如需带来源信息构建，把同一完整包内的 SOURCE_COMMIT 复制到源码根。源码压缩包不带 Git 历史，需要再次使用完整归档脚本时应从仓库取对应提交。
