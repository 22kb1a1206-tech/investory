export type ApiIssue = {
  path: string;
  message: string;
};

export class ApiError extends Error {
  status: number;
  issues?: ApiIssue[];

  constructor(message: string, status: number, issues?: ApiIssue[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = issues;
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError("Network error. Please check your connection and try again.", 0);
  }

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (!response.ok) {
        throw new ApiError(`Server error (${response.status}). Please try again.`, response.status);
      }
      throw new ApiError("Unexpected response format from server.", response.status);
    }
  }

  if (!response.ok) {
    const issues = Array.isArray(data.issues) ? (data.issues as ApiIssue[]) : undefined;
    const baseError = typeof data.error === "string" && data.error ? data.error : `Request failed (${response.status})`;
    const issueDetails =
      issues && issues.length > 0
        ? issues
            .map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message))
            .join("; ")
        : "";
    const message = issueDetails ? `${baseError}: ${issueDetails}` : baseError;
    throw new ApiError(message, response.status, issues);
  }

  return data as T;
}
