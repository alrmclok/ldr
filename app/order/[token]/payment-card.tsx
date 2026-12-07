import { formatRupiah, qrisUrl, safeUrl } from "@/lib/format";
import type { OrderData } from "@/lib/order-queries";
import { readSocialLinks, socialLabel } from "@/lib/social";
import { orderMessage, waLink } from "@/lib/whatsapp";
import { CopyButton } from "./copy-button";
import { ProofForm } from "./proof-form";

export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      {title && <h2 className="mb-3 text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

const buttonCls =
  "inline-block w-full rounded-card bg-primary py-3 text-center text-base font-semibold text-primary-fg";

function Amount({ total }: { total: number }) {
  return (
    <div className="mb-4 rounded-card bg-label px-4 py-3 text-center text-label-fg">
      <p className="text-sm">Amount to send</p>
      <p className="text-2xl font-semibold">{formatRupiah(total)}</p>
      <CopyButton text={String(total)} label="Copy amount" className="mt-2" />
    </div>
  );
}

export function PaymentCard({ token, data }: { token: string; data: OrderData }) {
  const { order, form, member } = data;

  if (order.payment_mode === "qris") {
    const img = qrisUrl(form.qris_path);
    return (
      <Card title="Pay with QRIS">
        <Amount total={order.total} />
        {img ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- member's QRIS image */}
            <img src={img} alt="QRIS code" className="mx-auto w-64 max-w-full rounded-card bg-white p-2" />
            <p className="mt-2 text-center text-sm text-muted">
              Scan with any banking or e-wallet app. Touch and hold the image to save it.
            </p>
          </>
        ) : (
          <p className="text-muted">The booth has not added a QRIS image yet. Please contact them.</p>
        )}
        <ProofForm token={token} total={order.total} />
      </Card>
    );
  }

  if (order.payment_mode === "paypal") {
    const link = safeUrl(form.paypal_link);
    return (
      <Card title="Pay with PayPal">
        <Amount total={order.total} />
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className={buttonCls}>
            Open PayPal
          </a>
        ) : (
          <p className="text-muted">The booth has not added a PayPal link yet. Please contact them.</p>
        )}
        <p className="mt-2 text-sm text-muted">
          The total is in rupiah. If PayPal asks for another currency, ask {member.name} for the amount.
        </p>
        <ProofForm token={token} total={order.total} />
      </Card>
    );
  }

  if (order.payment_mode === "whatsapp") {
    const text = orderMessage({
      memberName: member.name,
      code: order.order_code,
      total: order.total,
      items: order.items,
      buyerName: order.buyer_name,
      intro: "I placed a pre-order and would like to pay via WhatsApp.",
    });
    return (
      <Card title="Pay via WhatsApp">
        <Amount total={order.total} />
        {form.whatsapp_number ? (
          <>
            <a href={waLink(form.whatsapp_number, text)} target="_blank" rel="noopener noreferrer" className={buttonCls}>
              Pay via WhatsApp
            </a>
            <p className="mt-2 text-sm text-muted">
              Your order code and items are filled in for you. Opening WhatsApp shares your number with{" "}
              {member.name}.
            </p>
          </>
        ) : (
          <p className="text-muted">The booth has not added a WhatsApp number yet. Please contact them.</p>
        )}
      </Card>
    );
  }

  // social media DM: every account the member ticked for payment
  const accounts = readSocialLinks(member.social_links)
    .filter((l) => l.pay)
    .map((l) => ({ label: socialLabel(l), href: safeUrl(l.url) }))
    .filter((a): a is { label: string; href: string } => a.href !== null);
  const text = orderMessage({
    memberName: member.name,
    code: order.order_code,
    total: order.total,
    items: order.items,
    buyerName: order.buyer_name,
    intro: "I placed a pre-order and would like to pay here.",
  });
  return (
    <Card title="Pay via social media">
      <Amount total={order.total} />
      <p className="mb-3 text-sm">
        Send {member.name} a message {accounts.length > 1 ? "on any of these accounts" : "on their account"} with your
        order code. They will tell you how to pay.
      </p>
      <div className="flex flex-col gap-2">
        {accounts.length === 0 && (
          <p className="text-muted">The booth has not added a social media account yet. Please contact them.</p>
        )}
        {accounts.map((a) => (
          <a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className={buttonCls}>
            Open {a.label}
          </a>
        ))}
        {accounts.length > 0 && (
          <CopyButton text={text} label="Copy message with order details" className="w-full py-2.5" />
        )}
      </div>
    </Card>
  );
}
