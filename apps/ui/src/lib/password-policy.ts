const minimum = 8;
const maximum = 128;

export const PASSWORD_LENGTH_ERROR = `Password must contain between ${minimum} and ${maximum} Unicode code points.`;

export function hasValidPasswordLength(password: string): boolean {
  const length = [...password].length;
  return length >= minimum && length <= maximum;
}

// Native minLength counts UTF-16 units. The Unicode pattern also counts supplementary characters once.
export const passwordInputConstraints = {
  minLength: minimum,
  pattern: `[\\s\\S]{${minimum},${maximum}}`,
} as const;
