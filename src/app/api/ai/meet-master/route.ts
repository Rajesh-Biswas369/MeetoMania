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

function stripDataUrlPrefix(input: string): { data: string; mimeType?: string } {
  const match = input.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { data: input };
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
            "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your .env file to enable Meet Master AI.",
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

    const stream = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: inputParts,
      system_instruction: systemInstruction,
      previous_interaction_id: body.previousInteractionId || undefined,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      stream: true,
    });

    const encoder = new TextEncoder();

    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (event.event_type === "interaction.created") {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: "meta",
                    interactionId: event.interaction?.id,
                  })}\n\n`
                )
              );
            } else if (event.event_type === "step.delta") {
              if (event.delta?.type === "text" && event.delta.text) {
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      type: "delta",
                      text: event.delta.text,
                    })}\n\n`
                  )
                );
              }
            } else if (event.event_type === "interaction.completed") {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: "done",
                    interactionId: event.interaction?.id,
                  })}\n\n`
                )
              );
            } else if (event.event_type === "error") {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: "error",
                    error: event.error?.message || "AI stream error",
                  })}\n\n`
                )
              );
            }
          }
        } catch (streamErr) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "error",
                error:
                  streamErr instanceof Error
                    ? streamErr.message
                    : "Meet Master AI streaming interrupted.",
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
