import "server-only";
import { z } from "zod";

// 默认走硅基流动（OpenAI 兼容）。换阿里云百炼等只需改 AI_BASE_URL / AI_MODEL。
const MODEL = process.env.AI_MODEL || "Qwen/Qwen3-VL-8B-Instruct";
const BASE_URL = (process.env.AI_BASE_URL || "https://api.siliconflow.cn/v1").replace(
  /\/$/,
  "",
);

const JournalSchema = z.object({
  title: z.string(),
  content: z.string(),
});

export interface JournalPhoto {
  url: string;
  takenAt: string | null;
  latitude: number | null;
  longitude: number | null;
}

const SYSTEM_PROMPT = `你是一位文笔细腻的中文旅行作家。用户会提供一组旅行照片，以及每张照片的拍摄时间和坐标，请据此写一篇第一人称的中文游记。

要求：
1. 语言生动、有画面感，像真人亲手写的游记，避免套话和 AI 腔。
2. 按照片时间顺序自然串联成一个完整的故事。
3. 如果照片很少，就写一篇精炼的短文。
4. 不要编造照片里没有出现过的具体地名或人名（除非时间/坐标能明确推断）。
5. 只输出 JSON，不要 Markdown。字段：title（8~20 字标题）、content（正文纯文本，段落之间用空行分隔）。`;

function apiKey(): string {
  const key = process.env.AI_API_KEY;
  if (!key) {
    throw new Error(
      "未配置 AI_API_KEY。请在 .env.local 填写硅基流动等平台的密钥（无需 Anthropic 官方账号）",
    );
  }
  return key;
}

/** 优先把照片转成 data URL，避免国内模型服务访问不到 Supabase 外网地址。 */
async function toVisionUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return url;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > 4 * 1024 * 1024) return url;
    const mime = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    if (!mime.startsWith("image/")) return url;
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return url;
  }
}

function parseJson<T>(raw: string, schema: z.ZodType<T>): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced?.[1] ?? trimmed).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("AI 返回格式异常，请重试");
  }
  return schema.parse(JSON.parse(candidate.slice(start, end + 1)));
}

interface ChatChoice {
  message?: { content?: string | null };
}

interface ChatResponse {
  choices?: ChatChoice[];
  error?: { message?: string };
}

async function chatJson<T>(
  system: string,
  photos: { url: string }[],
  userText: string,
  schema: z.ZodType<T>,
  maxTokens: number,
): Promise<T> {
  const imageUrls = await Promise.all(photos.map((p) => toVisionUrl(p.url)));

  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: [
            ...imageUrls.map((url) => ({
              type: "image_url",
              image_url: { url },
            })),
            { type: "text", text: userText },
          ],
        },
      ],
    }),
  });

  const data = (await res.json()) as ChatResponse;
  if (!res.ok) {
    throw new Error(data.error?.message || `AI 接口错误（${res.status}）`);
  }

  const raw = data.choices?.[0]?.message?.content;
  if (!raw) throw new Error("AI 未能生成有效内容，请重试");
  return parseJson(raw, schema);
}

/** 根据一组照片（URL + 时间 + 坐标）生成一篇中文游记。 */
export async function generateJournal(
  photos: JournalPhoto[],
): Promise<{ title: string; content: string }> {
  const context = photos
    .map((p, i) => {
      const parts = [`照片 ${i + 1}`];
      if (p.takenAt) parts.push(`时间：${p.takenAt}`);
      if (p.latitude != null && p.longitude != null)
        parts.push(`坐标：${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)}`);
      return parts.join("，");
    })
    .join("\n");

  const text = `下面是我这次旅行的 ${photos.length} 张照片，以及每张照片的时间/坐标信息。请据此为我写一篇游记，并按要求输出 JSON。\n\n${context}`;

  return chatJson(SYSTEM_PROMPT, photos, text, JournalSchema, 8000);
}

const TagsSchema = z.object({
  results: z.array(
    z.object({
      index: z.number().int(),
      tags: z.array(z.string()),
    }),
  ),
});

const TAG_PROMPT = `你是旅行照片标注助手。下面给你若干张旅行照片，请为每一张打 3~6 个简短的中文标签，标签应覆盖：地点/场景、天气/氛围、画面中的主要元素。

要求：
1. 标签简洁（2~6 个字为主），便于后续按标签检索照片。
2. 不要编造照片里看不出来的具体地名，除非画面/信息足以明确推断。
3. 只输出 JSON：{"results":[{"index":0,"tags":["..."]}, ...]}，index 与输入顺序一致。`;

/** 为一组照片（仅需 URL）批量打标签，返回按 index 对应的标签结果。 */
export async function generateTags(
  photos: { url: string }[],
): Promise<{ index: number; tags: string[] }[]> {
  const parsed = await chatJson(
    TAG_PROMPT,
    photos,
    `请为上面 ${photos.length} 张照片（按顺序 index 0 ~ ${photos.length - 1}）各打几个标签。`,
    TagsSchema,
    4000,
  );
  return parsed.results;
}

const POLISH_PROMPT = `你是中文旅行作家的编辑。用户会给你一篇已有游记的标题和正文，以及润色要求。请在保留事实与第一人称的前提下改写。

要求：
1. 不要编造原文没有的地名、人名或行程。
2. 只输出 JSON：title、content。content 为纯文本，段落之间用空行分隔。`;

/** 按用户指定风格润色已有游记（纯文本，不重新看图）。 */
export async function polishJournal(
  title: string,
  content: string,
  style: string,
): Promise<{ title: string; content: string }> {
  return chatJson(
    POLISH_PROMPT,
    [],
    `润色要求：${style}\n\n当前标题：${title}\n\n当前正文：\n${content}`,
    JournalSchema,
    8000,
  );
}
