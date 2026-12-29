import "server-only";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Tables } from "../supabase/database.types";
import { date, money, number, percent } from "../format";
import type { Report } from "./build";

type Logo = { bytes: Uint8Array; type: "png" | "jpeg" } | null;
type Business = Tables<"businesses">;
const contact = (b: Business) => [b.address, [b.phone, b.email].filter(Boolean).join(" | "), b.tax_id && `NPWP ${b.tax_id}`].filter((x): x is string => Boolean(x));
// The built-in PDF font only covers Latin-1.
const latin = (s: string) => s.replace(/[–—−]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/×/g, "x").replace(/[^\x20-\xff\n]/g, "?");

export async function toExcel(r: Report, b: Business) {
  const book = new ExcelJS.Workbook();
  book.creator = "Finance Business Manager";
  const names = new Set<string>();
  r.sections.forEach((s, i) => {
    let name = (s.title ?? r.title).replace(/[\\/*?:[\]]/g, " ").slice(0, 28); if (names.has(name)) name += ` ${i}`; names.add(name);
    const sheet = book.addWorksheet(name, { views: [{ showGridLines: false }], pageSetup: { fitToPage: true, fitToWidth: 1, fitToHeight: 0, orientation: s.columns.length > 5 ? "landscape" : "portrait" } });
    sheet.addRow([b.name]).font = { bold: true, size: 14 };
    contact(b).forEach((c) => { sheet.addRow([c]).font = { color: { argb: "FF55637A" } }; });
    sheet.addRow([[r.title, r.period, r.basis].filter(Boolean).join(" · ")]).font = { bold: true };
    sheet.addRow([]);
    const head = sheet.addRow(s.columns.map((c) => c.name));
    head.eachCell({ includeEmpty: true }, (c, j) => { c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF14213D" } }; c.alignment = { horizontal: s.columns[j - 1]?.type === "text" ? "left" : "right" }; });
    sheet.views = [{ state: "frozen", ySplit: head.number, showGridLines: false }];
    for (const row of s.rows) {
      const x = sheet.addRow(row.cells);
      s.columns.forEach((c, j) => {
        const cell = x.getCell(j + 1);
        if (c.type === "money") cell.numFmt = b.currency === "IDR" ? '"Rp"#,##0.##;[Red]-"Rp"#,##0.##' : `"${b.currency} "#,##0.00;[Red]-"${b.currency} "#,##0.00`;
        if (c.type === "percent") cell.numFmt = "0.0%";
        if (row.kind) cell.font = { bold: true };
        if (row.kind === "total" || row.kind === "sub") cell.border = { top: { style: "thin", color: { argb: "FF94A3B8" } } };
      });
    }
    if (!s.rows.length) sheet.addRow([s.empty ?? ""]);
    s.columns.forEach((c, j) => { sheet.getColumn(j + 1).width = c.type === "money" ? 20 : c.type !== "text" ? 14 : Math.min(48, Math.max(14, c.name.length + 2, ...s.rows.map((x) => String(x.cells[j] ?? "").length + 2))); });
    sheet.addRow([]); r.notes.forEach((n) => { sheet.addRow([n]).font = { italic: true, color: { argb: "FF55637A" } }; });
  });
  // Whole numbers would show a trailing separator with "0.##", so give them an integer format.
  book.eachSheet((sh) => sh.eachRow((row) => row.eachCell((c) => { if (typeof c.value === "number" && Number.isInteger(c.value) && c.numFmt?.includes("0.##")) c.numFmt = '"Rp"#,##0;[Red]-"Rp"#,##0'; })));
  return Buffer.from(await book.xlsx.writeBuffer());
}

export function toPdf(r: Report, b: Business, logo: Logo) {
  const wide = r.sections.some((s) => s.columns.length > 5);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: wide ? "landscape" : "portrait" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = 15;
  let x = m;
  if (logo) { const p = doc.getImageProperties(logo.bytes), k = Math.min(18 / p.width, 18 / p.height); doc.addImage(logo.bytes, logo.type.toUpperCase(), m, m, p.width * k, p.height * k); x = m + 22; }
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor("#0f172a").text(latin(b.name).slice(0, 60), x, m + 4);
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor("#55637a");
  const lines = contact(b).flatMap((c) => doc.splitTextToSize(latin(c), W / 2 - x) as string[]).slice(0, 5);
  doc.text(lines, x, m + 9);
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor("#14213d").text(latin(r.title), W - m, m + 4, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor("#55637a").text([r.period, r.basis].filter(Boolean).map(latin), W - m, m + 9.5, { align: "right" });
  let y = m + Math.max(22, 11 + lines.length * 4);
  doc.setDrawColor("#cbd5e1").line(m, y, W - m, y); y += 8;
  for (const s of r.sections) {
    if (y > H - 45) { doc.addPage(); y = m + 4; }
    if (s.title) { doc.setFont("helvetica", "bold").setFontSize(10.5).setTextColor("#0f172a").text(latin(s.title), m, y); y += 3; }
    autoTable(doc, {
      startY: y, margin: { left: m, right: m, top: m, bottom: 18 }, theme: "plain", rowPageBreak: "avoid",
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: { vertical: 1.7, horizontal: 1.6 }, textColor: "#0f172a", overflow: "linebreak" },
      head: [s.columns.map((c) => ({ content: latin(c.name), styles: { halign: c.type === "text" ? "left" as const : "right" as const } }))], headStyles: { fontStyle: "bold", textColor: "#ffffff", fillColor: "#14213d" },
      body: s.rows.length ? s.rows.map((row) => row.cells.map((c, j) => { const t = s.columns[j].type; return { content: c === null ? "" : typeof c === "string" ? latin(c) : t === "money" ? latin(money(c, b.currency)) : t === "percent" ? percent(c) : number(c),
        styles: { halign: t === "text" ? "left" as const : "right" as const, cellWidth: t === "text" ? "auto" as const : "wrap" as const, fontStyle: row.kind ? "bold" as const : "normal" as const, fillColor: row.kind === "total" ? "#f1f5f9" : false as const, ...(typeof c === "number" && c < 0 && t === "money" ? { textColor: "#b91c1c" } : {}) } }; }))
        : [[{ content: s.empty ?? "", colSpan: s.columns.length, styles: { textColor: "#55637a" } }]],
      didDrawCell: (d) => { if (d.section === "body") { doc.setDrawColor("#e2e8f0").setLineWidth(0.1).line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height); } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor("#55637a");
  const notes = r.notes.flatMap((n) => doc.splitTextToSize(latin(n), W - 2 * m) as string[]);
  if (y + notes.length * 4 > H - 18) { doc.addPage(); y = m + 4; }
  doc.text(notes, m, y);
  const pages = doc.getNumberOfPages(), stamp = `Created ${date(new Date(), b.timezone, true)}`;
  for (let i = 1; i <= pages; i++) { doc.setPage(i).setFontSize(8).setTextColor("#55637a").text(latin(stamp), m, H - 9).text(`Page ${i} of ${pages}`, W - m, H - 9, { align: "right" }); }
  return Buffer.from(doc.output("arraybuffer"));
}
