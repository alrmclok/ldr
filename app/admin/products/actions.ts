"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { VIEW_ONLY, getAdminContext, getEditContext } from "@/lib/admin/context";
import { MAX_NEW_PRODUCTS, newProductSchema, productFields } from "@/lib/admin/products";

type Db = Awaited<ReturnType<typeof getAdminContext>>["supabase"];
type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const UUID = /^[0-9a-f-]{36}$/i;
const BUCKET = "product-photos";

function dbError(e: { message: string }) {
  return process.env.NODE_ENV === "development"
    ? e.message
    : "Something went wrong while saving. Please try again.";
}
function done(): Result {
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---- ordering ---------------------------------------------------------------
// The menu shows categories in the order of their first product, and products by sort.
// So order = category blocks, each with its products. After any change we renumber
// sort as 10, 20, 30... in that order.

type Row = { id: string; category: string; sort: number };

async function loadRows(db: Db, formId: string): Promise<Row[]> {
  const { data } = await db
    .from("products")
    .select("id, category, sort, name")
    .eq("form_id", formId)
    .order("sort")
    .order("name");
  return (data ?? []) as Row[];
}

function groupRows(rows: Row[]) {
  const m = new Map<string, Row[]>();
  for (const r of rows) {
    const g = m.get(r.category);
    if (g) g.push(r);
    else m.set(r.category, [r]);
  }
  return m;
}

async function writeOrder(db: Db, rows: Row[]): Promise<string | null> {
  const changes = rows
    .map((r, i) => ({ id: r.id, sort: (i + 1) * 10, was: r.sort }))
    .filter((x) => x.sort !== x.was);
  const results = await Promise.all(
    changes.map((x) => db.from("products").update({ sort: x.sort }).eq("id", x.id)),
  );
  const bad = results.find((r) => r.error);
  return bad?.error ? dbError(bad.error) : null;
}

async function renumber(db: Db, formId: string) {
  const rows = await loadRows(db, formId);
  return writeOrder(db, [...groupRows(rows).values()].flat());
}

// ---- actions ----------------------------------------------------------------

export async function createProducts(formId: string, raw: unknown): Promise<Result> {
  if (!UUID.test(formId)) return fail("That form was not found.");
  const parsed = z
    .array(newProductSchema)
    .min(1, "There is nothing to add.")
    .max(MAX_NEW_PRODUCTS, `Add at most ${MAX_NEW_PRODUCTS} products at a time.`)
    .safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the products.");
  if (parsed.data.some((p) => p.photo_path && !p.photo_path.startsWith(`${formId}/`))) {
    return fail("A photo path is not valid.");
  }

  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  // Row rules hide other members' forms, so a miss also means "not yours".
  const { data: f } = await supabase.from("forms").select("id").eq("id", formId).maybeSingle();
  if (!f) return fail("Could not find that form.");

  const { error } = await supabase
    .from("products")
    .insert(parsed.data.map((p, i) => ({ form_id: formId, ...p, sort: 1_000_000 + i })));
  if (error) return fail(dbError(error));
  const err = await renumber(supabase, formId);
  if (err) return fail(err);
  return done();
}

export async function updateProduct(id: string, raw: unknown): Promise<Result> {
  if (!UUID.test(id)) return fail("That product was not found.");
  const parsed = productFields.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the product.");
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const { data, error } = await supabase
    .from("products")
    .update(parsed.data)
    .eq("id", id)
    .select("id, form_id");
  if (error) return fail(dbError(error));
  if (!data?.length) return fail("You can't change this product.");
  // The category may have changed, so tidy the order.
  const err = await renumber(supabase, data[0].form_id);
  if (err) return fail(err);
  return done();
}

export async function setSoldOut(id: string, soldOut: boolean): Promise<Result> {
  if (!UUID.test(id)) return fail("That product was not found.");
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const { data, error } = await supabase
    .from("products")
    .update({ sold_out: soldOut === true })
    .eq("id", id)
    .select("id");
  if (error) return fail(dbError(error));
  if (!data?.length) return fail("You can't change this product.");
  return done();
}

export async function setProductPhoto(id: string, path: string): Promise<Result> {
  if (!UUID.test(id)) return fail("That product was not found.");
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const { data: cur } = await supabase
    .from("products")
    .select("id, form_id, photo_path")
    .eq("id", id)
    .maybeSingle();
  if (!cur) return fail("You can't change this product.");
  if (!path.startsWith(`${cur.form_id}/`) || path.includes("..")) return fail("That file path is not valid.");

  const { error } = await supabase.from("products").update({ photo_path: path }).eq("id", id);
  if (error) return fail(dbError(error));
  if (cur.photo_path && cur.photo_path !== path) {
    await supabase.storage.from(BUCKET).remove([cur.photo_path]); // best effort
  }
  return done();
}

export async function deleteProduct(id: string): Promise<Result> {
  if (!UUID.test(id)) return fail("That product was not found.");
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const { data: cur } = await supabase
    .from("products")
    .select("id, form_id, photo_path")
    .eq("id", id)
    .maybeSingle();
  if (!cur) return fail("You can't change this product.");

  const { data, error } = await supabase.from("products").delete().eq("id", id).select("id");
  if (error) return fail(dbError(error));
  if (!data?.length) return fail("You can't change this product.");
  // Old orders keep their own copy of name and price, so they are not affected.
  if (cur.photo_path) await supabase.storage.from(BUCKET).remove([cur.photo_path]); // best effort
  const err = await renumber(supabase, cur.form_id);
  if (err) return fail(err);
  return done();
}

export async function moveProduct(id: string, dir: "up" | "down"): Promise<Result> {
  if (!UUID.test(id)) return fail("That product was not found.");
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const { data: cur } = await supabase
    .from("products")
    .select("id, form_id, category")
    .eq("id", id)
    .maybeSingle();
  if (!cur) return fail("You can't change this product.");

  const groups = groupRows(await loadRows(supabase, cur.form_id));
  const g = groups.get(cur.category);
  if (!g) return fail("That product was not found.");
  const i = g.findIndex((r) => r.id === id);
  const j = i + (dir === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= g.length) return { ok: true };
  [g[i], g[j]] = [g[j], g[i]];
  const err = await writeOrder(supabase, [...groups.values()].flat());
  if (err) return fail(err);
  return done();
}

export async function moveCategory(formId: string, category: string, dir: "up" | "down"): Promise<Result> {
  if (!UUID.test(formId)) return fail("That form was not found.");
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const groups = groupRows(await loadRows(supabase, formId));
  const keys = [...groups.keys()];
  const i = keys.indexOf(category);
  const j = i + (dir === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= keys.length) return { ok: true };
  [keys[i], keys[j]] = [keys[j], keys[i]];
  const err = await writeOrder(supabase, keys.flatMap((k) => groups.get(k) ?? []));
  if (err) return fail(err);
  return done();
}
