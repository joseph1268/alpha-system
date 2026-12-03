'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { unit } from '@/lib/unit';
import { Button } from '@/components/ui/button';
import type { ReportData } from '@/lib/report-types';

const STEEL: [number, number, number] = [36, 117, 184];
const ABYSS: [number, number, number] = [8, 11, 16];

async function logoDataUrl(): Promise<string | null> {
  try {
    const blob = await (await fetch(unit.assets.reportLogo)).blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function fileName(data: ReportData, ext: string) {
  const stamp = new Date().toISOString().slice(0, 10);
  return `alphas-${data.type}-${stamp}.${ext}`;
}

const cellText = (v: unknown) => (v == null || v === '' ? '—' : String(v));

export function ReportExport({ data }: { data: ReportData }) {
  const [busy, setBusy] = useState<'pdf' | 'xlsx' | null>(null);
  const disabled = data.columns.length === 0;

  async function exportPdf() {
    setBusy('pdf');
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
      const landscape = data.columns.length > 6;
      const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
      const W = doc.internal.pageSize.getWidth();
      const logo = await logoDataUrl();
      doc.setFillColor(...ABYSS);
      doc.rect(0, 0, W, 26, 'F');
      if (logo) doc.addImage(logo, 'PNG', 10, 3, 20, 20);
      doc.setTextColor(241, 245, 249);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text(unit.appName, 34, 11);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(154, 167, 184);
      doc.text(`Unidade ${unit.unitName} · Clube de Desbravadores Esperança`, 34, 17);
      doc.text(`Gerado em ${data.generatedAt}`, W - 10, 11, { align: 'right' });
      doc.setTextColor(20, 20, 20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(data.title, 10, 36);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(80, 80, 80);
      doc.text(`${data.periodLabel}  |  ${data.scopeLabel}`, 10, 42);
      let y = 48;
      if (data.summary.length) {
        const line = data.summary.map((s) => `${s.label}: ${s.value}`).join('   ·   ');
        const lines = doc.splitTextToSize(line, W - 20);
        doc.text(lines, 10, y);
        y += lines.length * 4.6 + 2;
      }
      autoTable(doc, {
        startY: y,
        head: [data.columns.map((c) => c.label)],
        body: data.rows.map((r) => data.columns.map((c) => cellText(r[c.key]))),
        styles: { fontSize: landscape ? 7.5 : 8.5, cellPadding: 1.6, textColor: [25, 25, 25] },
        headStyles: { fillColor: STEEL, textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [241, 245, 249] },
        columnStyles: Object.fromEntries(data.columns.map((c, i) => [i, { halign: c.align ?? 'left' }])),
        margin: { left: 10, right: 10, bottom: 16 },
        didDrawPage: () => {
          const H = doc.internal.pageSize.getHeight();
          doc.setFontSize(8);
          doc.setTextColor(120, 120, 120);
          doc.text(unit.motto, 10, H - 7);
          doc.text(`Página ${doc.getNumberOfPages()}`, W - 10, H - 7, { align: 'right' });
        },
      });
      const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y;
      if (data.notes.length) {
        doc.setFontSize(8);
        doc.setTextColor(90, 90, 90);
        doc.text(doc.splitTextToSize(data.notes.join(' '), W - 20), 10, lastY + 6);
      }
      doc.save(fileName(data, 'pdf'));
      toast.success('PDF gerado.');
    } catch (e) {
      console.error(e);
      toast.error('Não foi possível gerar o PDF.');
    } finally {
      setBusy(null);
    }
  }

  async function exportXlsx() {
    setBusy('xlsx');
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      wb.creator = unit.appName;
      wb.created = new Date();
      const ws = wb.addWorksheet(data.title.slice(0, 31), { views: [{ state: 'frozen', ySplit: 6 }] });
      const n = data.columns.length;
      const logo = await logoDataUrl();
      if (logo) {
        const id = wb.addImage({ base64: logo, extension: 'png' });
        ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 48, height: 48 } });
      }
      ws.mergeCells(1, 2, 1, Math.max(n, 2));
      ws.getCell(1, 2).value = `${unit.appName} · Unidade ${unit.unitName}`;
      ws.getCell(1, 2).font = { bold: true, size: 14, color: { argb: 'FF2475B8' } };
      ws.mergeCells(2, 2, 2, Math.max(n, 2));
      ws.getCell(2, 2).value = data.title;
      ws.getCell(2, 2).font = { bold: true, size: 12 };
      ws.mergeCells(3, 2, 3, Math.max(n, 2));
      ws.getCell(3, 2).value = `${data.periodLabel} | ${data.scopeLabel} | Gerado em ${data.generatedAt}`;
      ws.getCell(3, 2).font = { size: 9, color: { argb: 'FF666666' } };
      ws.mergeCells(4, 1, 4, Math.max(n, 2));
      ws.getCell(4, 1).value = data.summary.map((s) => `${s.label}: ${s.value}`).join('   ·   ');
      ws.getCell(4, 1).font = { size: 9 };
      ws.getRow(1).height = 22;
      ws.getRow(2).height = 18;

      const header = ws.getRow(6);
      data.columns.forEach((c, i) => {
        const cell = header.getCell(i + 1);
        cell.value = c.label;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2475B8' } };
        cell.alignment = { horizontal: c.align ?? 'left', vertical: 'middle', wrapText: true };
      });
      data.rows.forEach((r, ri) => {
        const row = ws.getRow(7 + ri);
        data.columns.forEach((c, i) => {
          const cell = row.getCell(i + 1);
          const v = r[c.key];
          cell.value = v == null || v === '' ? '—' : v;
          cell.alignment = { horizontal: c.align ?? 'left' };
          if (ri % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        });
      });
      data.columns.forEach((c, i) => {
        const longest = Math.max(c.label.length, ...data.rows.map((r) => cellText(r[c.key]).length));
        ws.getColumn(i + 1).width = Math.min(Math.max(longest + 2, i === 0 ? 14 : 8), 48);
      });
      const notesRow = 8 + data.rows.length;
      data.notes.forEach((note, i) => {
        ws.getCell(notesRow + i, 1).value = note;
        ws.getCell(notesRow + i, 1).font = { size: 9, italic: true, color: { argb: 'FF666666' } };
      });
      ws.getCell(notesRow + data.notes.length + 1, 1).value = unit.motto;
      ws.getCell(notesRow + data.notes.length + 1, 1).font = { size: 9, bold: true, color: { argb: 'FF2475B8' } };

      const buf = await wb.xlsx.writeBuffer();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      a.download = fileName(data, 'xlsx');
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success('Planilha gerada.');
    } catch (e) {
      console.error(e);
      toast.error('Não foi possível gerar a planilha.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={exportPdf} loading={busy === 'pdf'} disabled={disabled || busy !== null}>{busy !== 'pdf' && <FileText />}Exportar PDF</Button>
      <Button variant="secondary" onClick={exportXlsx} loading={busy === 'xlsx'} disabled={disabled || busy !== null}>{busy !== 'xlsx' && <FileSpreadsheet />}Exportar Excel</Button>
      <Button variant="ghost" onClick={() => window.print()} disabled={disabled}><Printer />Imprimir</Button>
    </div>
  );
}
