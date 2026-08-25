import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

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
5. title 给一个吸引人的标题（8~20 字）；content 为正文纯文本，段落之间用空行分隔，不要使用 Markdown 标记。`;

/** 根据一组照片（URL + 时间 + 坐标）生成一篇中文游记。 */
export async function generateJournal(
  photos: JournalPhoto[],
): Promise<{ title: string; content: string }> {
  const client = new Anthropic(); // 从环境变量 ANTHROPIC_API_KEY 读取密钥

  const context = photos
    .map((p, i) => {
      const parts = [`照片 ${i + 1}`];
      if (p.takenAt) parts.push(`时间：${p.takenAt}`);
      if (p.latitude != null && p.longitude != null)
        parts.push(`坐标：${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)}`);
      return parts.join("，");
    })
    .join("\n");

  const text = `下面是我这次旅行的 ${photos.length} 张照片，以及每张照片的时间/坐标信息。请据此为我写一篇游记。\n\n${context}`;

  const response = await client.messages.parse({
    model: "claude-opus-5",
    max_tokens: 8000,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          ...photos.map((p) => ({
            type: "image" as const,
            source: { type: "url" as const, url: p.url },
          })),
          { type: "text", text },
        ],
      },
    ],
    output_config: { format: zodOutputFormat(JournalSchema) },
  });

  const result = response.parsed_output as {
    title: string;
    content: string;
  } | null;
  if (!result) throw new Error("AI 未能生成有效的游记，请重试");

  return result;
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
3. 按输入顺序，用 index 一一对应返回结果。`;

/** 为一组照片（仅需 URL）批量打标签，返回按 index 对应的标签结果。 */
export async function generateTags(
  photos: { url: string }[],
): Promise<{ index: number; tags: string[] }[]> {
  const client = new Anthropic();

  const response = await client.messages.parse({
    model: "claude-opus-5",
    max_tokens: 4000,
    system: TAG_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          ...photos.map((p) => ({
            type: "image" as const,
            source: { type: "url" as const, url: p.url },
          })),
          {
            type: "text",
            text: `请为上面 ${photos.length} 张照片（按顺序 index 0 ~ ${photos.length - 1}）各打几个标签。`,
          },
        ],
      },
    ],
    output_config: { format: zodOutputFormat(TagsSchema) },
  });

  return (response.parsed_output?.results ?? []) as {
    index: number;
    tags: string[];
  }[];
}
