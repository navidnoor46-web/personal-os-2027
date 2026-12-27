import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  CreditCard,
  Download,
  Gem,
  Landmark,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { visibleProjectsWhere } from "@/lib/projects";
import { ASSET_LABEL, ASSET_UNIT, financeSummary } from "@/lib/finance";
import { formatNumber, formatToman } from "@/lib/format";
import { ProgressBar, Shell, inputClass, labelClass } from "@/components/ui";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import {
  approveSmsAction,
  createAccountAction,
  createAssetAction,
  createInstallmentAction,
  createTransactionAction,
  deleteAccountAction,
  deleteAssetAction,
  deleteInstallmentAction,
  deleteTransactionAction,
  ignoreSmsAction,
  payInstallmentAction,
  transferAction,
  updateAccountAction,
  updateAssetPriceAction,
} from "@/app/actions";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "accounts", label: "حساب‌ها و کارت‌ها", icon: Landmark },
  { key: "transactions", label: "تراکنش‌ها و پیامک", icon: Receipt },
  { key: "installments", label: "وام‌ها و اقساط", icon: CreditCard },
  { key: "assets", label: "ذخیره و دارایی ضدتورم", icon: Gem },
] as const;

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; type?: string; category?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const tab = TABS.some((t) => t.key === params.tab) ? params.tab! : "accounts";

  const [summary, accounts, projects] = await Promise.all([
    financeSummary(user.id),
    prisma.bankAccount.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    prisma.project.findMany({
      where: { ...visibleProjectsWhere(user), status: "ACTIVE" },
      select: { id: true, title: true, icon: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  return (
    <Shell user={user} active="accounting">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">حسابداری 💰</h1>
          <p className="mt-1 text-sm text-zinc-400">سبک و یکپارچه؛ همه مبالغ تومان و با جداکننده هزارگان.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5">
            نقدینگی حساب‌ها: <b className="text-emerald-300">{formatToman(summary.bankTotal)}</b>
          </span>
          <span className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5">
            دارایی ضدتورم: <b className="text-amber-300">{formatToman(summary.assetsTotal)}</b>
          </span>
          <span className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5">
            ارزش خالص کل: <b className="text-emerald-200">{formatToman(summary.netWorth)}</b>
          </span>
          {summary.smsNeedsReview > 0 ? (
            <Link
              href="/finance?tab=transactions"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-2.5 font-bold text-red-300"
            >
              <AlertTriangle className="h-4 w-4" />
              {formatNumber(summary.smsNeedsReview)} پیامک نیازمند بررسی
            </Link>
          ) : null}
        </div>
      </header>

      <nav className="mt-6 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Link
            key={item.key}
            href={`/finance?tab=${item.key}`}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-extrabold transition ${
              tab === item.key
                ? "bg-emerald-500 text-emerald-950 shadow-[0_0_20px_rgba(34,197,94,.4)]"
                : "bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            <item.icon className="h-4 w-4" /> {item.label}
          </Link>
        ))}
      </nav>

      {tab === "accounts" ? (
        <AccountsTab accounts={accounts} />
      ) : tab === "transactions" ? (
        <TransactionsTab userId={user.id} accounts={accounts} projects={projects} type={params.type} category={params.category} />
      ) : tab === "installments" ? (
        <InstallmentsTab userId={user.id} accounts={accounts} projects={projects} />
      ) : (
        <AssetsTab userId={user.id} projects={projects} summary={summary} />
      )}
    </Shell>
  );
}

type Account = Awaited<ReturnType<typeof prisma.bankAccount.findMany>>[number];
type ProjectOption = { id: string; title: string; icon: string };

function AccountFields({ account }: { account?: Account }) {
  return (
    <>
      <div>
        <label className={labelClass}>نام حساب *</label>
        <input name="name" required defaultValue={account?.name ?? ""} className={inputClass} placeholder="مثلاً کارت ملت من" />
      </div>
      <div>
        <label className={labelClass}>نام بانک</label>
        <input name="bankName" defaultValue={account?.bankName ?? ""} className={inputClass} placeholder="ملت، سامان، ملی…" />
      </div>
      <div>
        <label className={labelClass}>۴ رقم آخر کارت</label>
        <input name="cardLast4" inputMode="numeric" maxLength={4} dir="ltr" defaultValue={account?.cardLast4 ?? ""} className={`${inputClass} text-left`} placeholder="1234" />
      </div>
      <div>
        <label className={labelClass}>سرشماره پیامک بانک</label>
        <input name="smsSender" dir="ltr" defaultValue={account?.accountNumber ?? ""} className={`${inputClass} text-left`} placeholder="BankMellat" />
      </div>
      <div>
        <label className={labelClass}>موجودی (تومان)</label>
        <input name="balance" inputMode="numeric" defaultValue={account?.balance.toString() ?? "0"} className={inputClass} />
      </div>
    </>
  );
}

function AccountsTab({ accounts }: { accounts: Account[] }) {
  const total = accounts.reduce((sum, a) => sum + Number(a.balance), 0);
  return (
    <section className="mt-5 space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {accounts.map((account) => (
          <article key={account.id} className="rounded-3xl border border-white/10 bg-gradient-to-bl from-white/[0.07] to-white/[0.02] p-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-extrabold">{account.name}</h3>
                <p className="text-xs text-zinc-500">
                  {account.bankName ?? "بانک نامشخص"}
                  {account.cardLast4 ? <span dir="ltr"> · ****{account.cardLast4}</span> : null}
                </p>
              </div>
              <Landmark className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="mt-4 text-2xl font-black text-emerald-300">{formatToman(account.balance.toString())}</p>
            {account.accountNumber ? (
              <p className="mt-1 text-xs text-zinc-500">
                سرشماره پیامک: <span dir="ltr" className="font-mono">{account.accountNumber}</span>
              </p>
            ) : null}
            <details className="mt-3">
              <summary className="cursor-pointer text-xs font-bold text-zinc-500 hover:text-emerald-300">ویرایش حساب</summary>
              <form action={updateAccountAction.bind(null, account.id)} className="mt-3 grid gap-3">
                <AccountFields account={account} />
                <button className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
                  ذخیره
                </button>
              </form>
              <form action={deleteAccountAction.bind(null, account.id)} className="mt-2">
                <button className="inline-flex items-center gap-1 rounded-xl border border-red-400/30 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/10">
                  <Trash2 className="h-3.5 w-3.5" /> حذف حساب
                </button>
              </form>
            </details>
          </article>
        ))}
        {accounts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-zinc-500 md:col-span-2 xl:col-span-3">
            هنوز حسابی نداری؛ اولین حسابت رو پایین اضافه کن تا پیامک‌هاش خودکار وصل بشن 🏦
          </div>
        ) : null}
      </div>

      <p className="text-sm text-zinc-400">
        جمع کل نقدینگی: <b className="text-emerald-300">{formatToman(total)}</b>
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <form action={createAccountAction} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="font-black">حساب جدید</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <AccountFields />
          </div>
          <button className="mt-4 inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
            <Plus className="h-4 w-4" /> افزودن حساب
          </button>
        </form>

        <form action={transferAction} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <h2 className="flex items-center gap-2 font-black">
            <ArrowLeftRight className="h-5 w-5 text-sky-400" /> انتقال بین حساب‌ها
          </h2>
          <div className="mt-3 grid gap-3">
            <div>
              <label className={labelClass}>از حساب</label>
              <select name="fromId" className={inputClass}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} — {formatToman(a.balance.toString())}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>به حساب</label>
              <select name="toId" className={inputClass}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>مبلغ (تومان)</label>
              <input name="amount" inputMode="numeric" required className={inputClass} />
            </div>
            <button className="rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-extrabold text-sky-950 hover:bg-sky-400">
              انتقال بده
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

async function TransactionsTab({
  userId,
  accounts,
  projects,
  type,
  category,
}: {
  userId: string;
  accounts: Account[];
  projects: ProjectOption[];
  type?: string;
  category?: string;
}) {
  const [transactions, needsReview, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        ...(type === "INCOME" || type === "EXPENSE" ? { type } : {}),
        ...(category ? { category } : {}),
      },
      include: { bankAccount: { select: { name: true } }, project: { select: { title: true, icon: true } } },
      orderBy: { date: "desc" },
      take: 100,
    }),
    prisma.rawSmsLog.findMany({
      where: { userId, status: "NEEDS_REVIEW" },
      orderBy: { receivedAt: "desc" },
      take: 20,
    }),
    prisma.transaction.findMany({
      where: { userId, category: { not: null } },
      select: { category: true },
      distinct: ["category"],
    }),
  ]);

  return (
    <section className="mt-5 space-y-5">
      {needsReview.length > 0 ? (
        <div className="rounded-3xl border border-red-400/40 bg-red-500/10 p-5">
          <h2 className="flex items-center gap-2 font-black text-red-300">
            <AlertTriangle className="h-5 w-5" /> پیامک‌های نیازمند بررسی ({formatNumber(needsReview.length)})
          </h2>
          <ul className="mt-3 space-y-3">
            {needsReview.map((sms) => (
              <li key={sms.id} className="rounded-2xl bg-black/25 p-4">
                <p className="whitespace-pre-wrap text-sm leading-7">{sms.rawText}</p>
                <p className="mt-1 text-xs text-zinc-400">
                  {sms.sender ? <>فرستنده: <span dir="ltr">{sms.sender}</span> · </> : null}
                  {sms.parseNote}
                  {sms.parsedAmount ? ` · مبلغ تشخیصی: ${formatToman(sms.parsedAmount.toString())}` : ""}
                  {sms.parsedBalance ? ` · مانده: ${formatToman(sms.parsedBalance.toString())}` : ""}
                </p>
                <form action={approveSmsAction.bind(null, sms.id)} className="mt-3 flex flex-wrap items-end gap-2">
                  <div>
                    <label className={labelClass}>حساب</label>
                    <select name="bankAccountId" className={inputClass}>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>نوع</label>
                    <select name="type" defaultValue={sms.parsedType ?? "EXPENSE"} className={inputClass}>
                      <option value="EXPENSE">هزینه/برداشت</option>
                      <option value="INCOME">درآمد/واریز</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>مبلغ (تومان)</label>
                    <input name="amount" inputMode="numeric" defaultValue={sms.parsedAmount?.toString() ?? ""} className={inputClass} />
                  </div>
                  <button className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
                    تأیید و ثبت
                  </button>
                </form>
                <form action={ignoreSmsAction.bind(null, sms.id)} className="mt-2">
                  <button className="text-xs font-bold text-zinc-500 hover:text-red-300">نادیده بگیر</button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form action={createTransactionAction} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
        <h2 className="font-black">ثبت دستی درآمد/هزینه</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelClass}>نوع</label>
            <select name="type" className={inputClass}>
              <option value="EXPENSE">هزینه</option>
              <option value="INCOME">درآمد</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>مبلغ (تومان) *</label>
            <input name="amount" inputMode="numeric" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>دسته‌بندی</label>
            <input name="category" className={inputClass} placeholder="خوراک، حمل‌ونقل، حقوق…" list="tx-categories" />
            <datalist id="tx-categories">
              {categories.map((c) => (
                <option key={c.category} value={c.category ?? ""} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={labelClass}>حساب</label>
            <select name="bankAccountId" className={inputClass} defaultValue="">
              <option value="">بدون حساب (فقط ثبت)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>پروژه (تگ)</label>
            <select name="projectId" className={inputClass} defaultValue="">
              <option value="">بدون پروژه</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>تاریخ</label>
            <JalaliDatePicker name="date" />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>توضیح</label>
            <input name="description" className={inputClass} />
          </div>
          <div className="flex items-end">
            <button className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-emerald-950 hover:bg-emerald-400">
              ثبت تراکنش
            </button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-zinc-400">فیلتر:</span>
        {[
          { label: "همه", href: "/finance?tab=transactions" },
          { label: "درآمد", href: "/finance?tab=transactions&type=INCOME" },
          { label: "هزینه", href: "/finance?tab=transactions&type=EXPENSE" },
        ].map((f) => (
          <Link key={f.label} href={f.href} className="rounded-full bg-white/5 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:bg-white/10">
            {f.label}
          </Link>
        ))}
        {categories.map((c) => (
          <Link
            key={c.category}
            href={`/finance?tab=transactions&category=${encodeURIComponent(c.category ?? "")}`}
            className="rounded-full bg-white/5 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:bg-white/10"
          >
            {c.category}
          </Link>
        ))}
        <a
          href={`/finance/export${type || category ? `?${new URLSearchParams({ ...(type ? { type } : {}), ...(category ? { category } : {}) })}` : ""}`}
          className="ms-auto inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-extrabold text-sky-950 hover:bg-sky-400"
        >
          <Download className="h-4 w-4" /> خروجی CSV اکسل
        </a>
      </div>

      <ul className="space-y-2">
        {transactions.map((t) => (
          <li key={t.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
            <span className={`text-lg ${t.type === "INCOME" ? "text-emerald-400" : "text-red-400"}`}>
              {t.type === "INCOME" ? "⬇️" : "⬆️"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{t.description || t.category || "تراکنش"}</p>
              <p className="text-xs text-zinc-500">
                {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(t.date)}
                {t.category ? ` · ${t.category}` : ""}
                {t.bankAccount ? ` · ${t.bankAccount.name}` : ""}
                {t.project ? ` · ${t.project.icon} ${t.project.title}` : ""}
              </p>
            </div>
            <span className={`font-black ${t.type === "INCOME" ? "text-emerald-300" : "text-red-300"}`}>
              {t.type === "INCOME" ? "+" : "−"}{formatToman(t.amount.toString())}
            </span>
            <form action={deleteTransactionAction.bind(null, t.id)}>
              <button aria-label="حذف تراکنش" className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
                <Trash2 className="h-4 w-4" />
              </button>
            </form>
          </li>
        ))}
        {transactions.length === 0 ? (
          <li className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-zinc-500">تراکنشی نیست.</li>
        ) : null}
      </ul>
    </section>
  );
}

async function InstallmentsTab({
  userId,
  accounts,
  projects,
}: {
  userId: string;
  accounts: Account[];
  projects: ProjectOption[];
}) {
  const installments = await prisma.installment.findMany({
    where: { userId },
    include: { project: { select: { title: true, icon: true } } },
    orderBy: [{ status: "asc" }, { nextDueDate: "asc" }],
  });

  return (
    <section className="mt-5 space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {installments.map((item) => {
          const percent = item.totalMonths ? Math.round((item.paidMonths / item.totalMonths) * 100) : 0;
          const remaining = Number(item.monthlyAmount) * Math.max(0, item.totalMonths - item.paidMonths);
          return (
            <article key={item.id} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold">{item.title}</h3>
                  <p className="text-xs text-zinc-500">
                    {item.provider ?? "بدون ارائه‌دهنده"}
                    {item.project ? ` · ${item.project.icon} ${item.project.title}` : ""}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.status === "PAID" ? "bg-emerald-400/15 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}>
                  {item.status === "PAID" ? "تسویه شد 🎉" : "فعال"}
                </span>
              </div>
              <p className="mt-3 text-sm text-zinc-300">
                قسط ماهانه: <b>{formatToman(item.monthlyAmount.toString())}</b> · مانده: <b>{formatToman(remaining)}</b>
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {formatNumber(item.paidMonths)} از {formatNumber(item.totalMonths)} قسط پرداخت شده
                {item.nextDueDate
                  ? ` · سررسید بعدی: ${new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(item.nextDueDate)}`
                  : ""}
              </p>
              <div className="mt-3">
                <ProgressBar percent={percent} color="#f59e0b" />
              </div>
              {item.status === "ACTIVE" ? (
                <form action={payInstallmentAction.bind(null, item.id)} className="mt-4 flex flex-wrap items-end gap-2">
                  <div className="min-w-44 flex-1">
                    <label className={labelClass}>از حساب</label>
                    <select name="bankAccountId" className={inputClass} defaultValue="">
                      <option value="">بدون کسر از حساب</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>{a.name} — {formatToman(a.balance.toString())}</option>
                      ))}
                    </select>
                  </div>
                  <button className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-amber-950 hover:bg-amber-300">
                    پرداخت قسط این ماه ✅
                  </button>
                </form>
              ) : null}
              <form action={deleteInstallmentAction.bind(null, item.id)} className="mt-3">
                <button className="inline-flex items-center gap-1 text-xs font-bold text-zinc-600 hover:text-red-400">
                  <Trash2 className="h-3.5 w-3.5" /> حذف
                </button>
              </form>
            </article>
          );
        })}
        {installments.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-zinc-500 md:col-span-2">
            قسطی ثبت نشده.
          </div>
        ) : null}
      </div>

      <form action={createInstallmentAction} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
        <h2 className="font-black">قسط / وام جدید</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelClass}>عنوان *</label>
            <input name="title" required className={inputClass} placeholder="مثلاً خرید گوشی" />
          </div>
          <div>
            <label className={labelClass}>ارائه‌دهنده</label>
            <input name="provider" className={inputClass} placeholder="اسنپ‌پی، دیجی‌پی، ترب‌پی، بانک…" list="providers" />
            <datalist id="providers">
              <option value="اسنپ‌پی" />
              <option value="دیجی‌پی" />
              <option value="ترب‌پی" />
              <option value="وام بانکی" />
            </datalist>
          </div>
          <div>
            <label className={labelClass}>مبلغ کل (تومان)</label>
            <input name="totalAmount" inputMode="numeric" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>قسط ماهانه (تومان) *</label>
            <input name="monthlyAmount" inputMode="numeric" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>تعداد اقساط *</label>
            <input name="totalMonths" type="number" min={1} required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>پرداخت‌شده تا حالا</label>
            <input name="paidMonths" type="number" min={0} defaultValue={0} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>سررسید قسط بعدی</label>
            <JalaliDatePicker name="nextDueDate" />
          </div>
          <div>
            <label className={labelClass}>پروژه (تگ)</label>
            <select name="projectId" className={inputClass} defaultValue="">
              <option value="">بدون پروژه</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.title}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-amber-950 hover:bg-amber-300">
              افزودن قسط
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

async function AssetsTab({
  userId,
  projects,
  summary,
}: {
  userId: string;
  projects: ProjectOption[];
  summary: Awaited<ReturnType<typeof financeSummary>>;
}) {
  const [assets, prices] = await Promise.all([
    prisma.savingsAsset.findMany({
      where: { userId },
      include: { project: { select: { title: true, icon: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.assetPrice.findMany(),
  ]);
  const priceMap = new Map(prices.map((p) => [p.type, p.priceToman.toString()]));

  return (
    <section className="mt-5 space-y-5">
      <div className="rounded-3xl border border-amber-400/25 bg-amber-400/5 p-5">
        <h2 className="font-black text-amber-200">قیمت روز دارایی‌ها (تومان)</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(["GOLD", "SILVER", "COPPER", "CRYPTO"] as const).map((type) => (
            <form key={type} action={updateAssetPriceAction} className="rounded-2xl bg-black/20 p-3">
              <input type="hidden" name="type" value={type} />
              <label className={labelClass}>
                {ASSET_LABEL[type]} — هر {ASSET_UNIT[type]}
              </label>
              <div className="flex gap-2">
                <input name="priceToman" inputMode="decimal" defaultValue={priceMap.get(type) ?? ""} className={inputClass} placeholder="0" />
                <button className="shrink-0 rounded-xl bg-amber-400 px-3 text-sm font-extrabold text-amber-950 hover:bg-amber-300">
                  ثبت
                </button>
              </div>
            </form>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {assets.map((asset) => {
          const value = summary.assetValue(asset);
          const cost = asset.purchasePrice ? Number(asset.purchasePrice) * Number(asset.quantity) : null;
          const profitPercent = cost && cost > 0 ? ((value - cost) / cost) * 100 : null;
          return (
            <article key={asset.id} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-extrabold">{asset.name}</h3>
                  <p className="text-xs text-zinc-500">
                    {ASSET_LABEL[asset.type]} · {formatNumber(asset.quantity.toString())} {ASSET_UNIT[asset.type]}
                    {asset.project ? ` · ${asset.project.icon} ${asset.project.title}` : ""}
                  </p>
                </div>
                <form action={deleteAssetAction.bind(null, asset.id)}>
                  <button aria-label="حذف دارایی" className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </form>
              </div>
              <p className="mt-3 text-2xl font-black text-amber-300">{formatToman(Math.round(value))}</p>
              {profitPercent !== null ? (
                <p className={`mt-1 text-sm font-bold ${profitPercent >= 0 ? "text-emerald-300" : "text-red-300"}`}>
                  {profitPercent >= 0 ? "📈 سود" : "📉 زیان"} {formatNumber(Math.abs(profitPercent).toFixed(1))}٪
                  <span className="text-xs font-normal text-zinc-500"> (خرید: {formatToman(Math.round(cost ?? 0))})</span>
                </p>
              ) : null}
            </article>
          );
        })}
        {assets.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-zinc-500 md:col-span-2 xl:col-span-3">
            دارایی ضدتورمی ثبت نشده؛ طلا، نقره، مس، کریپتو یا نقد اضافه کن 🛡️
          </div>
        ) : null}
      </div>

      <form action={createAssetAction} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
        <h2 className="font-black">دارایی جدید</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelClass}>نوع</label>
            <select name="type" className={inputClass}>
              {Object.entries(ASSET_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>نام *</label>
            <input name="name" required className={inputClass} placeholder="مثلاً طلای ۱۸ عیار، بیت‌کوین…" />
          </div>
          <div>
            <label className={labelClass}>مقدار (با اعشار دقیق) *</label>
            <input name="quantity" inputMode="decimal" required dir="ltr" className={`${inputClass} text-left`} placeholder="2.5" />
          </div>
          <div>
            <label className={labelClass}>قیمت خرید هر واحد (تومان)</label>
            <input name="purchasePrice" inputMode="numeric" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>ذخیره برای پروژه</label>
            <select name="projectId" className={inputClass} defaultValue="">
              <option value="">بدون پروژه</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.title}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-amber-950 hover:bg-amber-300">
              افزودن دارایی
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
