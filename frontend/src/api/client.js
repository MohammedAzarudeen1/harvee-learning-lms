const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "/api" : "http://localhost:5000/api");

export class ApiError extends Error {
  constructor(message, status = 500, errors = undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, headers = {} } = options;

  const requestHeaders = {
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Unable to reach the server. Please check that the backend is running.",
      0,
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload?.message || `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload?.errors);
  }

  return payload;
}

export function formatApiError(err, fallback = "Something went wrong.") {
  const baseMessage = err?.message || fallback;
  if (!Array.isArray(err?.errors) || err.errors.length === 0) {
    return baseMessage;
  }
  const detailMessages = err.errors
    .map((issue) => issue?.message)
    .filter((msg) => Boolean(msg) && msg !== baseMessage);
  if (detailMessages.length === 0) {
    return baseMessage;
  }
  return `${baseMessage}: ${detailMessages[0]}`;
}
