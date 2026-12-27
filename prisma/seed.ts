import { createHash } from "node:crypto";
import { PrismaClient, Role, TaskPriority, TaskTimeframe, Visibility } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

type SeedStep = { title: string; weight?: number; isCompleted?: boolean };
type SeedProject = {
  title: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  steps: SeedStep[];
};

const starterProjects: SeedProject[] = [
  {
    title: "دامداری داشتی پرتولید",
    description: "ساخت و راه‌اندازی دامداری داشتی پرتولید؛ قدم‌به‌قدم تا بهره‌برداری.",
    icon: "🐄",
    color: "#22c55e",
    category: "کشاورزی و دامداری",
    steps: [
      { title: "تحقیق بازار و برآورد هزینه اولیه", weight: 10 },
      { title: "تعیین زمین و مجوزهای لازم", weight: 15 },
      { title: "طراحی جایگاه و زیرساخت", weight: 15 },
      { title: "خرید دام و تجهیزات اصلی", weight: 25 },
      { title: "راه‌اندازی و شروع تولید", weight: 20 },
      { title: "رسیدن به فروش و درآمد پایدار", weight: 15 },
    ],
  },
  {
    title: "فروشگاه ایوسا",
    description: "رشد فروشگاه ایوسا؛ محصول، فروش و برند.",
    icon: "🛍️",
    color: "#f59e0b",
    category: "کسب‌وکار",
    steps: [
      { title: "مرتب‌سازی کاتالوگ محصولات", weight: 10 },
      { title: "بهینه‌سازی صفحه‌های محصول", weight: 15 },
      { title: "راه‌اندازی کانال فروش و تبلیغ", weight: 20 },
      { title: "اولین کمپین فروش", weight: 20 },
      { title: "سیستم پیگیری مشتری و فروش مجدد", weight: 15 },
      { title: "رسیدن به هدف فروش ماهانه", weight: 20 },
    ],
  },
  {
    title: "کانال‌های اتومات تلگرام",
    description: "اتوماسیون کانال‌های تلگرام با تأیید انسانی قبل از انتشار.",
    icon: "🤖",
    color: "#38bdf8",
    category: "اتوماسیون",
    steps: [
      { title: "راه‌اندازی ربات و کانال مقصد", weight: 15, isCompleted: true },
      { title: "اتصال کانال‌های مبدأ و خواندن پست‌ها", weight: 20, isCompleted: true },
      { title: "صف تأیید و زمان‌بندی انتشار", weight: 20 },
      { title: "تکراری‌زدایی و کیفیت کپشن‌ها", weight: 15 },
      { title: "گزارش‌گیری و بهینه‌سازی ریتم انتشار", weight: 15 },
      { title: "افزودن کانال‌های جدید", weight: 15 },
    ],
  },
];

async function main() {
  const ownerUsername = process.env.SEED_OWNER_USERNAME ?? "navid";
  const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? "change-me-owner";
  const partnerUsername = process.env.SEED_PARTNER_USERNAME ?? "partner";
  const partnerPassword = process.env.SEED_PARTNER_PASSWORD ?? "change-me-partner";
  const agentKey = process.env.SEED_AGENT_KEY ?? "agent_test_change_me_before_production";

  const owner = await prisma.user.upsert({
    where: { username: ownerUsername },
    update: { name: "نوید", role: Role.OWNER },
    create: {
      name: "نوید",
      username: ownerUsername,
      passwordHash: await bcrypt.hash(ownerPassword, 12),
      role: Role.OWNER,
    },
  });

  const partner = await prisma.user.upsert({
    where: { username: partnerUsername },
    update: { role: Role.PARTNER },
    create: {
      name: "همسر نوید",
      username: partnerUsername,
      passwordHash: await bcrypt.hash(partnerPassword, 12),
      role: Role.PARTNER,
    },
  });

  for (const [index, seed] of starterProjects.entries()) {
    const existing = await prisma.project.findFirst({
      where: { userId: owner.id, title: seed.title },
    });
    if (existing) continue;

    await prisma.project.create({
      data: {
        title: seed.title,
        description: seed.description,
        icon: seed.icon,
        color: seed.color,
        category: seed.category,
        visibility: Visibility.SHARED,
        sortOrder: index,
        userId: owner.id,
        steps: {
          create: seed.steps.map((step, stepIndex) => ({
            title: step.title,
            weight: step.weight ?? 10,
            order: stepIndex,
            isCompleted: step.isCompleted ?? false,
            completedAt: step.isCompleted ? new Date() : null,
          })),
        },
      },
    });
  }

  // یک پروژه خصوصی نمونه برای Partner (مطالعه) — در UI فقط خودش می‌بیند.
  const partnerProject = await prisma.project.findFirst({
    where: { userId: partner.id, title: "برنامه مطالعه من" },
  });
  if (!partnerProject) {
    await prisma.project.create({
      data: {
        title: "برنامه مطالعه من",
        description: "پروژه خصوصی مطالعه؛ فقط برای خودم.",
        icon: "📚",
        color: "#a78bfa",
        category: "مطالعه",
        visibility: Visibility.PRIVATE,
        userId: partner.id,
        steps: {
          create: [
            { title: "تعیین منابع و برنامه هفتگی", weight: 20, order: 0 },
            { title: "اتمام فصل اول", weight: 40, order: 1 },
            { title: "مرور و تست‌زنی", weight: 40, order: 2 },
          ],
        },
      },
    });
  }

  const sampleTasks = [
    {
      title: "بررسی قدم بعدی هر سه پروژه و انتخاب اولویت امروز",
      timeframe: TaskTimeframe.DAILY,
      priority: TaskPriority.MUST_DO,
    },
    {
      title: "مرور برنامه این هفته و مشخص‌کردن کارهای منتظر پیگیری",
      timeframe: TaskTimeframe.WEEKLY,
      priority: TaskPriority.HIGH,
    },
    {
      title: "مرور پیشرفت ماه و بودجه پروژه‌ها",
      timeframe: TaskTimeframe.MONTHLY,
      priority: TaskPriority.NORMAL,
    },
  ];

  for (const task of sampleTasks) {
    const exists = await prisma.task.findFirst({
      where: { userId: owner.id, title: task.title },
    });
    if (!exists) {
      await prisma.task.create({
        data: { ...task, visibility: Visibility.SHARED, userId: owner.id },
      });
    }
  }

  await prisma.agentApiKey.upsert({
    where: { keyPrefix: agentKey.slice(0, 16) },
    update: { isActive: true },
    create: {
      name: "Muse-Agent (تست)",
      keyHash: sha256(agentKey),
      keyPrefix: agentKey.slice(0, 16),
      scopes: ["read:all", "projects:write", "tasks:write", "finance:write", "fitness:write"],
      userId: owner.id,
    },
  });

  await prisma.agentActivityLog.create({
    data: {
      agentName: "Seed",
      action: "seed.completed",
      summary: "داده‌های اولیه ساخته شد: ۲ کاربر، پروژه‌های شروع و یک کلید تست ایجنت.",
      userId: owner.id,
    },
  });

  console.log("✅ Seed completed");
  console.log(`   Owner:   ${ownerUsername} / (رمز SEED_OWNER_PASSWORD)`);
  console.log(`   Partner: ${partnerUsername} / (رمز SEED_PARTNER_PASSWORD)`);
  console.log("   ⚠️  رمزها و کلید تست ایجنت را قبل از پروداکشن عوض/حذف کن.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
