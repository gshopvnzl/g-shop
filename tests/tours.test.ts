import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { TOURS, getTours, tourForPath } from "@/lib/tours";
import { ADMIN_FAQ, CLIENT_FAQ } from "@/lib/help-content";

const SRC = path.join(process.cwd(), "src");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk(SRC).filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith(path.join("lib", "tours.ts")));
const source = files.map((f) => readFileSync(f, "utf8")).join("\n");

describe("tutoriales guiados: integridad de los datos", () => {
  it("ids únicos y pasos completos", () => {
    const ids = TOURS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TOURS) {
      expect(t.steps.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.minutes, t.id).toBeGreaterThan(0);
      for (const s of t.steps) {
        expect(s.title.trim().length, `${t.id}: título`).toBeGreaterThan(2);
        expect(s.body.trim().length, `${t.id}: texto`).toBeGreaterThan(10);
      }
    }
  });

  it("los tutoriales con startPath empiezan navegando a esa página; los demás tienen pathMatch y pista", () => {
    for (const t of TOURS) {
      if (t.startPath) expect(t.steps[0].path, t.id).toBe(t.startPath);
      else {
        expect(t.pathMatch, `${t.id}: pathMatch`).toBeTruthy();
        expect(t.hint, `${t.id}: hint`).toBeTruthy();
      }
    }
  });

  it("cada ruta de un paso existe como página de la app", () => {
    for (const t of TOURS) {
      for (const s of t.steps) {
        if (!s.path) continue;
        expect(existsSync(path.join(SRC, "app", s.path, "page.tsx")), `${t.id}: ${s.path}`).toBe(true);
      }
    }
  });

  it("cada data-tour de un paso está realmente marcado en el código", () => {
    for (const t of TOURS) {
      for (const s of t.steps) {
        const m = s.target?.match(/^\[data-tour="([\w-]+)"\]$/);
        if (!m) continue;
        expect(source.includes(`"${m[1]}"`), `${t.id}: falta data-tour "${m[1]}"`).toBe(true);
      }
    }
  });

  it("los selectores personalizados son válidos", () => {
    for (const t of TOURS) for (const s of t.steps) if (s.target) expect(s.target.length, `${t.id}`).toBeGreaterThan(3);
  });

  it("los tutoriales de bienvenida de cada zona existen", () => {
    expect(getTours("client").some((t) => t.id === "client-start")).toBe(true);
    expect(getTours("admin").some((t) => t.id === "admin-start")).toBe(true);
    expect(getTours("warehouse").some((t) => t.id === "wh-search")).toBe(true);
  });
});

describe("tutorial «de esta pantalla»", () => {
  const all = TOURS;
  it("detecta la pantalla correcta", () => {
    expect(tourForPath(all, "/portal")?.id).toBe("client-start");
    expect(tourForPath(all, "/portal/cotizar")?.id).toBe("client-quote");
    expect(tourForPath(all, "/admin")?.id).toBe("admin-start");
    expect(tourForPath(all, "/admin/orders")?.id).toBe("admin-orders");
    expect(tourForPath(all, "/admin/orders/new")?.id).toBe("admin-order-new");
    expect(tourForPath(all, "/admin/orders/clx123abc")?.id).toBe("admin-order-detail");
    expect(tourForPath(all, "/bodega")?.id).toBe("wh-search");
    expect(tourForPath(all, "/bodega/clientes/abc")?.id).toBe("wh-register");
    expect(tourForPath(all, "/bodega/paquetes")?.id).toBe("wh-packages");
  });
  it("no confunde rutas sin tutorial", () => {
    expect(tourForPath(all, "/admin/ayuda")).toBeUndefined();
    expect(tourForPath(all, "/admin/clients")).toBeUndefined();
  });
});

describe("textos de ayuda", () => {
  it("tienen pregunta y respuesta", () => {
    for (const f of [...CLIENT_FAQ, ...ADMIN_FAQ]) {
      expect(f.q.length).toBeGreaterThan(8);
      expect(f.a.length).toBeGreaterThan(30);
    }
  });
});
