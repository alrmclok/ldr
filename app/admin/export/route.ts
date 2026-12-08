import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { toCsv } from "@/lib/csv";
import { formatDateTime } from "@/lib/format";
import { pickupLabel } from "@/lib/pickup";
import { PAYMENT_LABEL, STATUS_LABEL, type OrderItem } from "@/lib/orders";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 1000;

type Row = {
  order_code: string;
  created_at: string;
  status: string;
  payment_mode: string;
  buyer_name: string;
  buyer_email: string;
  buyer_whatsapp: string | null;
  pickup_day: number;
  items: OrderItem[];
  total: number;
  picked_up: boolean;
  internal_note: string;
  answers: Record<string, { question: string; answer: string | string[] }> | null;
  forms: { title: string; members: { name: string } | null } | null;
  payment_proofs: { amount_sent: number | null; uploaded_at: string }[];
};

// GET /admin/export            -> every order you are allowed to see
// GET /admin/export?form=<id>  -> one form
// Runs as the logged-in user, so row rules limit the rows to your own.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Please log in.", { status: 401 });

  const formId = request.nextUrl.searchParams.get("form");
  if (formId && !UUID.test(formId)) return new NextResponse("Bad form id.", { status: 400 });

  const rows: Row[] = [];
  for (let page = 0; page < 20; page++) {
    let q = supabase
      .from("orders")
      .select(
        "order_code, created_at, status, payment_mode, buyer_name, buyer_email, buyer_whatsapp, pickup_day, items, total, picked_up, internal_note, answers, forms(title, members(name)), payment_proofs(amount_sent, uploaded_at)",
      )
      .order("created_at", { ascending: false })
      .order("id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (formId) q = q.eq("form_id", formId);
    const { data, error } = await q;
    if (error) {
      console.error("export: could not read orders", error);
      return new NextResponse("Could not read the orders.", { status: 500 });
    }
    const batch = (data ?? []) as unknown as Row[];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }

  const header = [
    "Order code", "Placed", "Member", "Form", "Status", "Payment", "Buyer name", "Buyer email",
    "Buyer WhatsApp", "Pickup day", "Items", "Total (IDR)", "Picked up", "Proofs sent",
    "Last amount sent", "Internal note", "Answers",
  ];
  const body = rows.map((r) => {
    const lastProof = [...(r.payment_proofs ?? [])].sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at))[0];
    return [
      r.order_code,
      formatDateTime(r.created_at),
      r.forms?.members?.name ?? "",
      r.forms?.title ?? "",
      STATUS_LABEL[r.status] ?? r.status,
      PAYMENT_LABEL[r.payment_mode] ?? r.payment_mode,
      r.buyer_name,
      r.buyer_email,
      r.buyer_whatsapp ?? "",
      pickupLabel(r.pickup_day),
      r.items.map((i) => `${i.quantity} x ${i.name}`).join("; "),
      r.total,
      r.picked_up ? "Yes" : "No",
      r.payment_proofs?.length ?? 0,
      lastProof?.amount_sent ?? "",
      r.internal_note,
      Object.values(r.answers ?? {})
        .map((a) => `${a.question}: ${Array.isArray(a.answer) ? a.answer.join(", ") : a.answer}`)
        .join(" | "),
    ];
  });

  const date = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const slug =
    formId && rows[0]?.forms?.title
      ? rows[0].forms.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)
      : "all";
  return new NextResponse(toCsv([header, ...body]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ldr-orders-${slug || "form"}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
