import { markdownAttachmentHeaders } from "@/lib/markdown-export";

export function markdownAttachmentResponse(
  body: string,
  filename: string,
): Response {
  return new Response(body, {
    status: 200,
    headers: markdownAttachmentHeaders(filename),
  });
}
