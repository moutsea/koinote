import { recordBrowserGrowthAction } from "../browserAnalytics";
import { Download, Laptop, Monitor } from "lucide-react";
import { InkClouds } from "../components/Ink";
import { PageContainer } from "../components/PageContainer";
import { DESKTOP_PACKAGES, DESKTOP_RELEASES_URL, desktopDownloadCopy } from "../desktopDownload";
import { useI18n } from "../i18n";

const INSTALLERS = {
  mac: ["mac-apple", "mac-intel"],
  windows: ["windows-x64"],
} as const;

const PLATFORM_NAMES = { mac: "macOS", windows: "Windows" };

function downloadOrder(): Array<keyof typeof INSTALLERS> {
  if (typeof navigator === "undefined") return ["mac", "windows"];
  const browser = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = browser.userAgentData?.platform || browser.platform;
  return /^win/i.test(platform) ? ["windows", "mac"] : ["mac", "windows"];
}

export function DownloadPage() {
  const { locale } = useI18n();
  const copy = desktopDownloadCopy[locale];
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds />
      <PageContainer className="relative flex-1 py-12 sm:py-20">
        <article className="mx-auto max-w-3xl space-y-8">
          <header className="space-y-4">
            <h1 className="kn-heading-cn text-3xl font-bold sm:text-5xl">{copy.title}</h1>
            <p className="leading-7" style={{ color: "var(--ink-mid)" }}>{copy.description}</p>
            <a href={`/editor?lang=${locale}`} className="inline-flex py-2 text-sm font-semibold underline underline-offset-4">{copy.web}</a>
          </header>
          <div className="grid gap-4 sm:grid-cols-2">
            {downloadOrder().map((platform) => {
              const Icon = platform === "mac" ? Laptop : Monitor;
              return (
                <section key={platform} className="flex flex-col gap-4 rounded-xl border p-5 sm:p-6" style={{ borderColor: "var(--ink-line)", background: "var(--ink-paper-soft)" }}>
                  <h2 className="flex items-center gap-2 text-xl font-semibold"><Icon className="h-5 w-5" aria-hidden="true" />{PLATFORM_NAMES[platform]}</h2>
                  <p className="text-sm leading-6" style={{ color: "var(--ink-mid)" }}>{copy[platform]}</p>
                  <ul className="mt-auto space-y-2">
                    {INSTALLERS[platform].map((key) => (
                      <li key={key}><a href={`/download/${key}`} onClick={() => recordBrowserGrowthAction("download_installer")} className="flex min-h-10 items-center gap-2 rounded-lg bg-[var(--ink-strong)] px-3 py-2 text-sm font-semibold text-[var(--ink-paper)] hover:opacity-85">
                        <Download className="h-4 w-4" aria-hidden="true" />{DESKTOP_PACKAGES[key].label}
                      </a></li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
          <section className="space-y-3 text-sm leading-7">
            <h2 className="text-lg font-semibold">{copy.installation}</h2>
            <p>{copy.signatures}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 font-semibold underline underline-offset-4">
              <a href="/download/checksums">{copy.verify}</a>
              <a href={DESKTOP_RELEASES_URL}>{copy.releases}</a>
            </div>
          </section>
        </article>
      </PageContainer>
    </div>
  );
}
