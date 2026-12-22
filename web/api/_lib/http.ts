export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function readJsonBody(request: Request): Promise<
  { body: unknown } | { response: Response }
> {
  try {
    return { body: await request.json() }
  } catch {
    return { response: jsonResponse({ error: 'O conteúdo enviado não é um JSON válido.' }, 400) }
  }
}
