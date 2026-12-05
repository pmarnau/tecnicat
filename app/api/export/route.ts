import { allRows } from "@/lib/paginate";
import { requireUser, failure } from "@/lib/server";
import { balance, safeCell } from "@/lib/export-helpers";
import ExcelJS from "exceljs";
import { euro } from "@/lib/money";
import { jsPDF } from "jspdf";
export async function GET(req: Request) {
  try {
    const { db } = await requireUser(true),
      u = new URL(req.url),
      event = u.searchParams.get("event");
    const [r, p, e, closures] = await Promise.all([
      allRows((a, b) =>
        db
          .from("registrations")
          .select("*")
          .eq("event_id", event)
          .order("id")
          .range(a, b),
      ),
      allRows((a, b) =>
        db
          .from("payments")
          .select("*")
          .eq("event_id", event)
          .order("id")
          .range(a, b),
      ),
      allRows((a, b) =>
        db
          .from("expenses")
          .select("*")
          .eq("event_id", event)
          .order("id")
          .range(a, b),
      ),
      allRows((a, b) =>
        db
          .from("cash_closures")
          .select("*")
          .eq("event_id", event)
          .order("id")
          .range(a, b),
      ),
    ]);
    const b = balance(r || [], p || [], e || []);
    if (u.searchParams.get("format") === "pdf") {
      const doc = new jsPDF();
      doc.text("TECNICAT - Informe econòmic", 20, 20);
      const report: [string, string][] = [
        ["Ingressos previstos", euro(b.expected)],
        ["Ingressos cobrats nets", euro(b.collected)],
        ["Ingressos pendents", euro(b.outstanding)],
        ["Despeses previstes", euro(b.planned)],
        ["Despeses reals", euro(b.actual)],
        ["Despeses pagades", euro(b.spent)],
        ["Despeses pendents", euro(b.expensePending)],
        ["Benefici previst", euro(b.forecast)],
        ["Resultat econòmic real", euro(b.economic)],
        ["Saldo de caixa acumulat", euro(b.cashResult)],
        [
          "Marge econòmic",
          b.margin === null ? "No es pot calcular" : b.margin.toFixed(1) + "%",
        ],
        ["Efectiu sense fons inicial", euro(b.cash)],
      ];
      doc.setFontSize(11);
      let y = 38;
      for (const [label, value] of report) {
        doc.text(label, 20, y);
        doc.text(value, 185, y, { align: "right" });
        y += 10;
      }
      for (const c of closures) {
        y += 12;
        doc.setFontSize(14);
        doc.text("Tancament de caixa", 20, y);
        doc.setFontSize(11);
        for (const [label, value] of [
          ["Fons inicial", c.initial_cents],
          ["Efectiu esperat", c.expected_cents],
          ["Efectiu comptat", c.counted_cents],
          ["Diferència", c.difference_cents],
        ] as const) {
          y += 9;
          doc.text(label, 20, y);
          doc.text(euro(value), 185, y, { align: "right" });
        }
      }
      doc.setFontSize(9);
      doc.text(
        "Document de gestió interna. Meritació segons les inscripcions actives.",
        20,
        280,
      );
      return new Response(doc.output("arraybuffer"), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="cierre.pdf"',
        },
      });
    }
    const wb = new ExcelJS.Workbook();
    for (const [name, rows] of [
      ["Inscripcions", r],
      ["Moviments", p],
      ["Despeses", e],
      ["Balanç", [b]],
      ["Arqueig", closures],
    ] as const) {
      const ws = wb.addWorksheet(name);
      if (rows?.length) {
        const keys = Object.keys(rows[0]);
        ws.addRow(keys);
        for (const row of rows)
          ws.addRow(
            keys.map((k) =>
              (() => {
                const v = (row as Record<string, unknown>)[k];
                return typeof v === "number"
                  ? v
                  : safeCell(
                      typeof v === "object" && v !== null
                        ? JSON.stringify(v)
                        : v,
                    );
              })(),
            ),
          );
        ws.getRow(1).font = { bold: true };
      }
    }
    return new Response(new Uint8Array(await wb.xlsx.writeBuffer()), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="tecnificacion.xlsx"',
      },
    });
  } catch (e) {
    return failure(e);
  }
}
