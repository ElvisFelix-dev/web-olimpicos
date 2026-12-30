import { API_URL } from '@/constants/config';

type ApiEnvelope<T> = { success: boolean; data: T; message?: string };
export type ApiError = Error & { status?: number };

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.message || `Erro HTTP ${response.status}`) as ApiError;
    error.status = response.status;
    throw error;
  }
  if (payload && typeof payload === 'object' && 'success' in payload) {
    if (!(payload as ApiEnvelope<T>).success) throw new Error((payload as {message?: string}).message || 'Não foi possível concluir a operação.');
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

export async function publicRequest<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return parseResponse<T>(response);
}

export async function authenticatedRequest<T>(
  path: string,
  accessToken: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  return parseResponse<T>(response);
}


export async function authenticatedMultipartRequest<T>(
  path: string,
  accessToken: string,
  body: FormData,
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body,
  });
  return parseResponse<T>(response);
}
