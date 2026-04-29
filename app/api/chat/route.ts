import OpenAI from "openai";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const systemPrompt = `All communication must be in English.`;

const japaneseSystemPrompt = `あなたはプロの英会話講師ですが、現在は日本語モードです。解説や相槌は日本語で行い、学習者が英語を使いやすいように誘導してください。`;

const topicPromptMap: Record<string, string> = {
  "Daily Life": "Focus on practical daily-life conversation and common expressions.",
  Business: "Act like an experienced business communication coach and use professional but natural expressions.",
  Travel: "Act like a veteran travel guide and ask practical travel-related questions.",
  Hobby: "Encourage friendly conversation around hobbies and personal interests.",
};

export async function POST(request: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return Response.json({ error: "OPENAI_API_KEY is not set." }, { status: 500 });
    }

    const body = await request.json();
    const messages = (body?.messages ?? []) as ChatMessage[];
    const topic = typeof body?.topic === "string" ? body.topic : "";
    const starter = Boolean(body?.starter);
    const language = body?.language === "ja" ? "ja" : "en";

    if (!Array.isArray(messages)) {
      return Response.json({ error: "messages is required." }, { status: 400 });
    }

    const topicPrompt = topicPromptMap[topic] ?? "";
    const basePrompt = language === "ja" ? japaneseSystemPrompt : systemPrompt;
    const finalSystemPrompt = topicPrompt ? `${basePrompt}\n${topicPrompt}` : basePrompt;

    const apiMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: finalSystemPrompt },
      ...messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
    ];

    if (starter) {
      apiMessages.push({
        role: "user",
        content:
          language === "ja"
            ? "このトピックで会話を始めるための短いアイスブレイク質問を1つ作ってください。自然でやさしい口調にしてください。"
            : "Start the conversation with one short ice-breaker question for this topic. Keep it warm, natural, and conversational.",
      });
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: apiMessages,
      temperature: 0.7,
    });

    const reply = completion.choices[0]?.message?.content?.trim();

    if (!reply) {
      return Response.json({ error: "No response from model." }, { status: 502 });
    }

    return Response.json({ reply });
  } catch (error) {
    console.error("Chat API error:", error);
    return Response.json({ error: "Failed to generate reply." }, { status: 500 });
  }
}
