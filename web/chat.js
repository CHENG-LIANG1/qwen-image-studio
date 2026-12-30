const url = "http://127.0.0.1:8369";
export async function unload() {
  const res = await fetch(url + "/release", {
    method: "POST",
    signal: AbortSignal.timeout(9000),
  }).catch(() => null);
  if (res && !res.ok) throw Error("模型服务暂不可用");
  if (res && res.status !== 204) return res.json();
}
export function route(text, mode, refs, turns) {
  const q = text.trim();
  const last = latest(turns);
  const image = refs.length > 0 || !!last;
  const ask =
    /[?？]$|为什么|怎么|如何|是什么|有哪些|多少|什么颜色|分析|解释|描述一下|评价|建议|帮我看看|不要出图|(?:写|给|生成|整理|提供|优化).*(?:提示词|文案|代码|脚本|方案|标题|故事|文章|表格|总结|说明|教程|建议|清单|示例)|写.*提示词|提示词.*(写|优化)|不要(生成|画|出图)|先聊|能否|what |how |why |describe|explain/i.test(
      q,
    );
  const draw =
    /^(?:请|帮我|给我|麻烦|现在|直接|再|重新|请帮我|请给我|就|用它|按这个|照这个|按照这个)*\s*(?:生图|出图|画一|画个|画张|绘制|生成一?[幅张]|生成图片|画出|作画|draw |generate (an? )?(image|picture)|create an? (image|picture))/i.test(
      q,
    );
  const edit =
    /(换成|改为|改成|换个|加上|去掉|移除|调亮|调暗|放大|缩小|变成|提亮|再亮|再暗|换掉|再.*一点|把.+[改换调变]|让.+更|replace |remove |change .*to |make it )/i.test(
      q,
    );
  const depends =
    /上面|上述|上一|之前|刚才|方案|第[一二三四1234]|按这|照这|这个|那就|照着|刚刚|这段|按你|继续|再来|再画|同样|按照|就用|根据|基于|它|他|她/.test(
      q,
    );
  if (mode === "聊天") return "CHAT";
  if (mode === "绘图") return refs.length || (edit && image) ? "EDIT" : "DRAW";
  if (
    /提示词|这段话|段落|文字回答|翻译|改写|文案|改成英文|改成中文/.test(q) &&
    !/(出图|生图|生成图片|画一张|图中|图上|根据.*画)/.test(q)
  )
    return "CHAT";
  if (
    ask &&
    !(
      /(请|帮我|给我|能不能|能否).*(画一张|出图|生成图片|换成|改成)/.test(q) &&
      !/不要|怎么|如何/.test(q)
    )
  )
    return "CHAT";
  if (
    refs.length &&
    (edit ||
      draw ||
      (refs.some((i) => i.reply) &&
        !/聊|说说|告诉我|写|读|列出|能看|提取|介绍/.test(q)) ||
      /拼贴|合成|组合|融合|拼接|修图|润色图片|重新上色|抠图/.test(q))
  )
    return "EDIT";
  if (!ask && !(depends && turns.length)) {
    if (draw || /胶片摄影，|建筑摄影|湿画法水彩/.test(q)) return "DRAW";
    if (
      edit &&
      image &&
      (!turns.at(-1)?.chat || /图|照片|背景|配色|色调|主体|光线/.test(q))
    )
      return "EDIT";
  }
  return "AUTO";
}
async function vision(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const scale = Math.min(1, 672 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return {
    type: "image_url",
    image_url: { url: canvas.toDataURL("image/jpeg", 0.88) },
  };
}
export function latest(turns) {
  for (const row of turns.slice().reverse()) {
    if (row.src) return row;
    if (row.inputs?.length) return row.inputs[0];
  }
}
export async function converse(
  text,
  turns,
  refs,
  mode,
  signal,
  onText,
  memory,
  onStage,
  language,
  style,
) {
  const auto = mode === "AUTO";
  const instruction =
    "你是本地中文助手，按用户语言直接回答，结合当前对话，区分已经完成的作品和讨论中的方案。不要虚构你看到的内容。";
  const routing = auto
    ? `第一行必须单独输出 CHAT、DRAW 或 EDIT，再换行输出正文。绝大多数请求是 CHAT，包括提问、讨论、问候、写作、记忆、提供方案、评价图片、写提示词。CHAT 正文直接回答用户。只有用户要求实际创作一幅新图或直接给出了画面描述时才选 DRAW。用户要求修改现有图才选 EDIT。DRAW 或 EDIT 的正文只写可直接执行的中文绘图提示词，结合上文还原用户选定的具体方案并保留细节，不要加前言。没有图可修改时先 CHAT 询问。`
    : "仅作文字回答，不要输出路由标识。";
  const messages = [
    {
      role: "system",
      content:
        instruction +
        routing +
        (style === "brief"
          ? "文字回复保持简短。"
          : style === "detail"
            ? "回答问题时给出详细解释及例子。"
            : ""),
    },
  ];
  for (const row of turns.slice(memory?.ids.length || 0)) {
    messages.push(
      { role: "user", content: row.prompt },
      {
        role: "assistant",
        content:
          row.answer || "已生成图片：" + (row.renderPrompt || row.prompt),
      },
    );
  }
  const recent = latest(turns);
  const inputs = refs.length
    ? refs
    : recent &&
        /图|画面|配色|颜色|背景|看|这张|上张|主体|构图|照片|视觉|风格|画里|画中|画上|它|image|photo|picture/i.test(
          text,
        )
      ? [recent]
      : [];
  if (inputs.length > 4)
    throw Error("一次看图问答最多支持 4 张图片，请减少参考图或切换绘图模式");
  const pictures = await Promise.all(inputs.map((i) => vision(i.src)));
  messages.push({
    role: "user",
    content: pictures.length ? [...pictures, { type: "text", text }] : text,
  });
  const response = await fetch(url + "/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ messages, prior: memory?.summary, language }),
  });
  if (!response.ok) throw Error((await response.text()) || "问答服务未就绪");
  let pending = "",
    output = "",
    done = false;
  for await (const chunk of response.body.pipeThrough(
    new TextDecoderStream(),
  )) {
    pending += chunk;
    const lines = pending.split("\n");
    pending = lines.pop();
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      if (line.trim() === "data: [DONE]") {
        done = true;
        continue;
      }
      const event = JSON.parse(line.slice(6));
      if (event.error)
        throw Error(
          typeof event.error === "string" ? event.error : "模型响应中断",
        );
      if (event.studio) {
        await onStage(event.studio);
        continue;
      }
      output += event.choices?.[0]?.delta?.content || "";
      if (!auto || /^\s*CHAT\s/i.test(output))
        onText(auto ? output.replace(/^\s*CHAT\s*/i, "") : output);
    }
  }
  if (!done || !output.trim()) throw Error("问答未完成，请重试或缩短输入");
  const match = auto && output.match(/^\s*(CHAT|DRAW|EDIT)\s+([\s\S]+)/i);
  return {
    kind: match ? match[1].toUpperCase() : "CHAT",
    body: (match ? match[2] : output).trim(),
    inputs,
  };
}
