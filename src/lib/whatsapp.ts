import { onlyDigits } from "@/lib/utils";

export const renderTemplate = (body: string, vars: Record<string, string>) =>
  body.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);

export const buildWaLink = (phone: string, text: string) =>
  `https://wa.me/${onlyDigits(phone)}?text=${encodeURIComponent(text)}`;
