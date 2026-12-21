import urlMetadata from "url-metadata";

export async function POST(request: Request) {
  const requestBody: unknown = await request.json();

  if (
    typeof requestBody !== "object" ||
    requestBody === null ||
    !("urlCandidate" in requestBody) ||
    typeof requestBody.urlCandidate !== "string" ||
    !requestBody.urlCandidate
  ) {
    return new Response(null, { status: 422 });
  }

  try {
    const res = await urlMetadata(requestBody.urlCandidate);
    return Response.json(res);
  } catch {
    return new Response(null, { status: 422 });
  }
}
