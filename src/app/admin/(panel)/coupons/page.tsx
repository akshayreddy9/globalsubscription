import type { Metadata } from "next";
import { CouponManager } from "@/components/admin/coupon-manager";
import { PageTitle } from "@/components/admin/kit";
import { readCoupons } from "@/lib/db/ops";

export const metadata: Metadata = { title: "Coupons" };

export default async function CouponsPage() {
  const coupons = await readCoupons();
  return (
    <>
      <PageTitle title="Coupons" description="Discount codes for promotions, giveaways and returning customers. Limits and expiry dates are enforced when the order is saved." />
      <CouponManager coupons={coupons} />
    </>
  );
}
