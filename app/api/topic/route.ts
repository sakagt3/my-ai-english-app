import OpenAI from "openai";

type Article = {
  title: string;
  body: string;
  sourceUrl: string;
};

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return Response.json({ error: "OPENAI_API_KEY is not set." }, { status: 500 });
    }

    const body = await request.json();
    const article = body?.article as Article | undefined;
    const language = body?.language === "ja" ? "ja" : "en";

    if (!article?.title || !article?.body || !article?.sourceUrl) {
      return Response.json({ error: "article is required." }, { status: 400 });
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      temperature: 0.4,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "topic_insight",
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              summary: { type: "string" },
              targetWords: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    word: { type: "string" },
                    meaning: { type: "string" },
                  },
                  required: ["word", "meaning"],
                },
              },
              iceBreaker: { type: "string" },
            },
            required: ["summary", "targetWords", "iceBreaker"],
          },
        },
      },
      messages: [
        {
          role: "system",
          content:
            language === "ja"
              ? "あなたは英語学習プランナーです。必ずJSONのみを返してください。キーは summary, targetWords, iceBreaker。targetWords は word と meaning を持つ要素を2つ。meaning と summary は日本語で作成してください。"
              : "You are a helpful English learning planner. Output strict JSON only with keys: summary, targetWords, iceBreaker. targetWords must be an array of exactly 2 objects with keys word and meaning.",
        },
        {
          role: "user",
          content: `Article title: ${article.title}
Article body: ${article.body}
Source: ${article.sourceUrl}

Please generate:
1) ${language === "ja" ? "日本語の3行程度の要約" : "English summary in around 3 lines"}.
2) ${language === "ja" ? "初心者向けターゲット単語2つ。meaningは日本語で短く説明" : "Exactly 2 beginner-friendly target words and short meanings"}.
3) ${
   language === "ja"
     ? "会話開始用の短い問いかけ（日本語、または英語と日本語のミックス）"
     : "One short ice-breaker question in natural spoken English for starting a conversation about this article"
 }.

Return JSON only.`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content?.trim();
    if (!raw) {
      return Response.json({ error: "No response from model." }, { status: 502 });
    }

    let parsed: {
      summary?: string;
      targetWords?: Array<{ word?: string; meaning?: string }>;
      iceBreaker?: string;
    };

    try {
      parsed = JSON.parse(raw);
    } catch (parseError) {
      console.error("Topic API parse error:", parseError, raw);
      return Response.json({ error: "Failed to parse model output." }, { status: 502 });
    }

    return Response.json({
      summary: parsed.summary ?? "",
      targetWords: (parsed.targetWords ?? []).slice(0, 2).map((item) => ({
        word: item.word ?? "",
        meaning: item.meaning ?? "",
      })),
      iceBreaker: parsed.iceBreaker ?? "What do you think about this topic?",
    });
  } catch (error) {
    console.error("Topic API error:", error);
    return Response.json({ error: "Failed to prepare topic insight." }, { status: 500 });
  }
}
