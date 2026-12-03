import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function cell(value: unknown) {
  const text = value == null ? "" : value instanceof Date ? value.toISOString() : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(columns: string[], rows: Record<string, unknown>[]) {
  return [columns.join(","), ...rows.map((row) => columns.map((column) => cell(row[column])).join(","))].join("\n");
}

export async function toXlsx(columns: string[], rows: Record<string, unknown>[]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Report");
  sheet.addRow(columns);
  for (const row of rows) sheet.addRow(columns.map((column) => row[column] ?? ""));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function toPdf(title: string, columns: string[], rows: Record<string, unknown>[]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pageSize = { width: 792, height: 612 };
  let page = doc.addPage([pageSize.width, pageSize.height]);
  let y = 560;
  const draw = (text: string, size = 10) => {
    if (y < 40) {
      page = doc.addPage([pageSize.width, pageSize.height]);
      y = 560;
    }
    page.drawText(text.slice(0, 140), { x: 32, y, size, font, color: rgb(0.1, 0.1, 0.12) });
    y -= size + 6;
  };
  draw(title, 16);
  draw(columns.join(" | "), 9);
  for (const row of rows.slice(0, 400)) {
    draw(columns.map((column) => String(row[column] ?? "")).join(" | "), 8);
  }
  return Buffer.from(await doc.save());
}
