import { prisma } from "@/lib/prisma";

export const ASSET_LABEL: Record<string, string> = {
  GOLD: "طلا 🥇",
  SILVER: "نقره 🥈",
  COPPER: "مس 🟠",
  CRYPTO: "کریپتو ₿",
  CASH: "نقد 💵",
};

export const ASSET_UNIT: Record<string, string> = {
  GOLD: "گرم",
  SILVER: "گرم",
  COPPER: "کیلوگرم",
  CRYPTO: "عدد",
  CASH: "تومان",
};

/** خلاصه مالی کاربر: نقدینگی حساب‌ها + ارزش روز دارایی‌ها + ارزش خالص */
export async function financeSummary(userId: string) {
  const [accounts, assets, prices, smsNeedsReview] = await Promise.all([
    prisma.bankAccount.findMany({ where: { userId, isActive: true }, select: { balance: true } }),
    prisma.savingsAsset.findMany({ where: { userId }, select: { type: true, quantity: true, projectId: true } }),
    prisma.assetPrice.findMany({ select: { type: true, priceToman: true } }),
    prisma.rawSmsLog.count({ where: { userId, status: "NEEDS_REVIEW" } }),
  ]);
  const priceByType = new Map(prices.map((p) => [p.type, Number(p.priceToman)]));
  const bankTotal = accounts.reduce((sum, a) => sum + Number(a.balance), 0);
  const assetValue = (asset: (typeof assets)[number]) =>
    asset.type === "CASH"
      ? Number(asset.quantity)
      : Number(asset.quantity) * (priceByType.get(asset.type) ?? 0);
  const assetsTotal = assets.reduce((sum, a) => sum + assetValue(a), 0);
  const byProject = new Map<string, number>();
  for (const asset of assets) {
    if (asset.projectId) {
      byProject.set(asset.projectId, (byProject.get(asset.projectId) ?? 0) + assetValue(asset));
    }
  }
  return {
    bankTotal,
    assetsTotal,
    netWorth: bankTotal + assetsTotal,
    smsNeedsReview,
    priceByType,
    assetValue,
    fundedByProject: byProject,
  };
}

/** تاریخ امروز به‌صورت روز نرمال‌شده (UTC ظهر) برای عادت روزانه */
export function habitDate(date = new Date()): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12));
}
