import {
  Document, Packer, Paragraph, Table, TableRow, TableCell,
  TextRun, WidthType, AlignmentType, BorderStyle, HeadingLevel,
  VerticalAlign,
} from "docx";

export interface BillingDocEntry {
  date: string;
  description: string;
  hours: number;
  amount: number;
  lawyerName: string | null;
}

export interface BillingDocOptions {
  contractNumber: string | null;
  contractDate: string | null;
  clientName: string;
  billingDate: string;
  entries: BillingDocEntry[];
  totalAmount: number;
}

function formatDate(d: string | null | undefined) {
  if (!d) return "___________";
  return new Date(d).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const MONTHS_GEN_BILLING = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

function formatDateLong(d: string | null | undefined): string {
  if (!d) return "«___» _________ ______ г.";
  const date = new Date(d);
  const day = date.getUTCDate();
  const month = MONTHS_GEN_BILLING[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  return `«${String(day).padStart(2, "0")}» ${month} ${year} г.`;
}

function formatMoney(n: number) {
  return n.toLocaleString("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatHoursForDoc(h: number) {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  if (hrs === 0) return `0:${String(mins).padStart(2, "0")}`;
  return `${hrs}:${String(mins).padStart(2, "0")}`;
}

function shortLawyerName(fullName: string | null) {
  if (!fullName) return "";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const [last, first, ...rest] = parts;
  const initials = [first, ...rest].map(p => p[0] + ".").join("");
  return `${last} ${initials}`;
}

function cell(text: string, opts?: { bold?: boolean; center?: boolean; shade?: string }) {
  return new TableCell({
    shading: opts?.shade ? { fill: opts.shade, type: "clear", color: "auto" } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        alignment: opts?.center ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [
          new TextRun({ text, bold: opts?.bold ?? false, size: 20 }),
        ],
      }),
    ],
  });
}

const THIN_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
};

function headerCell(text: string) {
  return new TableCell({
    shading: { fill: "D9E1F2", type: "clear", color: "auto" },
    verticalAlign: VerticalAlign.CENTER,
    borders: THIN_BORDER,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text, bold: true, size: 20 })],
      }),
    ],
  });
}

function dataCell(text: string, center = false) {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    borders: THIN_BORDER,
    children: [
      new Paragraph({
        alignment: center ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [new TextRun({ text, size: 20 })],
      }),
    ],
  });
}

function summaryRow(label: string, value: string, shade = "F2F2F2") {
  return new TableRow({
    children: [
      new TableCell({
        columnSpan: 3,
        shading: { fill: shade, type: "clear", color: "auto" },
        borders: THIN_BORDER,
        children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 20 })] })],
      }),
      new TableCell({
        shading: { fill: shade, type: "clear", color: "auto" },
        borders: THIN_BORDER,
        children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: value, bold: true, size: 20 })] })],
      }),
      new TableCell({
        shading: { fill: shade, type: "clear", color: "auto" },
        borders: THIN_BORDER,
        children: [new Paragraph({ children: [] })],
      }),
    ],
  });
}

export async function generateBillingDocx(opts: BillingDocOptions): Promise<Buffer> {
  const { contractNumber, contractDate, clientName, billingDate, entries, totalAmount } = opts;
  const vat = Math.round(totalAmount * 0.22);
  const totalWithVat = totalAmount + vat;

  const cn = contractNumber || "______________";
  const cd = formatDate(contractDate);

  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: "Приложение", bold: true, size: 22 })],
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: `к акту сдачи-приемки услуг (биллинг по оказанным услугам)`, size: 22 })],
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: `по договору на оказание юридических услуг`, size: 22 })],
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: `№ ${cn} от ${cd}.`, size: 22 })],
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: "(далее – Договор)", size: 22, italics: true })],
        }),
        new Paragraph({ children: [] }),
        new Paragraph({
          tabStops: [{ type: "right", position: 8500 }],
          children: [
            new TextRun({ text: `г. Москва`, size: 22 }),
            new TextRun({ text: `\t` }),
            new TextRun({ text: formatDateLong(billingDate), size: 22 }),
          ],
        }),
        new Paragraph({ children: [] }),
        new Paragraph({
          children: [
            new TextRun({
              text: `${clientName}, именуемое в дальнейшем «Заказчик», с одной стороны, и `,
              size: 22,
            }),
            new TextRun({
              text: `Общество с ограниченной ответственностью «ЮР Консалтинг», именуемое в дальнейшем «Исполнитель», с другой стороны, `,
              size: 22,
            }),
            new TextRun({
              text: `составили настоящее Приложение к акту сдачи-приемки услуг (Биллинг по оказанным услугам) о нижеследующем:`,
              size: 22,
            }),
          ],
        }),
        new Paragraph({ children: [] }),
        new Paragraph({
          children: [
            new TextRun({
              text: `Исполнитель оказал, а Заказчик принял следующие услуги, предусмотренные договором на оказание юридических услуг № ${cn} от ${cd}.:`,
              size: 22,
            }),
          ],
        }),
        new Paragraph({ children: [] }),

        // Main table
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          columnWidths: [1500, 4000, 1200, 1500, 1800],
          rows: [
            // Header
            new TableRow({
              tableHeader: true,
              children: [
                headerCell("Дата"),
                headerCell("Вид услуги"),
                headerCell("Затраченное время"),
                headerCell("Стоимость услуг, руб. (без НДС)"),
                headerCell("Специалист Исполнителя"),
              ],
            }),
            // Data rows
            ...entries.map(e =>
              new TableRow({
                children: [
                  dataCell(formatDate(e.date), true),
                  dataCell(e.description),
                  dataCell(formatHoursForDoc(e.hours), true),
                  dataCell(formatMoney(e.amount), true),
                  dataCell(shortLawyerName(e.lawyerName), true),
                ],
              })
            ),
            // Итого
            summaryRow("Итого", formatMoney(totalAmount)),
            summaryRow(`НДС в размере 22%`, formatMoney(vat)),
            summaryRow("Итого с учетом НДС 22%", formatMoney(totalWithVat)),
          ],
        }),

        new Paragraph({ children: [] }),
        new Paragraph({ children: [] }),

        // Signatures
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          columnWidths: [4500, 4500],
          rows: [
            new TableRow({
              children: [
                cell("Заказчик:", { bold: true }),
                cell("Исполнитель:", { bold: true }),
              ],
            }),
            new TableRow({
              children: [
                cell(""),
                cell(""),
              ],
            }),
            new TableRow({
              children: [
                cell("_________________________________"),
                cell("______________________________"),
              ],
            }),
            new TableRow({
              children: [
                cell("М.П."),
                cell("М.П."),
              ],
            }),
          ],
        }),
      ],
    }],
  });

  return Packer.toBuffer(doc);
}
