export function getBoundedIntegerParam({
  value,
  defaultValue,
  min,
  max,
}: {
  value: string | null;
  defaultValue: number;
  min: number;
  max: number;
}) {
  const parsed = Number(value ?? defaultValue);

  if (!Number.isFinite(parsed)) {
    return defaultValue;
  }

  return Math.max(min, Math.min(max, Math.floor(parsed)));
}