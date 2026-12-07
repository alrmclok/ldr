"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah } from "@/lib/format";
import { compressUnder, IMAGE_PRESETS } from "@/lib/image/compress";
import { submitProof } from "./actions";

const inputCls =
  "w-full rounded-card border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-primary";

export function ProofForm({ token, total }: { token: string; total: number }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null); // original stays local until you send
  const [preview, setPreview] = useState<string | null>(null);
  const [senderName, setSenderName] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const amountNum = Number(amount.replace(/\D/g, ""));

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const f = e.target.files?.[0];
    if (!f) {
      setFile(null);
      setPreview(null);
      return;
    }
    if (!f.type.startsWith("image/")) {
      setError("Please choose an image.");
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!file) return setError("Add your payment proof image.");
    if (!amountNum) return setError("Enter the amount you sent.");

    startTransition(async () => {
      try {
        // compress in the browser right before sending; the server only ever sees the small file
        const small = await compressUnder(file, 900_000, IMAGE_PRESETS.proof);
        const fd = new FormData();
        fd.set("token", token);
        fd.set("senderName", senderName);
        fd.set("amountSent", String(amountNum));
        fd.set("note", note);
        fd.set("file", small);
        const res = await submitProof(fd);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setFile(null);
        setPreview(null);
        setAmount("");
        setNote("");
        if (inputRef.current) inputRef.current.value = "";
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not upload. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
      <h3 className="font-medium">After you pay, send your proof</h3>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Your name on the payment (optional)</span>
        <input value={senderName} onChange={(e) => setSenderName(e.target.value)} className={inputCls} />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          Amount you sent<span className="ml-0.5 text-primary">*</span>
        </span>
        <input
          inputMode="numeric"
          placeholder={String(total)}
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
          className={inputCls}
        />
        {amountNum > 0 && amountNum !== total && (
          <span className="text-muted">
            That is different from your total ({formatRupiah(total)}). You can still send it, the booth will
            check.
          </span>
        )}
      </label>

      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          Payment proof (screenshot or photo)<span className="ml-0.5 text-primary">*</span>
        </span>
        <input ref={inputRef} type="file" accept="image/*" onChange={onFile} className="w-full cursor-pointer rounded-card border border-line bg-surface p-1.5 text-base text-muted outline-none focus:border-primary file:mr-3 file:cursor-pointer file:rounded-card file:border-0 file:bg-primary file:px-3.5 file:py-2 file:text-sm file:font-semibold file:text-primary-fg hover:file:opacity-90" />
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- local preview, not uploaded yet
          <img src={preview} alt="Your payment proof" className="mt-2 max-h-56 w-auto rounded-card border border-line" />
        )}
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Note (optional)</span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
      </label>

      {error && (
        <p role="alert" className="rounded-card bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-card bg-primary py-3 text-base font-semibold text-primary-fg disabled:opacity-60"
      >
        {pending ? "Sending..." : "Send proof"}
      </button>
    </form>
  );
}
