import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/kit";
import { ProductTable } from "@/components/admin/product-table";
import { openCounts } from "@/lib/db/ops";
import { readCategories, readProducts } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage() {
  const [rows, categories, open] = await Promise.all([readProducts({ includeInactive: true }), readCategories(), openCounts()]);
  return (
    <>
      <PageTitle
        title="Products"
        description="Click a plan chip to mark it in or out of stock. Use the switch to hide a product without deleting it. The order here is the order on the store."
        actions={
          <Link href="/admin/products/new" className="btn btn-primary">
            + New product
          </Link>
        }
      />
      <ProductTable rows={rows.map(({ product, active }) => ({ product, active }))} categories={categories} waiting={open.restockByProduct} />
    </>
  );
}
