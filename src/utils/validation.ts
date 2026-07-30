/**
 * User ID validation and sanitization utility
 * 
 * Rules:
 * - Only lower case letters (a-z), numbers (0-9)
 * - Allowed special characters: '_', '$'
 * - Blocked: white spaces, upper case letters, all other special characters (e.g. '-', '.', '@', '!', etc.)
 * - Min length: 3, Max length: 25
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export const validateUserIdFormat = (userId: string): ValidationResult => {
  if (!userId || userId.trim().length === 0) {
    return { isValid: false, error: 'User ID is required.' };
  }

  const trimmed = userId.trim();

  if (userId !== trimmed || /\s/.test(userId)) {
    return { isValid: false, error: 'User ID cannot contain white spaces.' };
  }

  if (/[A-Z]/.test(userId)) {
    return { isValid: false, error: 'User ID must be in all lower case letters.' };
  }

  if (userId.length < 3) {
    return { isValid: false, error: 'User ID must be at least 3 characters long.' };
  }

  if (userId.length > 25) {
    return { isValid: false, error: 'User ID cannot exceed 25 characters.' };
  }

  // Regex strictly matching lower case letters, digits, _, $
  const validPattern = /^[a-z0-9_$]+$/;
  if (!validPattern.test(userId)) {
    return {
      isValid: false,
      error: 'Only lower case letters, numbers, _, and $ are allowed. Other special characters are blocked.',
    };
  }

  return { isValid: true };
};

/**
 * Normalizes input string to a candidate User ID:
 * Converts to lowercase, removes invalid characters (anything not a-z, 0-9, _, $).
 */
export const sanitizeUserIdInput = (input: string): string => {
  return input
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_$]/g, '');
};
