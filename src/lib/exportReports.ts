import { jsPDF } from 'jspdf';
import type { Resume } from '../types/portal';

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (value: string | number) => {
    const str = String(value ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportReportToPdf(options: {
  title: string;
  periodLabel: string;
  summaryLines: { label: string; value: string }[];
  tableHeaders: string[];
  tableRows: (string | number)[][];
  filename: string;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Institutional header bar
  doc.setFillColor(12, 59, 36);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('FOLHA SERRANA TV', 14, 12);
  doc.setFontSize(9);
  doc.text('UM CANAL A SERVIÇO DO POVO! — IRACEMA-CE', 14, 18);
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, pageWidth - 14, 18, { align: 'right' });

  doc.setTextColor(17, 24, 20);
  doc.setFontSize(13);
  doc.text(options.title, 14, 38);
  doc.setFontSize(9);
  doc.setTextColor(90, 100, 95);
  doc.text(`Período: ${options.periodLabel}`, 14, 44);

  let y = 52;
  doc.setDrawColor(215, 224, 218);
  doc.line(14, y - 3, pageWidth - 14, y - 3);

  doc.setFontSize(10);
  doc.setTextColor(17, 24, 20);
  for (const item of options.summaryLines) {
    doc.text(`${item.label}: ${item.value}`, 14, y);
    y += 6;
  }

  y += 4;
  doc.setFillColor(240, 244, 241);
  doc.rect(14, y, pageWidth - 28, 8, 'F');
  doc.setFontSize(9);
  doc.setTextColor(12, 59, 36);

  const colCount = Math.max(options.tableHeaders.length, 1);
  const colWidth = (pageWidth - 28) / colCount;
  options.tableHeaders.forEach((header, idx) => {
    doc.text(String(header).slice(0, 24), 16 + idx * colWidth, y + 5.5);
  });

  y += 11;
  doc.setTextColor(35, 45, 40);
  doc.setFontSize(8.5);
  for (const row of options.tableRows) {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    row.forEach((cell, idx) => {
      doc.text(String(cell ?? '').slice(0, 32), 16 + idx * colWidth, y);
    });
    y += 6;
  }

  doc.save(options.filename.endsWith('.pdf') ? options.filename : `${options.filename}.pdf`);
}

export function exportResumeToPdf(resume: Resume) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  const headerColor: [number, number, number] =
    resume.template === 'executivo'
      ? [15, 23, 42]
      : resume.template === 'moderno'
      ? [12, 59, 36]
      : [40, 48, 44];

  doc.setFillColor(...headerColor);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(resume.fullName || 'Currículo Profissional', 16, 15);
  doc.setFontSize(10);
  const contactLine = [resume.city, resume.phone, resume.email].filter(Boolean).join('  |  ');
  doc.text(contactLine, 16, 24);

  let y = 46;
  const addSection = (heading: string, body?: string) => {
    if (!body || !body.trim()) return;
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(11);
    doc.setTextColor(12, 59, 36);
    doc.text(heading.toUpperCase(), 16, y);
    y += 2;
    doc.setDrawColor(200, 210, 204);
    doc.line(16, y, pageWidth - 16, y);
    y += 6;
    doc.setFontSize(10);
    doc.setTextColor(30, 36, 33);
    const lines = doc.splitTextToSize(body, pageWidth - 32);
    doc.text(lines, 16, y);
    y += lines.length * 5 + 8;
  };

  addSection('Objetivo Profissional', resume.objective);
  addSection('Experiência Profissional', resume.experience);
  addSection('Formação Acadêmica', resume.education);
  addSection('Habilidades e Competências', resume.skills);

  doc.setFontSize(8);
  doc.setTextColor(130, 140, 135);
  doc.text('Gerado gratuitamente pelo Portal Folha Serrana TV — Iracema-CE', 16, 286);

  const safeName = (resume.fullName || 'curriculo').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`curriculo-${safeName}.pdf`);
}
