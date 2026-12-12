export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    ...init,
  });
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  const body = text ? JSON.parse(text) as { error?: string } : {};
  if (!response.ok) {
    throw new ApiError(response.status, body.error ?? response.statusText);
  }
  return body as T;
}

export type LoginResult = {
  status: "mfa_required" | "enrollment_required";
  username: string;
};

export type SessionResult = {
  username: string;
  totpEnabled: boolean;
};

export type TokenRow = {
  applicationName: string;
  applicationUrl: string;
  email: string;
  description: string;
  keyPrefix: string;
};
