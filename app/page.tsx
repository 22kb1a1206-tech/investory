import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  CircleAlert,
  ClipboardCheck,
  Clock3,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";

const features = [
  {
    icon: Boxes,
    title: "Know what’s on hand",
    description:
      "Keep products, stock levels, and locations in one clear view. Find what you need without digging through spreadsheets.",
  },
  {
    icon: Clock3,
    title: "Stay ahead of expiry",
    description:
      "Track stock by batch and expiry date, and use FEFO workflows to move the right items first.",
  },
  {
    icon: Truck,
    title: "Make receiving easier",
    description:
      "Connect purchasing and suppliers to the stock that arrives, with a reliable history of every movement.",
  },
  {
    icon: ClipboardCheck,
    title: "Keep every change accountable",
    description:
      "Give your team the right access and maintain an audit trail of important inventory activity.",
  },
];

const sampleProducts = [
  { name: "Oat milk · 1L", sku: "DRK-1042", qty: "128", status: "In stock", tone: "green" },
  { name: "Cold brew · 250ml", sku: "DRK-2088", qty: "24", status: "Low stock", tone: "amber" },
  { name: "Almond butter · 400g", sku: "PAN-0316", qty: "0", status: "Out of stock", tone: "rose" },
];

export default function HomePage() {
  return (
    <main className="overflow-hidden bg-white text-slate-950">
      <header className="relative z-10 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-4 sm:px-8">
          <Link href="/" aria-label="SmartStock home" className="flex shrink-0 items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm shadow-teal-900/15">
              <Boxes size={20} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight">SmartStock</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <Link href="#features" className="transition hover:text-slate-950">Features</Link>
            <Link href="#how-it-works" className="transition hover:text-slate-950">How it works</Link>
            <Link href="#teams" className="transition hover:text-slate-950">For your team</Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link href="/signin" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950">
              Sign in
            </Link>
            <Link href="/signup" className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 sm:px-4">
              Get started <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative isolate">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_68%_30%,rgba(204,251,241,0.72),transparent_38%),linear-gradient(to_bottom,#f8fbfa,white)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:py-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/80 px-3 py-1.5 text-xs font-semibold tracking-wide text-teal-800 shadow-sm">
              <span className="size-1.5 rounded-full bg-teal-600" />
              INVENTORY, IN SYNC
            </div>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-slate-950 sm:text-5xl lg:text-[3.65rem]">
              A clearer picture of
              <span className="text-teal-700"> every item.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Keep stock, batches, and purchasing in step. SmartStock gives your team one dependable place to manage inventory and make the next move with confidence.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/signup" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-teal-800">
                Create your workspace <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="#features" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50">
                Explore the platform
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-teal-700" aria-hidden="true" /> Set up your own workspace</span>
              <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-teal-700" aria-hidden="true" /> Built for teams</span>
            </div>
          </div>

          <div aria-label="SmartStock inventory dashboard preview" className="relative mx-auto w-full max-w-[620px] lg:ml-auto">
            <div aria-hidden="true" className="absolute -inset-5 rounded-[2rem] bg-teal-100/70 blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_28px_80px_-32px_rgba(15,23,42,0.3)]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700"><Boxes size={17} aria-hidden="true" /></span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Inventory overview</p>
                    <p className="text-[11px] text-slate-500">Workspace snapshot</p>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">Preview data</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 bg-slate-50/80 p-3.5 sm:gap-3 sm:p-5">
                <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                  <p className="text-[10px] font-medium text-slate-500 sm:text-xs">Products</p>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">248</p>
                  <p className="mt-1 hidden text-[10px] text-slate-400 sm:block">Across your catalog</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                  <p className="text-[10px] font-medium text-slate-500 sm:text-xs">In stock</p>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">1,864</p>
                  <p className="mt-1 hidden text-[10px] text-slate-400 sm:block">Units available</p>
                </div>
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 sm:p-4">
                  <p className="flex items-center gap-1 text-[10px] font-medium text-amber-800 sm:text-xs"><CircleAlert size={12} aria-hidden="true" /> Needs attention</p>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">07</p>
                  <p className="mt-1 hidden text-[10px] text-amber-800/70 sm:block">Low stock items</p>
                </div>
              </div>

              <div className="px-3.5 pb-3.5 sm:px-5 sm:pb-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-800 sm:text-sm">Stock at a glance</p>
                  <span className="text-[10px] font-medium text-slate-400">Example view</span>
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="grid grid-cols-[1.4fr_0.7fr_0.4fr] gap-2 bg-slate-50 px-3 py-2 text-[9px] font-semibold uppercase tracking-wide text-slate-400 sm:grid-cols-[1.5fr_0.8fr_0.5fr_0.7fr] sm:px-4 sm:text-[10px]">
                    <span>Product</span><span>SKU</span><span>Qty</span><span className="hidden sm:block">Status</span>
                  </div>
                  {sampleProducts.map((product) => (
                    <div key={product.sku} className="grid grid-cols-[1.4fr_0.7fr_0.4fr] items-center gap-2 border-t border-slate-100 px-3 py-3 text-[10px] sm:grid-cols-[1.5fr_0.8fr_0.5fr_0.7fr] sm:px-4 sm:text-xs">
                      <span className="truncate font-medium text-slate-800">{product.name}</span>
                      <span className="truncate text-slate-500">{product.sku}</span>
                      <span className="font-semibold tabular-nums text-slate-700">{product.qty}</span>
                      <span className={`hidden w-fit rounded-full px-2 py-1 text-[10px] font-medium sm:block ${product.tone === "green" ? "bg-emerald-50 text-emerald-700" : product.tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>
                        {product.status}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-teal-50/80 px-3 py-2.5 text-[10px] leading-4 text-teal-900 sm:text-xs">
                  <PackageCheck size={15} className="shrink-0 text-teal-700" aria-hidden="true" />
                  Batch tracking and expiry visibility, built into your workflow.
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-3 hidden items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-lg sm:flex lg:-left-7">
              <span className="flex size-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700"><ShieldCheck size={17} aria-hidden="true" /></span>
              <div><p className="text-xs font-semibold text-slate-900">Every change accounted for</p><p className="mt-0.5 text-[10px] text-slate-500">A clear activity history</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-12 border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold tracking-[0.16em] text-teal-700">THE DETAILS, UNDER CONTROL</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-slate-950 sm:text-4xl">Everything moves together.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Get a connected view of the day-to-day work behind reliable inventory.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg hover:shadow-slate-900/5">
                <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                <h3 className="mt-5 text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-12 bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-teal-700">FROM RECEIVING TO REORDERING</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-slate-950 sm:text-4xl">Less guesswork.<br />Better next steps.</h2>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">See what needs attention, trace stock back to its batch, and keep your team working from the same up-to-date picture.</p>
            <Link href="/signup" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-teal-800 transition hover:text-teal-950">
              Set up your workspace <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { step: "01", title: "Bring your team in", text: "Create a workspace for the people who keep stock moving." },
              { step: "02", title: "Track the details", text: "Organize products, suppliers, batches, and stock activity." },
              { step: "03", title: "Act with confidence", text: "Use clear alerts and history to decide what to do next." },
            ].map((item) => (
              <article key={item.step} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02]">
                <p className="text-xs font-bold tracking-widest text-teal-700">{item.step}</p>
                <h3 className="mt-8 text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="teams" className="scroll-mt-12 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-3xl bg-slate-950 px-6 py-10 text-white sm:px-10 sm:py-12 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-teal-300">A BETTER WAY TO KEEP STOCK IN STEP</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Bring your inventory into focus.</h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">Give your team a shared workspace for products, purchasing, expiry, and the details that matter.</p>
          </div>
          <Link href="/signup" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-400 px-5 text-sm font-semibold text-slate-950 transition hover:bg-teal-300">
            Create a workspace <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link href="/" aria-label="SmartStock home" className="flex items-center gap-2 font-semibold text-slate-800">
            <Boxes size={17} className="text-teal-700" aria-hidden="true" /> SmartStock
          </Link>
          <p className="text-xs text-slate-500">Inventory clarity for teams that keep things moving.</p>
          <div className="flex gap-5 text-xs font-medium text-slate-600">
            <Link href="/signin" className="transition hover:text-slate-950">Sign in</Link>
            <Link href="/signup" className="transition hover:text-slate-950">Create workspace</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
