import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const errorResponse = {
  description: "خطا",
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string" },
              message: { type: "string" },
            },
          },
        },
      },
    },
  },
};

const jsonBody = (properties: Record<string, unknown>, required: string[] = []) => ({
  required: true,
  content: {
    "application/json": {
      schema: { type: "object", properties, required },
    },
  },
});

/** GET /api/v1/agent/openapi.json — سند OpenAPI برای شناخت خودکار توسط ایجنت‌ها (بدون نیاز به کلید) */
export async function GET() {
  return NextResponse.json({
    openapi: "3.1.0",
    info: {
      title: "Personal OS 2027 — Agent API",
      version: "1.0.0",
      description:
        "API ایجنت‌های سیستم عامل شخصی ۲۰۲۷. احراز هویت با هدر Authorization: Bearer <agent_key> یا x-api-key. Scopeها: read:all, projects:write, tasks:write, finance:write, fitness:write.",
    },
    servers: [{ url: "/api/v1/agent" }],
    security: [{ bearerAuth: [] }, { apiKeyAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", description: "کلید ایجنت" },
        apiKeyAuth: { type: "apiKey", in: "header", name: "x-api-key" },
      },
    },
    paths: {
      "/summary": {
        get: {
          operationId: "getSummary",
          summary: "خلاصه کامل پروژه‌ها، پیشرفت، کارهای MUST_DO و وضعیت امروز (Scope: read:all)",
          responses: { "200": { description: "خلاصه وضعیت" }, "401": errorResponse, "403": errorResponse },
        },
      },
      "/projects": {
        post: {
          operationId: "createProject",
          summary: "ساخت پروژه جدید (Scope: projects:write)",
          requestBody: jsonBody(
            {
              title: { type: "string" },
              description: { type: "string" },
              icon: { type: "string", example: "🚀" },
              color: { type: "string", example: "#22c55e" },
              category: { type: "string" },
              visibility: { type: "string", enum: ["SHARED", "PRIVATE"] },
              targetDate: { type: "string", format: "date-time" },
              budgetGoal: { type: "number", description: "تومان" },
              steps: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    weight: { type: "integer", minimum: 1, maximum: 100, default: 10 },
                  },
                  required: ["title"],
                },
              },
            },
            ["title"],
          ),
          responses: { "201": { description: "پروژه ساخته شد" }, "400": errorResponse, "401": errorResponse, "403": errorResponse },
        },
      },
      "/projects/{id}/steps": {
        post: {
          operationId: "addStep",
          summary: "افزودن قدم به پروژه (Scope: projects:write)",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: jsonBody(
            {
              title: { type: "string" },
              description: { type: "string" },
              weight: { type: "integer", minimum: 1, maximum: 100, default: 10 },
            },
            ["title"],
          ),
          responses: { "201": { description: "قدم اضافه شد" }, "404": errorResponse },
        },
      },
      "/steps/{id}": {
        patch: {
          operationId: "completeStep",
          summary: "تیک زدن قدم + یادداشت نتیجه (Scope: projects:write)",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: jsonBody({
            isCompleted: { type: "boolean", default: true },
            note: { type: "string" },
          }),
          responses: { "200": { description: "قدم به‌روز شد و درصد پیشرفت جدید برگشت" }, "404": errorResponse },
        },
      },
      "/sms/ingest": {
        post: {
          operationId: "ingestSms",
          summary: "دریافت و پردازش پیامک بانکی؛ مانده موجودی را همگام می‌کند (Scope: finance:write)",
          requestBody: jsonBody(
            {
              text: { type: "string", description: "متن خام پیامک بانک" },
              sender: { type: "string", description: "سرشماره ارسال‌کننده" },
              receivedAt: { type: "string", format: "date-time" },
            },
            ["text"],
          ),
          responses: {
            "201": { description: "پیامک پردازش و روی حساب اعمال شد" },
            "202": { description: "پیامک ذخیره شد ولی نیازمند بررسی دستی است" },
            "401": errorResponse,
            "403": errorResponse,
          },
        },
      },
      "/fitness/log": {
        post: {
          operationId: "logFitness",
          summary: "ثبت وزن یا عادت روزانه (Scope: fitness:write)",
          requestBody: jsonBody({
            weightKg: { type: "number" },
            date: { type: "string", format: "date-time" },
            workoutDone: { type: "boolean" },
            dietStatus: { type: "string", enum: ["GREEN", "YELLOW", "RED"] },
            waterCups: { type: "integer", minimum: 0 },
            notes: { type: "string" },
          }),
          responses: { "201": { description: "ثبت شد" }, "400": errorResponse, "401": errorResponse, "403": errorResponse },
        },
      },
      "/tasks": {
        post: {
          operationId: "createTask",
          summary: "ساخت کار روزانه/هفتگی/ماهانه (Scope: tasks:write)",
          requestBody: jsonBody(
            {
              title: { type: "string" },
              notes: { type: "string" },
              timeframe: { type: "string", enum: ["DAILY", "WEEKLY", "MONTHLY"] },
              priority: { type: "string", enum: ["LOW", "NORMAL", "HIGH", "MUST_DO"] },
              visibility: { type: "string", enum: ["SHARED", "PRIVATE"] },
              dueDate: { type: "string", format: "date-time" },
              waitingFor: { type: "string" },
              projectId: { type: "string" },
            },
            ["title"],
          ),
          responses: { "201": { description: "کار ساخته شد" }, "400": errorResponse, "404": errorResponse },
        },
      },
      "/tasks/{id}": {
        patch: {
          operationId: "updateTask",
          summary: "ویرایش یا تیک زدن کار (Scope: tasks:write)",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: jsonBody({
            title: { type: "string" },
            isCompleted: { type: "boolean" },
            priority: { type: "string", enum: ["LOW", "NORMAL", "HIGH", "MUST_DO"] },
            timeframe: { type: "string", enum: ["DAILY", "WEEKLY", "MONTHLY"] },
            waitingFor: { type: ["string", "null"] },
            followUpNow: { type: "boolean", description: "ثبت پیگیری همین الان" },
          }),
          responses: { "200": { description: "کار به‌روز شد" }, "404": errorResponse },
        },
      },
    },
  });
}
