export type AuthMode = 'signIn' | 'signUp'

export interface AuthFormValues {
  email: string
  password: string
  confirmPassword: string
}

export interface AuthFormErrors {
  email?: string
  password?: string
  confirmPassword?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim()
  if (!trimmed) return 'Email is required'
  if (!EMAIL_PATTERN.test(trimmed)) return 'Enter a valid email address'
  return undefined
}

export function validateSignInPassword(password: string): string | undefined {
  if (!password) return 'Password is required'
  return undefined
}

export function validateSignUpPassword(password: string): string | undefined {
  if (!password) return 'Password is required'

  const hasMinLength = password.length >= 6
  const hasNumber = /\d/.test(password)
  const hasUppercase = /[A-Z]/.test(password)

  if (!hasMinLength || !hasNumber || !hasUppercase) {
    return 'Password must be at least 6 characters and include a number and a capital letter'
  }

  return undefined
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | undefined {
  if (!confirmPassword) return 'Please confirm your password'
  if (confirmPassword !== password) return 'Passwords do not match'
  return undefined
}

export function validateAuthForm(
  mode: AuthMode,
  values: AuthFormValues,
): AuthFormErrors {
  const errors: AuthFormErrors = {}

  const emailError = validateEmail(values.email)
  if (emailError) errors.email = emailError

  const passwordError =
    mode === 'signIn'
      ? validateSignInPassword(values.password)
      : validateSignUpPassword(values.password)
  if (passwordError) errors.password = passwordError

  if (mode === 'signUp') {
    const confirmError = validateConfirmPassword(
      values.password,
      values.confirmPassword,
    )
    if (confirmError) errors.confirmPassword = confirmError
  }

  return errors
}

export function hasErrors(errors: AuthFormErrors): boolean {
  return Object.keys(errors).length > 0
}
