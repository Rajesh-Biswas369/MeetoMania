import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { GoogleGenAI } from "@google/genai";
import { authOptions } from "@/lib/auth";

type AllowedThinkingLevel = "medium" | "high" | "xhigh";

interface AttachmentInput {
  data: string; // base64 without data: prefix
  mimeType: string;
  name?: string;
}

interface MeetMasterRequestBody {
  prompt: string;
  mode?: "study" | "meeting";
  thinkingDepth?: AllowedThinkingLevel;
  previousInteractionId?: string;
  attachments?: AttachmentInput[];
  whiteboardImage?: string; // base64 or data URL
  meetingContext?: {
    title?: string;
    subject?: string;
    studyGoals?: { text: string; completed: boolean }[];
    recentChat?: { senderName: string; message: string }[];
  };
}

type InputPart =
  | { type: "text"; text: string }
  | {
      type: "image";
      data: string;
      mime_type: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
    }
  | {
      type: "document";
      data: string;
      mime_type: "application/pdf";
    };

function stripDataUrlPrefix(input: string): { data: string; mimeType?: string } {
  const match = input.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { data: input };
}

function buildModelChain(thinkingLevel: AllowedThinkingLevel): string[] {
  const envModel = process.env.GEMINI_MODEL?.trim();
  const baseChain =
    thinkingLevel === "xhigh"
      ? [
          "gemini-2.5-pro",
          "gemini-2.5-flash",
          "gemini-2.5-flash-lite",
          "gemini-2.0-flash",
          "gemini-3.5-flash-lite",
          "gemini-3.8-flash",
          "gemini-4-hydrogen",
        ]
      : [
          "gemini-2.5-flash",
          "gemini-2.5-flash-lite",
          "gemini-2.0-flash",
          "gemini-3.5-flash-lite",
          "gemini-3.8-flash",
          "gemini-4-hydrogen",
        ];

  const ordered = envModel ? [envModel, ...baseChain] : baseChain;
  return Array.from(new Set(ordered.filter(Boolean)));
}

function getErrorInfo(err: unknown): { status?: number; message: string } {
  if (!err || typeof err !== "object") {
    return { message: String(err || "Unknown error") };
  }
  const obj = err as { status?: number; code?: number; message?: string };
  const message = obj.message || String(err);
  const status =
    typeof obj.status === "number"
      ? obj.status
      : typeof obj.code === "number"
      ? obj.code
      : undefined;
  return { status, message };
}

function isRetryableModelError(err: unknown): { retryable: boolean; isTransient: boolean } {
  const { status, message } = getErrorInfo(err);
  const lower = message.toLowerCase();

  const isTransient =
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes("429") ||
    lower.includes("503") ||
    lower.includes("502") ||
    lower.includes("504") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("resource_exhausted") ||
    lower.includes("unavailable");

  const isUnavailable =
    status === 404 ||
    status === 400 ||
    lower.includes("404") ||
    lower.includes("not found") ||
    lower.includes("no longer available") ||
    lower.includes("not supported");

  return {
    retryable: isTransient || isUnavailable,
    isTransient,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function* streamModelAttempt(
  ai: GoogleGenAI,
  model: string,
  inputParts: InputPart[],
  systemInstruction: string,
  thinkingLevel: AllowedThinkingLevel,
  previousInteractionId?: string
): AsyncGenerator<
  | { kind: "meta"; model: string; interactionId?: string }
  | { kind: "delta"; text: string }
  | { kind: "done"; interactionId?: string }
> {
  // Prefer Interactions API when supported (supports thinking_level & previous_interaction_id)
  try {
    const stream = await ai.interactions.create({
      model,
      input: inputParts,
      system_instruction: systemInstruction,
      previous_interaction_id: previousInteractionId || undefined,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      stream: true,
    });

    let emittedAnyText = false;
    let currentInteractionId = previousInteractionId;

    for await (const event of stream) {
      if (event.event_type === "interaction.created") {
        currentInteractionId = event.interaction?.id || currentInteractionId;
        yield {
          kind: "meta",
          model,
          interactionId: currentInteractionId,
        };
      } else if (event.event_type === "step.delta") {
        if (event.delta?.type === "text" && event.delta.text) {
          if (!emittedAnyText) {
            emittedAnyText = true;
            yield {
              kind: "meta",
              model,
              interactionId: currentInteractionId,
            };
          }
          yield { kind: "delta", text: event.delta.text };
        }
      } else if (event.event_type === "interaction.completed") {
        yield {
          kind: "done",
          interactionId: event.interaction?.id || currentInteractionId,
        };
        return;
      } else if (event.event_type === "error") {
        const msg = event.error?.message || `Stream error from ${model}`;
        throw new Error(msg);
      }
    }

    if (emittedAnyText) {
      yield { kind: "done", interactionId: currentInteractionId };
      return;
    }
    throw new Error(`No text delta returned by ${model}`);
  } catch (interactionsErr) {
    // If Interactions API rejects for this model/payload, try standard generateContentStream on the same model
    const { retryable } = isRetryableModelError(interactionsErr);
    if (!retryable) {
      throw interactionsErr;
    }

    const parts = inputParts.map((part) => {
      if (part.type === "text") {
        return { text: part.text };
      }
      return {
        inlineData: {
          mimeType: part.mime_type,
          data: part.data,
        },
      };
    });

    const contentStream = await ai.models.generateContentStream({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction,
      },
    });

    let emittedMeta = false;
    for await (const chunk of contentStream) {
      if (chunk.text) {
        if (!emittedMeta) {
          emittedMeta = true;
          yield { kind: "meta", model };
        }
        yield { kind: "delta", text: chunk.text };
      }
    }

    if (emittedMeta) {
      yield { kind: "done" };
      return;
    }

    throw interactionsErr;
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your environment variables to enable Meet Master AI.",
        },
        { status: 503 }
      );
    }

    const body = (await req.json().catch(() => null)) as MeetMasterRequestBody | null;
    if (!body || (!body.prompt?.trim() && !body.whiteboardImage && !body.attachments?.length)) {
      return NextResponse.json(
        { error: "Please provide a question, image, PDF, or whiteboard snapshot." },
        { status: 400 }
      );
    }

    const mode = body.mode === "meeting" ? "meeting" : "study";
    const thinkingLevel: AllowedThinkingLevel =
      body.thinkingDepth === "medium" ||
      body.thinkingDepth === "high" ||
      body.thinkingDepth === "xhigh"
        ? body.thinkingDepth
        : "high";

    const systemInstruction =
      mode === "study"
        ? `You are Meet Master AI, a crisp, university-level collaborative study tutor inside Meet-O-Mania.
Guidelines:
- Break down problems step-by-step with crystal clarity and rigor.
- Format all mathematical expressions and equations in KaTeX-compatible LaTeX using $...$ for inline math and $$...$$ on its own lines for display equations.
- Format all code inside fenced markdown code blocks with the language identifier.
- When given a whiteboard snapshot or homework image/PDF, carefully inspect every diagram, symbol, and handwritten equation before solving.
- At the end of conceptual or problem-solving explanations, offer a brief 3-question comprehension check so the study group can test themselves.`
        : `You are Meet Master AI in Meeting Assistant mode inside Meet-O-Mania.
Guidelines:
- Read the provided room context (title, subject, shared study goals, and recent chat transcript) to generate structured Session Summaries, Key Formulas & Takeaways, Action Items, or helpful workflow guidance.
- Keep math formatted with $...$ / $$...$$ KaTeX syntax and organize output cleanly with Markdown headings and bullet points.`;

    const contextLines: string[] = [];
    if (body.meetingContext) {
      if (body.meetingContext.title) {
        contextLines.push(`Room Title: ${body.meetingContext.title}`);
      }
      if (body.meetingContext.subject) {
        contextLines.push(`Subject: ${body.meetingContext.subject}`);
      }
      if (body.meetingContext.studyGoals?.length) {
        contextLines.push(
          "Shared Study Goals:\n" +
            body.meetingContext.studyGoals
              .map((g) => `- [${g.completed ? "x" : " "}] ${g.text}`)
              .join("\n")
        );
      }
      if (body.meetingContext.recentChat?.length) {
        contextLines.push(
          "Recent Room Chat:\n" +
            body.meetingContext.recentChat
              .slice(-25)
              .map((c) => `${c.senderName}: ${c.message}`)
              .join("\n")
        );
      }
    }

    const userText = [
      contextLines.length > 0 ? `[Room Context]\n${contextLines.join("\n\n")}` : "",
      body.prompt?.trim() || "Please analyze the attached study material.",
    ]
      .filter(Boolean)
      .join("\n\n");

    const inputParts: InputPart[] = [{ type: "text", text: userText }];

    if (body.whiteboardImage) {
      const cleaned = stripDataUrlPrefix(body.whiteboardImage);
      const mime = (cleaned.mimeType || "image/png") as
        | "image/png"
        | "image/jpeg"
        | "image/webp"
        | "image/gif";
      inputParts.push({
        type: "image",
        data: cleaned.data,
        mime_type: mime,
      });
    }

    if (Array.isArray(body.attachments)) {
      for (const att of body.attachments.slice(0, 4)) {
        if (!att?.data) continue;
        const cleaned = stripDataUrlPrefix(att.data);
        const mime = att.mimeType || cleaned.mimeType || "image/png";
        if (mime === "application/pdf") {
          inputParts.push({
            type: "document",
            data: cleaned.data,
            mime_type: "application/pdf",
          });
        } else if (mime.startsWith("image/")) {
          inputParts.push({
            type: "image",
            data: cleaned.data,
            mime_type: mime as "image/png" | "image/jpeg" | "image/webp" | "image/gif",
          });
        }
      }
    }

    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
    });

    const modelChain = buildModelChain(thinkingLevel);
    const encoder = new TextEncoder();

    const readable = new ReadableStream({
      async start(controller) {
        const errors: string[] = [];
        let succeeded = false;

        try {
          for (let i = 0; i < modelChain.length; i++) {
            const candidateModel = modelChain[i];
            let hasStreamedOutput = false;

            try {
              const gen = streamModelAttempt(
                ai,
                candidateModel,
                inputParts,
                systemInstruction,
                thinkingLevel,
                body.previousInteractionId
              );

              for await (const evt of gen) {
                if (evt.kind === "meta") {
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify({
                        type: "meta",
                        model: evt.model,
                        interactionId: evt.interactionId,
                      })}\n\n`
                    )
                  );
                } else if (evt.kind === "delta") {
                  hasStreamedOutput = true;
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify({
                        type: "delta",
                        text: evt.text,
                      })}\n\n`
                    )
                  );
                } else if (evt.kind === "done") {
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify({
                        type: "done",
                        model: candidateModel,
                        interactionId: evt.interactionId,
                      })}\n\n`
                    )
                  );
                }
              }

              succeeded = true;
              break;
            } catch (attemptErr) {
              const { message } = getErrorInfo(attemptErr);
              errors.push(`${candidateModel}: ${message}`);
              console.warn(`[Meet Master AI fallback] ${candidateModel} failed:`, message);

              // Do not retry/switch models if text already reached the user mid-stream
              if (hasStreamedOutput) {
                throw attemptErr;
              }

              const { retryable, isTransient } = isRetryableModelError(attemptErr);
              if (!retryable && i === modelChain.length - 1) {
                throw attemptErr;
              }

              if (i < modelChain.length - 1) {
                if (isTransient) {
                  await sleep(500);
                }
                continue;
              }
            }
          }

          if (!succeeded) {
            throw new Error(
              `All Gemini models are currently unavailable (${errors[errors.length - 1] || "please try again shortly"}). Please retry in a few seconds.`
            );
          }
        } catch (finalErr) {
          const { message } = getErrorInfo(finalErr);
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "error",
                error:
                  message ||
                  "All AI models are temporarily busy or unreachable. Please verify GEMINI_API_KEY and retry.",
              })}\n\n`
            )
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("[POST /api/ai/meet-master]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to communicate with Meet Master AI.",
      },
      { status: 500 }
    );
  }
}
