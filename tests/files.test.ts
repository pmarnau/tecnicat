import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import {
  detectDelimiter,
  formResponseRow,
  mapRows,
  safeCell,
} from "../lib/import";
test("CSV delimitado por coma, punto y coma y cabeceras entrecomilladas", async () => {
  for (const text of [
    "ID,Nombre\na,Alba",
    "ID;Nombre\na;Alba",
    'ID;"Nombre, completo"\na;Alba',
  ]) {
    const wb = new ExcelJS.Workbook();
    await wb.csv.read(Readable.from([text]), {
      parserOptions: { delimiter: detectDelimiter(text) },
    });
    assert.equal(wb.worksheets[0].getRow(2).getCell(2).text, "Alba");
  }
});
test("XLSX real conserva números y neutraliza fórmulas de fuente", async () => {
  const wb = new ExcelJS.Workbook(),
    ws = wb.addWorksheet("Prueba");
  ws.addRow(["Nombre", "Céntimos"]);
  ws.addRow([safeCell("=2+2"), 3500]);
  const data = await wb.xlsx.writeBuffer();
  const read = new ExcelJS.Workbook();
  await read.xlsx.load(data);
  assert.equal(read.worksheets[0].getCell("A2").value, "'=2+2");
  assert.equal(read.worksheets[0].getCell("B2").value, 3500);
});
test("Forms conserva responseId aunque se edite y combina respuestas", () => {
  const a = formResponseRow({
    responseId: "stable",
    answers: {
      q: {
        textAnswers: { answers: [{ value: "Alba" }, { value: "Ejemplo" }] },
      },
    },
  });
  assert.equal(a.q, "Alba; Ejemplo");
  const b = formResponseRow({
    responseId: "stable",
    answers: { q: { textAnswers: { answers: [{ value: "Corregido" }] } } },
  });
  const m = { id: "_responseId", name: "q" };
  assert.equal(
    mapRows([a], m, "form")[0].source_key,
    mapRows([b], m, "form")[0].source_key,
  );
});
