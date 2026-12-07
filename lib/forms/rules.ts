export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Server decides, using the server clock. Same rule for the page and for checkout.
export function isFormOpen(
  form: { is_open: boolean; deadline: string | null },
  now: Date,
) {
  if (!form.is_open) return false;
  if (form.deadline && new Date(form.deadline).getTime() <= now.getTime()) return false;
  return true;
}
