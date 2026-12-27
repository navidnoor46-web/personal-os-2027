export const AGENT_SCOPES = [
  "read:all",
  "projects:write",
  "tasks:write",
  "finance:write",
  "fitness:write",
] as const;

export const WEBHOOK_EVENTS = [
  "step.completed",
  "project.completed",
  "task.must_do_due",
  "sms.parsed",
] as const;
