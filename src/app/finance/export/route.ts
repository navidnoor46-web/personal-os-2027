import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const esc = (value: string) => `"${value.replace(/"/g, '""')}"`;

/** خروجی CSV تراکنش‌ها با UTF-8 BOM برای اکسل فارسی */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const category = url.searchParams.get("category");

  const transactions = await prisma.transaction.findMany({
    where: {
      userId: user.id,
      ...(type === "INCOME" || type === "EXPENSE" ? { type } : {}),
      ...(category ? { category } : {}),
    },
    include: {
      bankAccount: { select: { name: true } },
      project: { select: { title: true } },
    },
    orderBy: { date: "desc" },
  });

  const header = ["تاریخ میلادی", "تاریخ شمسی", "نوع", "مبلغ (تومان)", "دسته‌بندی", "توضیح", "حساب", "پروژه"];
  const rows = transactions.map((t) => [
    t.date.toISOString().slice(0, 10),
    new Intl.DateTimeFormat("fa-IR", { dateStyle: "short" }).format(t.date),
    t.type === "INCOME" ? "درآمد" : t.type === "EXPENSE" ? "هزینه" : "انتقال",
    t.amount.toString(),
    t.category ?? "",
    t.description ?? "",
    t.bankAccount?.name ?? "",
    t.project?.title ?? "",
  ]);

  const csv = "\uFEFF" + [header, ...rows].map((row) => row.map(esc).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="transactions.csv"`,
    },
  });
}
