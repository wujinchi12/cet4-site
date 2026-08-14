# Android App 打包指南（Capacitor）

新站复用老站的 Android 原生工程（`android/` 目录，Capacitor 8，包名 `com.wujinchi.cetvocab`），
每次更新网站后重新打包即可。

## 前置要求（一次性）

- [JDK 17+](https://adoptium.net/)（`java -version` 验证）
- [Android Studio](https://developer.android.com/studio)（或仅装 Android SDK + 命令行工具）
- 环境变量 `ANDROID_HOME` 指向 SDK 目录

## 打包步骤

```powershell
cd F:\new subject\website

# 1. 构建网站
npm run build

# 2. 把网站同步进 Android 工程
npx cap sync android

# 3. 打 APK
cd android
.\gradlew.bat assembleDebug
```

产物：`android\app\build\outputs\apk\debug\app-debug.apk`
（安装到手机：`adb install app-debug.apk` 或直接传输安装）

## 说明

- 首次构建会下载 Gradle 与依赖（约几百 MB，国内建议给 Gradle 配置镜像，见下方）
- 正式发布版（可上架应用商店）需要签名：`assembleRelease` + 生成 keystore
- 网站本体始终是网页（PWA），App 只是外壳；换域名/上线后重新 `cap sync` 即可

## 国内网络加速（可选）

编辑 `android/gradle/wrapper/gradle-wrapper.properties`，把 distributionUrl 换成腾讯镜像：

```
https://mirrors.cloud.tencent.com/gradle/gradle-8.13-all.zip
```

`android/build.gradle` 的仓库可加阿里云镜像：

```groovy
maven { url 'https://maven.aliyun.com/repository/google' }
maven { url 'https://maven.aliyun.com/repository/central' }
```

## 在线预览（不用打包也能看）

网站本身就是 PWA：手机浏览器打开网站 → 菜单"添加到主屏幕"，效果接近 App。
