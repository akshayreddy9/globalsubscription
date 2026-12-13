import type { Metadata } from "next";
import { CartView } from "@/components/cart";
import { PageHeader } from "@/components/ui";
import { listProducts } from "@/lib/catalog";
import { credentialsEnabled } from "@/lib/credentials";
import { cryptoEnabled } from "@/lib/payments/crypto";

export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const products = await listProducts();
  return (
    <>
      <PageHeader eyebrow="Checkout" title="Your cart" intro="Review your plans, then send your order to our team. We confirm it and reply with a secure payment link." />
      <div className="container-x pt-10">
        <CartView products={products} crypto={cryptoEnabled()} secureLogin={credentialsEnabled()} />
      </div>
    </>
  );
}
