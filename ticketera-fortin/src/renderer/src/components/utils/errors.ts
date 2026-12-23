interface ApiError {
  response?: { data?: { message?: string } }
}

// Message to show for a failed request: the API's own message (already in Spanish), else the
// error's message, else the fallback.
export const errorMessage = (error: unknown, fallback: string): string =>
  (error as ApiError)?.response?.data?.message ||
  (error instanceof Error ? error.message : '') ||
  fallback
