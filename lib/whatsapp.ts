import { formatRupiah } from "@/lib/format";
import type { OrderItem } from "@/lib/orders";

// Indonesian numbers often start with 0; wa.me wants the country code (62), digits only.
export function waNumber(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  return d;
}

export function waLink(raw: string, text: string) {
  return `https://wa.me/${waNumber(raw)}?text=${encodeURIComponent(text)}`;
}

export function orderMessage(opts: {
  memberName: string;
  code: string;
  total: number;
  items: OrderItem[];
  buyerName: string;
  intro: string;
}) {
  const lines = opts.items.map((i) => `- ${i.quantity} x ${i.name}`);
  return [
    `Hi ${opts.memberName}! ${opts.intro}`,
    `Order code: ${opts.code}`,
    `Name: ${opts.buyerName}`,
    ...lines,
    `Total: ${formatRupiah(opts.total)}`,
  ].join("\n");
}
