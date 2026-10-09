import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/chat-transcription")({
  server: { handlers: { POST: async ({ request }) => {
    const { transcribeChatRequest } = await import("@/lib/chat-transcription.server");
    return transcribeChatRequest(request);
  } } },
});