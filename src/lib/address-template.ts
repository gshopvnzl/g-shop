// Plantilla de dirección del almacén. Módulo puro (se prueba con Vitest).

export type TemplateVars = {
  code: string;
  name: string;
  phone: string;
  city?: string;
  state?: string;
  address?: string;
  date?: string;
};

export const TEMPLATE_VARIABLES = ["{code}", "{name}", "{phone}", "{city}", "{state}", "{address}", "{date}"] as const;

/** Sustituye las variables conocidas; las desconocidas se dejan tal cual para que el administrador las vea. */
export function resolveTemplate(template: string, v: TemplateVars) {
  const map: Record<string, string> = {
    code: v.code,
    name: v.name,
    phone: v.phone,
    city: v.city ?? "",
    state: v.state ?? "",
    address: v.address ?? "",
    date: v.date ?? "",
  };
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in map ? map[k] : m));
}
