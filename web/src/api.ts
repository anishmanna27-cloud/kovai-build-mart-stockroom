export async function apiRequest<T>(
  api: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(body?.error || "Request failed");
  }

  return body as T;
}
