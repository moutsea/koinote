import type { QueryClient } from "@tanstack/react-query";
import { getBillingPricing } from "./api";
import { BILLING_PRICING_DATA_ID, validMembershipPrices, type BillingPricing } from "./billingCore";

export const billingPricingQuery = {
  queryKey: ["billing-pricing"] as const,
  queryFn: () => getBillingPricing(AbortSignal.timeout(5_000)),
  retry: false,
  retryOnMount: false,
  staleTime: 30_000,
};

export function seedBillingPricing(queryClient: QueryClient) {
  const snapshot = document.getElementById(BILLING_PRICING_DATA_ID);
  if (!snapshot) return;
  snapshot.remove();

  try {
    const pricing = JSON.parse(snapshot.textContent ?? "") as BillingPricing | null;
    if (!pricing || validMembershipPrices(pricing.prices).length === 0) return;
    // Render with the edge quote immediately and refresh it in the background.
    queryClient.setQueryData(billingPricingQuery.queryKey, { pricing }, { updatedAt: 1 });
  } catch {
    // An unreadable snapshot falls back to the normal public API request.
  }
}
