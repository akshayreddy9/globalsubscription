import Link from "next/link";
import { StoreChrome } from "@/components/store-chrome";
import { Icon } from "@/components/ui";

export default function NotFound() {
  return (
    <StoreChrome>
    <div className="container-x py-28 text-center">
      <p className="font-display text-7xl font-bold text-lime">404</p>
      <h1 className="mt-4 text-3xl font-extrabold">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-fg-2">The product may have moved, or the link may be mistyped.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="btn btn-primary">
          Browse subscriptions <Icon name="arrow" className="size-4" />
        </Link>
        <Link href="/help" className="btn btn-ghost">
          Help centre
        </Link>
      </div>
    </div>
    </StoreChrome>
  );
}
