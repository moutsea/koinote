import { recordBrowserGrowthAction } from "../browserAnalytics";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { Check, Coins, Crown, LoaderCircle } from "lucide-react";
import {
  ApiError,
  createAgentCreditsCheckout,
  createMembershipCheckout,
  getMembershipStatus,
  type AgentCreditPack,
} from "../api";
import { useCurrentUser } from "../auth";
import { InkClouds, PaperCard } from "../components/Ink";
import {
  DEFAULT_CURRENCY_BY_LOCALE,
  DEFAULT_FREE_STORAGE_QUOTA_BYTES,
  DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES,
  formatBillingPrice,
  billingPriceFor,
  validMembershipPrices,
} from "../billingCore";
import { billingPricingQuery } from "../billingPricingQuery";
import { PageContainer } from "../components/PageContainer";
import { useFaqStructuredData } from "../components/PublicFaq";
import { formatCreditPackPrice } from "../components/AgentCreditsCard";
import { interpolate, useI18n } from "../i18n";
import { formatBytes } from "../storage";
import { openMembershipCheckout } from "../externalNavigation";
import { authEntryHref } from "../loginRedirect";
import { isDesktopRuntime } from "../desktop/runtime";
import { publicCompare } from "../publicCompare";
import { publicFaq } from "../publicFaq";
import { keepPublicLocale } from "../seoMeta";

export function PricingPage() {
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const { t, locale } = useI18n();
  useFaqStructuredData(t.pricing.faqs);
  const searchStr = useRouterState({ select: (state) => state.location.searchStr });
  const requestedCurrency = new URLSearchParams(searchStr).get("currency")?.toLowerCase();
  const [chosenCurrency, setSelectedCurrency] = useState<string>();
  const defaultCurrency = DEFAULT_CURRENCY_BY_LOCALE[locale] ?? "usd";
  const selectedCurrency = chosenCurrency ?? (requestedCurrency && Object.values(DEFAULT_CURRENCY_BY_LOCALE).includes(requestedCurrency) ? requestedCurrency : defaultCurrency);
  const pricing = useQuery(billingPricingQuery);
  const checkout = useMutation({
    async mutationFn(currency: string) {
      const result = await createMembershipCheckout(currency);
      await openMembershipCheckout(result.url);
      return result;
    },
    onError(error) {
      if (
        error instanceof ApiError &&
        (error.code === "checkout_in_progress" ||
          error.code === "membership_already_active")
      ) {
        void queryClient.invalidateQueries({ queryKey: ["session"] });
        void queryClient.invalidateQueries({ queryKey: ["membership-status"] });
      }
    },
  });
  const checkoutErrorCode =
    checkout.error instanceof ApiError ? checkout.error.code : undefined;
  const checkoutInProgress = checkoutErrorCode === "checkout_in_progress";
  const membership = useQuery({
    queryKey: ["membership-status"],
    queryFn: getMembershipStatus,
    enabled: Boolean(user),
    retry: false,
    refetchInterval: (query) =>
      checkoutInProgress && !query.state.data?.membership.active ? 2_000 : false,
  });
  const creditCheckout = useMutation({
    async mutationFn({ pack, currency }: { pack: AgentCreditPack; currency: string }) {
      const result = await createAgentCreditsCheckout(pack.code, currency);
      await openMembershipCheckout(result.url);
      return result;
    },
  });

  const data = pricing.data?.pricing;
  const prices = validMembershipPrices(data?.prices);
  const selectedPrice = prices.length > 0
    ? billingPriceFor(prices, selectedCurrency, billingPriceFor(prices, defaultCurrency, prices[0]))
    : undefined;
  const freeStorage = formatBytes(data?.freeStorageQuotaBytes ?? DEFAULT_FREE_STORAGE_QUOTA_BYTES, locale);
  const lifetimeStorage = formatBytes(data?.lifetimeStorageQuotaBytes ?? DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES, locale);
  const lifetimePrice = selectedPrice
    ? formatBillingPrice(selectedPrice.amount, selectedPrice.currency, locale)
    : "—";
  const active =
    membership.data?.membership.active ?? user?.membershipTier === "lifetime";
  const creditPacks = data?.creditPacks ?? [];
  const returnSearch = new URLSearchParams({ lang: locale });
  if (selectedPrice) returnSearch.set("currency", selectedPrice.currency);
  const editorHref = authEntryHref("register", locale, `/editor?lang=${locale}`);
  const upgradeHref = authEntryHref("login", locale, `/pricing?${returnSearch}`);

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds withCinnabar />
      <PageContainer className="relative flex-1 py-6 sm:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1
            className="kn-heading-cn text-3xl font-bold tracking-tight sm:text-5xl"
            style={{ color: "var(--ink-black)" }}
          >
            {t.pricing.title}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 sm:mt-5 sm:text-base sm:leading-7" style={{ color: "var(--ink-mid)" }}>
            {t.pricing.subtitle}
          </p>
        </div>

        {pricing.isLoading && (
          <div className="flex items-center justify-center gap-2 mt-6 text-sm" style={{ color: "var(--ink-mid)" }}>
            <LoaderCircle className="h-4 w-4 animate-spin" />
            {t.pricing.loading}
          </div>
        )}
        {!pricing.isLoading && !selectedPrice && (
          <p role="status" className="mt-6 text-center text-sm" style={{ color: "var(--ink-mid)" }}>
            {t.pricing.loadFailed}
          </p>
        )}
          <>
            <div className="mx-auto mt-6 grid max-w-5xl grid-cols-2 items-start gap-2 sm:mt-10 sm:gap-5">
              <PricingCard
                name={t.pricing.freeName}
                description={t.pricing.freeDescription}
                price={formatBillingPrice(0, selectedPrice?.currency ?? selectedCurrency, locale)}
                period={t.pricing.freePeriod}
                included={t.pricing.included}
                features={t.pricing.freeFeatures.map((feature) =>
                  interpolate(feature, { storage: freeStorage }),
                )}
                action={user || isDesktopRuntime() ? (
                  <Link
                    to="/editor"
                    className="inline-flex w-full items-center justify-center rounded-full border px-5 py-2.5 text-sm font-semibold transition hover:bg-[var(--ink-wash-strong)]"
                    style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
                  >
                    {t.home.ctaStart}
                  </Link>
                ) : (
                  <a href={editorHref} className="inline-flex w-full items-center justify-center rounded-full border px-2 py-2.5 text-center text-sm font-semibold hover:underline" style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}>
                    {t.home.ctaRegister}
                  </a>
                )}
              />

              <PricingCard
                featured
                name={t.pricing.lifetimeName}
                description={t.pricing.lifetimeDescription}
                price={lifetimePrice}
                period={t.pricing.lifetimePeriod}
                summary={t.pricing.usageSummary}
                priceControl={
                  prices.length > 1 ? (
                    <label className="mt-4 block max-w-56 text-xs" style={{ color: "var(--ink-mid)" }}>
                      <span className="mb-1.5 block">{t.membership.currencyLabel}</span>
                      <select
                        value={selectedPrice?.currency.toLowerCase() ?? selectedCurrency}
                        onChange={(event) => setSelectedCurrency(event.target.value)}
                        disabled={checkout.isPending || checkoutInProgress}
                        className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none disabled:opacity-60"
                        style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
                      >
                        {prices.map((price) => (
                          <option key={price.currency} value={price.currency.toLowerCase()}>
                            {price.currency.toUpperCase()} · {formatBillingPrice(price.amount, price.currency, locale)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : undefined
                }
                included={t.pricing.included}
                badge={active ? t.membership.activeBadge : undefined}
                features={t.pricing.lifetimeFeatures.map((feature) =>
                  interpolate(feature, { storage: lifetimeStorage }),
                )}
                action={
                  active ? (
                    <Link
                      to="/settings"
                      search={{ section: "ai" }}
                      className="inline-flex w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition hover:opacity-85"
                      style={{ background: "var(--ink-strong)", color: "var(--ink-paper)" }}
                    >
                      {t.pricing.manageMembership}
                    </Link>
                  ) : user ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedPrice) return;
                        recordBrowserGrowthAction("pricing_upgrade");
                        checkout.mutate(selectedPrice.currency);
                      }}
                      disabled={
                        !data?.billingEnabled ||
                        !selectedPrice ||
                        checkout.isPending ||
                        checkoutInProgress
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60"
                      style={{ background: "var(--ink-strong)", color: "var(--ink-paper)" }}
                    >
                      {checkout.isPending && <LoaderCircle className="h-4 w-4 animate-spin" />}
                      {checkout.isPending ? t.membership.redirecting : t.membership.purchase}
                    </button>
                  ) : data?.billingEnabled && selectedPrice ? (
                    <a
                      href={upgradeHref}
                      onClick={() => recordBrowserGrowthAction("pricing_upgrade")}
                      className="inline-flex w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition hover:opacity-85"
                      style={{ background: "var(--ink-strong)", color: "var(--ink-paper)" }}
                    >
                      {t.pricing.loginToUpgrade}
                    </a>
                  ) : null
                }
                note={
                  active
                    ? t.pricing.active
                    : data && !data.billingEnabled
                      ? t.pricing.unavailable
                      : checkoutErrorCode === "checkout_in_progress"
                        ? t.membership.checkoutPending
                        : checkoutErrorCode === "membership_already_active"
                          ? t.membership.checkoutSuccess
                          : checkout.isError
                            ? t.membership.checkoutFailed
                        : undefined
                }
              />
            </div>

            {creditPacks.length > 0 && <section className="mx-auto mt-16 max-w-5xl">
              <div className="mx-auto max-w-2xl text-center">
                <Coins className="mx-auto h-6 w-6" style={{ color: "var(--ink-mid)" }} />
                <h2 className="kn-heading-cn mt-3 text-2xl font-bold" style={{ color: "var(--ink-black)" }}>
                  {t.pricing.creditsTitle}
                </h2>
                <p className="mt-3 text-sm leading-6" style={{ color: "var(--ink-mid)" }}>
                  {t.pricing.creditsDescription}
                </p>
                {prices.length > 1 && (
                  <label className="mx-auto mt-5 block max-w-56 text-left text-xs" style={{ color: "var(--ink-mid)" }}>
                    <span className="mb-1.5 block">{t.membership.currencyLabel}</span>
                    <select
                      value={selectedPrice?.currency.toLowerCase() ?? selectedCurrency}
                      onChange={(event) => setSelectedCurrency(event.target.value)}
                      disabled={creditCheckout.isPending}
                      className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none disabled:opacity-60"
                      style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
                    >
                      {prices.map((price) => (
                        <option key={price.currency} value={price.currency.toLowerCase()}>
                          {price.currency.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="mt-7 grid gap-4 sm:grid-cols-3">
                {creditPacks.map((pack) => (
                  <CreditPackCard
                    key={pack.code}
                    pack={pack}
                    currency={selectedPrice?.currency ?? selectedCurrency}
                    locale={locale}
                    action={active ? (
                      <button
                        type="button"
                        onClick={() => creditCheckout.mutate({
                          pack,
                          currency: selectedPrice?.currency ?? selectedCurrency,
                        })}
                        disabled={!data?.creditPurchaseEnabled || creditCheckout.isPending}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition hover:bg-[var(--ink-wash)] disabled:cursor-not-allowed disabled:opacity-50"
                        style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
                      >
                        {creditCheckout.isPending && creditCheckout.variables?.pack.code === pack.code && (
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                        )}
                        {t.pricing.buyCredits}
                      </button>
                    ) : undefined}
                  />
                ))}
              </div>
              <p className="mt-4 text-center text-xs leading-5" style={{ color: creditCheckout.isError ? "var(--cinnabar)" : "var(--ink-faint)" }}>
                {!active
                  ? t.pricing.creditsMembersOnly
                  : !data?.creditPurchaseEnabled
                    ? t.agentCredits.purchaseUnavailable
                    : creditCheckout.isError
                      ? t.agentCredits.checkoutFailed
                      : t.pricing.creditsNote}
              </p>
            </section>}

            <section className="mx-auto mt-20 max-w-4xl">
              <h2 className="kn-heading-cn text-center text-2xl font-bold" style={{ color: "var(--ink-black)" }}>
                {t.pricing.faqTitle}
              </h2>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {t.pricing.faqs.map((faq) => (
                  <PaperCard key={faq.question} className="p-5 sm:p-6">
                    <h3 className="font-semibold" style={{ color: "var(--ink-black)" }}>
                      {faq.question}
                    </h3>
                    <p className="mt-2 text-sm leading-6" style={{ color: "var(--ink-mid)" }}>
                      {faq.answer}
                    </p>
                  </PaperCard>
                ))}
              </div>
              <p className="mt-6 text-center text-sm">
                <Link
                  to="/faq"
                  search={keepPublicLocale}
                  className="underline decoration-cinnabar-400 underline-offset-4"
                  style={{ color: "var(--ink-mid)" }}
                >
                  {publicFaq[locale].viewAll}
                </Link>
              </p>
            </section>

            <p className="mt-12 text-center text-sm">
              <Link
                to="/compare"
                search={keepPublicLocale}
                className="underline decoration-cinnabar-400 underline-offset-4"
                style={{ color: "var(--ink-mid)" }}
              >
                {publicCompare[locale].index.linkLabel}
              </Link>
            </p>
          </>
      </PageContainer>
    </div>
  );
}

function CreditPackCard({
  pack,
  currency,
  locale,
  action,
}: {
  pack: AgentCreditPack;
  currency: string;
  locale: string;
  action?: React.ReactNode;
}) {
  return (
    <PaperCard className="flex flex-col p-5 text-center sm:p-6">
      <p className="text-2xl font-bold tabular-nums" style={{ color: "var(--ink-black)" }}>
        {pack.credits.toLocaleString(locale)}
      </p>
      <p className="mt-1 text-sm font-medium" style={{ color: "var(--ink-mid)" }}>credits</p>
      <p className="mt-4 text-lg font-semibold" style={{ color: "var(--ink-strong)" }}>
        {formatCreditPackPrice(pack, currency, locale)}
      </p>
      <div className="mt-auto">{action}</div>
    </PaperCard>
  );
}

function PricingCard({
  name,
  description,
  price,
  period,
  summary,
  priceControl,
  included,
  features,
  action,
  badge,
  note,
  featured = false,
}: {
  name: string;
  description: string;
  price: string;
  period: string;
  summary?: string;
  priceControl?: React.ReactNode;
  included: string;
  features: string[];
  action: React.ReactNode;
  badge?: string;
  note?: string;
  featured?: boolean;
}) {
  return (
    <article className={`min-w-0 rounded-2xl border p-3 sm:p-8 ${featured ? "shadow-lg" : ""}`} style={{ borderColor: "var(--ink-line)", background: "var(--ink-paper-soft)" }}>
      {badge && (
        <span
          className="mb-2 inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold"
          style={{ borderColor: "var(--ink-line)", background: "var(--ink-wash)", color: "var(--ink-strong)" }}
        >
          {featured && <Crown className="h-3.5 w-3.5" />}
          {badge}
        </span>
      )}
      <h2 className="kn-heading-cn break-words text-lg font-bold sm:text-xl" style={{ color: "var(--ink-black)" }}>
        {name}
      </h2>
      <div className="mt-3 sm:mt-5">
        <p className="break-words text-xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--ink-black)" }}>
          {price}
        </p>
        <p className="mt-1.5 text-xs" style={{ color: "var(--ink-faint)" }}>
          {period}
        </p>
        {priceControl}
      </div>
      <div className="mt-4 [&_a]:px-2 [&_a]:text-center [&_button]:px-2 sm:[&_a]:px-5 sm:[&_button]:px-5">
        {action}
        {summary && <p className="mt-2 text-xs leading-5" style={{ color: "var(--ink-mid)" }}>{summary}</p>}
        {note && (
          <p className="mt-3 text-center text-xs leading-5" style={{ color: "var(--ink-faint)" }}>
            {note}
          </p>
        )}
      </div>
      <details className="mt-4 border-t pt-3" style={{ borderColor: "var(--ink-line)" }}>
        <summary className="cursor-pointer text-sm font-semibold" style={{ color: "var(--ink-strong)" }}>{included}</summary>
        <p className="mt-2 text-sm leading-6" style={{ color: "var(--ink-mid)" }}>{description}</p>
        <ul className="mt-3 space-y-2">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-1.5 break-words text-sm leading-6 sm:gap-2.5" style={{ color: "var(--ink-strong)" }}>
              <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" style={{ color: "var(--ink-mid)" }} />
              <span className="min-w-0">{feature}</span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
