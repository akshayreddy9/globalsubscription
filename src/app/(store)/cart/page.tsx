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
  const crypto = cryptoEnabled();
  return (
    <>
      <PageHeader
        eyebrow="Checkout"
        title="Your cart"
        intro={
          crypto
            ? "Review your plans, fill in your details and pay. We start as soon as your payment is confirmed."
            : "Review your plans, then send your order to our team. We confirm it and reply with a secure payment link."
        }
      />
      <div className="container-x pt-10">
        <CartView products={products} crypto={crypto} secureLogin={credentialsEnabled()} />
      </div>
    </>
  );
}
