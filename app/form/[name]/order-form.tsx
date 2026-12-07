"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah } from "@/lib/format";
import { PAYMENT_CHOICE_LABEL } from "@/lib/orders";
import { resolveQuestions } from "@/lib/forms/defaults";
import { EMAIL_RE } from "@/lib/forms/rules";
import type { Answers, AnswerValue, PaymentMode, PublicForm, PublicProduct } from "@/lib/forms/types";
import { placeOrder } from "./actions";
import { ProductPicker } from "./product-picker";
import { QuestionField } from "./question-field";

export function OrderForm({
  form,
  products,
  preview = false,
}: {
  form: PublicForm;
  products: PublicProduct[];
  preview?: boolean; // members trying their own form: nothing is saved
}) {
  const router = useRouter();
  const questions = useMemo(() => resolveQuestions(form.questions), [form.questions]);

  const [answers, setAnswers] = useState<Answers>({});
  const [cart, setCart] = useState<Record<string, number>>({});
  const [paymentMode, setPaymentMode] = useState<PaymentMode | "">(
    form.payment_modes.length === 1 ? form.payment_modes[0] : "",
  );
  const [website, setWebsite] = useState(""); // honeypot
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [previewDone, setPreviewDone] = useState(false);

  const lines = products
    .filter((p) => (cart[p.id] ?? 0) > 0)
    .map((p) => ({ product: p, quantity: cart[p.id] }));
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const total = lines.reduce((n, l) => n + l.quantity * l.product.price, 0);

  function setQty(id: string, qty: number) {
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
    setErrors((e) => ({ ...e, products: "" }));
  }

  function setAnswer(id: string, v: AnswerValue) {
    setAnswers((a) => ({ ...a, [id]: v }));
    setErrors((e) => ({ ...e, [id]: "" }));
  }

  function validate() {
    const e: Record<string, string> = {};
    for (const q of questions) {
      if (q.type === "product_picker") {
        if (lines.length === 0) e[q.id] = "Pick at least one item.";
        continue;
      }
      const v = answers[q.id];
      const empty = v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");
      if (q.required && empty) e[q.id] = "This is required.";
      else if (q.field === "buyer_email" && !empty && !EMAIL_RE.test(String(v).trim())) {
        e[q.id] = "Enter a valid email.";
      }
    }
    if (!paymentMode) e.payment = "Choose how you'll pay.";
    return e;
  }

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError(null);
    setPreviewDone(false);
    const e = validate();
    setErrors(e);
    const firstKey = Object.keys(e)[0];
    if (firstKey) {
      document.getElementById(`q-${firstKey}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (preview) {
      setPreviewDone(true); // preview never calls placeOrder
      return;
    }
    startTransition(async () => {
      const res = await placeOrder({
        formId: form.id,
        answers,
        items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
        paymentMode,
        website,
      });
      if (!res.ok) {
        setFormError(res.error);
        setErrors(res.fieldErrors ?? {});
        return;
      }
      router.push(`/order/${res.token}`);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {questions.map((q) =>
        q.type === "product_picker" ? (
          <div key={q.id} id={`q-${q.id}`} className="scroll-mt-4">
            <h2 className="mb-1 text-lg font-semibold">{q.title}</h2>
            {q.help && <p className="mb-2 text-sm text-muted">{q.help}</p>}
            <ProductPicker products={products} cart={cart} onChange={setQty} error={errors[q.id]} />
          </div>
        ) : (
          <QuestionField
            key={q.id}
            q={q}
            value={answers[q.id]}
            onChange={(v) => setAnswer(q.id, v)}
            error={errors[q.id]}
            pickupDays={form.pickup_days}
          />
        ),
      )}

      {/* honeypot: hidden from people, bots fill it */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <section id="checkout" className="scroll-mt-4 rounded-card border border-line bg-surface p-4">
        <h2 className="mb-3 text-lg font-semibold">Check out</h2>

        {lines.length === 0 ? (
          <p className="text-muted">Your cart is empty. Pick something from the menu above.</p>
        ) : (
          <ul className="mb-3 flex flex-col gap-1.5 text-sm">
            {lines.map(({ product, quantity }) => (
              <li key={product.id} className="flex justify-between gap-3">
                <span>
                  {quantity} &times; {product.name}
                </span>
                <span className="shrink-0">{formatRupiah(product.price * quantity)}</span>
              </li>
            ))}
            <li className="mt-1 flex justify-between border-t border-line pt-2 text-base font-semibold">
              <span>Total</span>
              <span>{formatRupiah(total)}</span>
            </li>
          </ul>
        )}

        <div id="q-payment" className="scroll-mt-4">
          {form.payment_modes.length > 1 ? (
            <fieldset className="mb-3">
              <legend className="mb-2 font-medium">How will you pay?</legend>
              <div className="flex flex-col gap-2">
                {form.payment_modes.map((m) => (
                  <label key={m} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMode === m}
                      onChange={() => {
                        setPaymentMode(m);
                        setErrors((e) => ({ ...e, payment: "" }));
                      }}
                      className="size-4 accent-[var(--primary)]"
                    />
                    {PAYMENT_CHOICE_LABEL[m]}
                  </label>
                ))}
              </div>
              {errors.payment && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {errors.payment}
                </p>
              )}
            </fieldset>
          ) : (
            paymentMode && (
              <p className="mb-3 text-sm text-muted">Payment: {PAYMENT_CHOICE_LABEL[paymentMode]}</p>
            )
          )}
        </div>

        <p className="mb-3 text-sm text-muted">
          Orders are final once submitted. You will get an order code and a link to follow your order.
        </p>

        {previewDone && (
          <p role="status" className="mb-3 rounded-card bg-label px-3 py-2 text-sm text-label-fg">
            Preview only: everything checks out. A real buyer would see the payment screen now. Nothing was saved.
          </p>
        )}

        {formError && (
          <p role="alert" className="mb-3 rounded-card bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-card bg-primary py-3 text-base font-semibold text-primary-fg disabled:opacity-60"
        >
          {pending ? "Placing order..." : preview ? "Try placing the order (preview)" : "Place order"}
        </button>
      </section>

      {itemCount > 0 && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
            <div className="text-sm">
              <p className="text-muted">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </p>
              <p className="text-base font-semibold">{formatRupiah(total)}</p>
            </div>
            <button
              type="button"
              onClick={() => document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-fg"
            >
              Check out
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
