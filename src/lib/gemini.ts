import { GoogleGenAI, type Part } from "@google/genai/node";
import { z } from "zod";

export function geminiClient(): GoogleGenAI | undefined {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return apiKey ? new GoogleGenAI({ apiKey }) : undefined;
}

export async function generateStructured<Schema extends z.ZodType>(
  client: GoogleGenAI, schema: Schema, instruction: string, parts: Part[], timeout: number,
): Promise<z.output<Schema>> {
  const jsonSchema = z.toJSONSchema(schema);
  const responseJsonSchema = Object.fromEntries(Object.entries(jsonSchema).filter(([key]) => key !== "$schema"));
  const response = await client.models.generateContent({
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: instruction,
      responseMimeType: "application/json",
      responseJsonSchema,
      abortSignal: AbortSignal.timeout(timeout),
      httpOptions: { timeout, retryOptions: { attempts: 1 } },
    },
  });
  return schema.parse(JSON.parse(response.text ?? ""));
}
