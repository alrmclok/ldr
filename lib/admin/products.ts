import { z } from "zod";

// Row shape the products page passes to the client.
export type ProductItem = {
  id: string;
  name: string;
  price: number;
  photo_path: string | null;
  category: string;
  sort: number;
  max_per_order: number | null;
  sold_out: boolean;
};

const text = (max: number) => z.string().trim().max(max);

export const productFields = z.object({
  name: text(80).min(1, "Give the product a name."),
  price: z
    .number({ error: "Enter a price." })
    .int("Use whole rupiah.")
    .min(0, "The price cannot be negative.")
    .max(100_000_000, "That price is too high."),
  category: text(40).min(1, "Pick a category, for example a fandom or product type."),
  max_per_order: z.number().int().min(1).max(99).nullable(),
  sold_out: z.boolean(),
});

export const newProductSchema = productFields.extend({ photo_path: z.string().max(200).nullable() });

// Keep in sync with MAX_DRAFTS in app/admin/products/util.ts
export const MAX_NEW_PRODUCTS = 60;
