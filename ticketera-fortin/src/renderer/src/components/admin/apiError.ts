interface ApiError {
  response?: { data?: { message?: string } }
}

// Server messages are already in Spanish and say what to do (wrong password and attempts left,
// lock and minutes left, closed register, not configured).
export const apiErrorMessage = (error: unknown, fallback: string): string =>
  (error as ApiError)?.response?.data?.message ?? fallback
