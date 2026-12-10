import { isDemoOnly } from "@/lib/deployment";
import { GoogleGenAI } from "@google/genai/node";
import { z } from "zod";
import { BadRequest, privateJson, readJson } from "@/lib/http";
import { checkRateLimit, extractClientKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = 4 * Math.ceil(MAX_AUDIO_BYTES / 3) + 64;
const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
]);

const audioIntakeSchema = z.strictObject({
  audioDataUrl: z
    .string()
    .max(MAX_DATA_URL_LENGTH)
    .refine((value) => {
      const match =
        /^data:(audio\/(?:webm|mp4|ogg|wav|mpeg))(?:;codecs=[A-Za-z0-9,._-]+)?;base64,([A-Za-z0-9+/]+={0,2})$/.exec(
          value,
        );
      if (!match) return false;
      const mime = match[1];
      const data = match[2];
      if (!mime || !ALLOWED_AUDIO_MIMES.has(mime) || !data || data.length % 4 !== 0) {
        return false;
      }
      const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
      return (data.length / 4) * 3 - padding <= MAX_AUDIO_BYTES;
    }, "Expected a WebM, MP4, OGG, WAV, or MP3 audio recording up to 2 MiB."),
});

const audioTranscriptSchema = z.strictObject({
  transcript: z.string().min(1).max(2000),
  detectedLanguage: z.enum(["ta", "en", "tanglish"]),
  landmarkHint: z.string().max(120).nullable(),
});

export async function POST(request: Request): Promise<Response> {
  if (isDemoOnly()) return privateJson({ error: "Use the synthetic report in this exercise." }, 403);
  if (process.env.NODE_ENV !== "test") {
    const rate = checkRateLimit(`audio:${extractClientKey(request)}`, 15, 60_000);
    if (!rate.allowed) {
      return privateJson(
        { error: "Too many voice transcription requests. Retry shortly." },
        429,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }
  }

  let body: unknown;
  try {
    body = await readJson(request, MAX_DATA_URL_LENGTH + 256);
  } catch (error) {
    if (error instanceof BadRequest) return privateJson({ error: error.message }, error.status);
    throw error;
  }

  const parsed = audioIntakeSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { error: parsed.error.issues[0]?.message ?? "Invalid audio upload." },
      400,
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return privateJson(
      {
        error:
          "Gemini audio transcription requires GEMINI_API_KEY. Type your SOS or use browser mic dictation.",
      },
      503,
    );
  }

  const [header, base64Data] = parsed.data.audioDataUrl.split(",", 2);
  const mimeType = header?.slice("data:".length).split(";")[0] ?? "audio/webm";
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const rawJsonSchema = z.toJSONSchema(audioTranscriptSchema) as Record<string, unknown>;
  const responseJsonSchema = Object.fromEntries(
    Object.entries(rawJsonSchema).filter(([key]) => key !== "$schema"),
  );

  try {
    const client = new GoogleGenAI({ apiKey });
    const response = await client.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: "Transcribe this flood emergency voice message accurately in Tamil, English, or Tanglish, identify detectedLanguage, and extract any Chennai landmarkHint if mentioned.",
            },
            { inlineData: { mimeType, data: base64Data } },
          ],
        },
      ],
      config: {
        systemInstruction:
          "You transcribe emergency flood SOS audio for Chennai responders. Output strict JSON matching the schema. Do not invent landmarks or supplies not spoken.",
        responseMimeType: "application/json",
        responseJsonSchema,
        abortSignal: AbortSignal.timeout(12000),
        httpOptions: { timeout: 12000, retryOptions: { attempts: 1 } },
      },
    });
    const output = audioTranscriptSchema.parse(JSON.parse(response.text ?? ""));
    return privateJson(output, 200);
  } catch (error) {
    console.warn(
      "Gemini audio transcription unavailable",
      error instanceof Error ? error.name : "UnknownError",
    );
    return privateJson(
      {
        error:
          "Gemini audio transcription is unavailable right now. Please type your SOS or use browser dictation.",
      },
      503,
    );
  }
}
