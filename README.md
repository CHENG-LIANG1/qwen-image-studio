# Qwen Image Studio

Open **设置 → 界面语言 → English** to switch the interface. Settings also control the default mode, send shortcut, text size and response style. The local assistant summarizes earlier turns as the context fills. Open **Settings → Conversation memory** to inspect or clear the summary without deleting the original chat.

在 Apple Silicon Mac 上通过浏览器使用 Qwen-Image 2.1 Turbo。前端采用 React、Assistant UI、shadcn/ui、Radix UI 和 Lucide，图片由本机 stable-diffusion.cpp 生成，文字和看图问答由 llama.cpp 加载 Qwen3-VL-8B-Instruct 执行。

- 默认自动判断聊天、生图或改图，也可在输入框切换到「聊天」或「绘图」。Enter 发送，Shift + Enter 换行。回答支持流式显示、中断、Markdown、引用和转为绘图提示词。
- 在左下角「设置」切换简体中文和 English，调整新对话默认模式、发送快捷键、对话字号和回答风格。可编辑旧问题后另发一轮，或重新回答。
- 问答模型使用 8192 token 窗口，预留 1400 token 用于回复。服务端使用模型分词器估算文本用量，为参考图和模板预留空间。接近上限时自动将早期对话合并为滚动摘要，完整原文保存在当前浏览器。可在设置中查看或清除摘要。摘要可能漏掉细节，重发关键要求可提高准确性。单条输入过长时仍需要缩短。
- 助手消息内显示当前阶段与用时。绘图时可展开查看处理记录，点输入框右侧的方块中断。开启系统「减少动态效果」后，Assistant UI 的三点提示会停止跳动。
- 看图问答一次最多输入 4 张，本地缩放至长边 672 像素以内。切换对话后使用各自的历史。
- 按对话保存创作版本，支持搜索、重命名、删除和草稿恢复。
- 支持上传、拖放和粘贴 PNG、JPEG、WebP。Google Photos 中请复制图片本身，分享页链接不能直接导入。
- 多图参考会提交全部输入。两张图片可切换到上下组合，分别调整缩放和位置，预览后将拼合底图作为单张参考图提交。模型可能改变细节。
- 显示任务阶段、采样进度和中间预览，支持中断、恢复输入和重新生成。
- 在图片菜单或预览详情中点「追问这张图」，工作台会回到原对话，把选中的结果放在第一张参考图，并随新指令提交它上一轮的描述。可提问或继续修改。可从消息里的追问标记跳回原图。
- 「引用图片」把图片追加到当前草稿，「引用提示词」把原话追加到输入框，发送前可以修改。
- 作品库支持按日期跳转、搜索、分类、比例筛选、收藏、排序、缩略图调节、方格视图和批量删除。点击输入框中的作品库图标，可跨筛选条件多选作品，按点击顺序用作参考图。
- 大图预览支持缩放、全屏、下载和继续修改。打开作品详情可复制提示词，点击任意一张参考图即可与成品滑动对比。
- 原图尺寸按第一张参考图导出。推理限制在约 1 百万像素、长边 1536 以内，完成后缩放至目标尺寸。

## 安装

准备 Node.js 24、npm 和兼容的 macOS arm64 环境。以下命令在项目根目录执行。

```sh
mkdir -p bin models outputs
(cd web && npm ci && npm run build)
```

将 [stable-diffusion.cpp 的 macOS arm64 发行包](https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1352-400a530/sd-master-400a530-bin-Darwin-macOS-26.7.3-arm64.zip) 解压到 bin，确认 bin/sd-server 和 bin/libstable-diffusion.dylib 在同一目录。其他版本的参数和任务 API 可能有差异。

下载 [llama.cpp b13815 macOS arm64](https://github.com/ggml-org/llama.cpp/releases/download/b13815/llama-b13815-bin-macos-arm64.tar.gz)，解压到 bin/llama，确认其中包含 llama-server 和同版本的动态库。

```sh
mkdir -p bin/llama
tar -xzf ~/Downloads/llama-b13815-bin-macos-arm64.tar.gz -C bin/llama --strip-components=1
```

将以下四个文件放入 models 目录。下载前请查看各项目的授权条款。

| 来源 | 本地文件名 |
| --- | --- |
| [Qwen Image 2.1 Turbo GGUF](https://huggingface.co/DogukanUrker/Qwen-Image-2.1-Turbo-GGUF) | qwen-image-2.1-turbo-Q4_K_S.gguf |
| [Qwen3 VL 8B GGUF](https://huggingface.co/unsloth/Qwen3-VL-8B-Instruct-GGUF) | Qwen3-VL-8B-Instruct-UD-Q4_K_XL.gguf |
| [视觉投影](https://huggingface.co/unsloth/Qwen3-VL-8B-Instruct-GGUF) | mmproj-F16.gguf |
| [Qwen Image VAE](https://huggingface.co/Comfy-Org/Qwen-Image-2.1/tree/main/vae) | qwen_image_2.1_vae_bf16.safetensors |

```sh
./启动\ Qwen.command
```

在浏览器打开 [本地工作台](http://127.0.0.1:8368/)。在终端按 Ctrl+C 停止服务。前端有改动时重新运行构建并刷新页面。

## 模型管理 / Models

进入「设置 → 模型管理」，分别管理聊天和生图模型。列表显示主文件大小、包含共享组件的总大小和剩余下载量。点模型名旁的链接查看来源与许可。一次下载一个模型，暂停后可继续。下载器从 Hugging Face 拉取 `weights.json` 中指定的版本，校验大小和 SHA-256 后才安装。已存在的本地文件按大小识别。

模型选择保存在本机 `models/studio-models.json`，各窗口共用。聊天模型加载成功后切换，生图模型在下次生成时加载。进程常驻内存（RSS）包含推理程序，可能无法反映全部 GPU 占用。服务未提供进度总量时显示动态进度条。

Open **Settings → Models** to download, pause, resume and select chat or image models. Check the source link for license terms. Downloads use pinned Hugging Face revisions and SHA-256 checks. Totals include shared files. Selection applies across local windows. Chat models load on activation and unload after 90 seconds of inactivity. Image models load on the next generation. Process RSS may exclude GPU allocations. Progress bars in Settings are indeterminate when the runtime reports no total. In chat, the assistant shows the current stage inline. The square button stops the task. Assistant UI’s typing indicator respects reduced motion.

## 存储与隐私

启动脚本只监听本机地址。工作台使用 8368 端口，问答网关使用 8369，模型服务按需使用 8370。请使用 http://127.0.0.1:8368/ 打开工作台。问答模型在空闲 90 秒后或提交绘图任务前卸载，下一次加载会有等待时间。作品、参考图和草稿保存在当前浏览器的 IndexedDB 中，清除网站数据会丢失记录。删除对话会一并移除对应作品库记录，其他作品已保存的参考图副本、下载文件和服务器输出仍可能保留。粘贴受支持的远程图片地址时，浏览器需要请求图片来源。

仓库不包含模型、运行时、构建产物或个人素材。请避免公开分享含本机素材的构建文件。

## 测试

安装 Google Chrome 后运行以下命令。测试使用独立的浏览器上下文、合成色块和模拟任务接口，无需启动模型。

```sh
cd web
npm run build
npm test
```
