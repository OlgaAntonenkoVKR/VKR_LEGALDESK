import {
  Document, Packer, Paragraph, Table, TableRow, TableCell,
  TextRun, WidthType, AlignmentType, BorderStyle, VerticalAlign,
} from "docx";

export interface ActDocOptions {
  contractNumber: string | null;
  contractDate: string | null;
  clientName: string;
  actDate: string;
  totalAmount: number;
}

// ─── Russian number-to-words ───────────────────────────────────────────────

const ONES_M = ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
const ONES_F = ["", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
const TEENS = [
  "десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать",
  "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать",
];
const TENS = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"];
const HUNDREDS = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"];

function chunk3(num: number, feminine: boolean): string[] {
  const parts: string[] = [];
  const h = Math.floor(num / 100);
  const r = num % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (r >= 10 && r <= 19) {
    parts.push(TEENS[r - 10]);
  } else {
    const t = Math.floor(r / 10);
    const o = r % 10;
    if (t) parts.push(TENS[t]);
    if (o) parts.push(feminine ? ONES_F[o] : ONES_M[o]);
  }
  return parts;
}

function pluralRubles(n: number): string {
  const o = n % 10;
  const t = n % 100;
  if (t >= 11 && t <= 19) return "рублей";
  if (o === 1) return "рубль";
  if (o >= 2 && o <= 4) return "рубля";
  return "рублей";
}

function pluralThousands(n: number): string {
  const o = n % 10;
  const t = n % 100;
  if (t >= 11 && t <= 19) return "тысяч";
  if (o === 1) return "тысяча";
  if (o >= 2 && o <= 4) return "тысячи";
  return "тысяч";
}

function pluralMillions(n: number): string {
  const o = n % 10;
  const t = n % 100;
  if (t >= 11 && t <= 19) return "миллионов";
  if (o === 1) return "миллион";
  if (o >= 2 && o <= 4) return "миллиона";
  return "миллионов";
}

function pluralKopeks(n: number): string {
  const o = n % 10;
  const t = n % 100;
  if (t >= 11 && t <= 19) return "копеек";
  if (o === 1) return "копейка";
  if (o >= 2 && o <= 4) return "копейки";
  return "копеек";
}

function numberToWords(n: number, feminine = false): string {
  if (n === 0) return "ноль";
  const parts: string[] = [];
  const mil = Math.floor(n / 1_000_000);
  const thou = Math.floor((n % 1_000_000) / 1_000);
  const rest = n % 1_000;
  if (mil) {
    parts.push(...chunk3(mil, false));
    parts.push(pluralMillions(mil));
  }
  if (thou) {
    parts.push(...chunk3(thou, true));
    parts.push(pluralThousands(thou));
  }
  if (rest) {
    parts.push(...chunk3(rest, feminine));
  }
  return parts.filter(Boolean).join(" ");
}

interface AmountWords {
  rubInt: number;
  kopInt: number;
  rubStr: string;
  kopStr: string;
  rubWords: string;
  kopWords: string;
}

function amountToWords(amount: number): AmountWords {
  const rubInt = Math.floor(amount);
  const kopInt = Math.round((amount - rubInt) * 100);
  return {
    rubInt,
    kopInt,
    rubStr: rubInt.toLocaleString("ru-RU"),
    kopStr: String(kopInt).padStart(2, "0"),
    rubWords: numberToWords(rubInt, false),
    kopWords: kopInt === 0 ? "ноль" : numberToWords(kopInt, false),
  };
}

// ─── Date formatting ───────────────────────────────────────────────────────

const MONTHS_GEN = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

function formatDateLong(d: string | null | undefined): string {
  if (!d) return "«___» _________ ______ г.";
  const date = new Date(d);
  const day = date.getUTCDate();
  const month = MONTHS_GEN[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  return `«${String(day).padStart(2, "0")}» ${month} ${year} г.`;
}

function formatDateShort(d: string | null | undefined): string {
  if (!d) return "__________";
  const date = new Date(d);
  return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

// ─── DOCX helpers ──────────────────────────────────────────────────────────

const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

function sigCell(text: string, bold = false) {
  return new TableCell({
    borders: NO_BORDER,
    verticalAlign: VerticalAlign.TOP,
    children: [
      new Paragraph({
        children: [new TextRun({ text, bold, size: 22 })],
      }),
    ],
  });
}

function p(runs: TextRun[], alignment?: (typeof AlignmentType)[keyof typeof AlignmentType], spacingAfter = 200) {
  return new Paragraph({
    alignment,
    spacing: { after: spacingAfter },
    children: runs,
  });
}

function t(text: string, opts: { bold?: boolean; size?: number } = {}) {
  return new TextRun({ text, bold: opts.bold ?? false, size: opts.size ?? 22 });
}

// ─── Main generator ────────────────────────────────────────────────────────

export async function generateActDocx(opts: ActDocOptions): Promise<Buffer> {
  const { contractNumber, contractDate, clientName, actDate, totalAmount } = opts;

  const cn = contractNumber || "________";
  const cd = formatDateShort(contractDate);
  const actDateLong = formatDateLong(actDate);

  // totalAmount is pre-tax billing sum; act shows total WITH VAT to match billing docx
  const vatAmount = Math.round(totalAmount * 0.22 * 100) / 100;
  const actTotal = Math.round((totalAmount + vatAmount) * 100) / 100;
  const total = amountToWords(actTotal);
  const vat = amountToWords(vatAmount);

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          margin: { top: 1134, bottom: 1134, left: 1701, right: 1134 },
        },
      },
      children: [
        // Title
        p([t("Акт сдачи – приемки услуг", { bold: true, size: 28 })], AlignmentType.CENTER, 0),
        p([t("к договору на оказание юридических услуг", { size: 24 })], AlignmentType.CENTER, 0),
        p([t(`№ ${cn} от ${cd}`, { size: 24 })], AlignmentType.CENTER, 0),
        p([t("(далее – Договор)", { size: 22 })], AlignmentType.CENTER, 300),

        // City + Date
        new Paragraph({
          spacing: { after: 300 },
          tabStops: [{ type: "right", position: 8500 }],
          children: [
            t("г. Москва"),
            new TextRun({ text: "\t" }),
            t(actDateLong),
          ],
        }),

        // Parties
        p([
          t(`${clientName}, именуемое в дальнейшем «Заказчик», с одной стороны, и`),
        ], AlignmentType.JUSTIFIED, 0),
        p([
          t("ООО «ЮР Консалтинг», именуемое в дальнейшем «Исполнитель», с другой стороны,"),
        ], AlignmentType.JUSTIFIED, 0),
        p([
          t("далее вместе именуемые «Стороны», а по отдельности «Сторона», составили настоящий акт сдачи-приемки услуг о нижеследующем:"),
        ], AlignmentType.JUSTIFIED, 300),

        // Main clause
        p([
          t(`Исполнитель оказал, а Заказчик принял следующие услуги, предусмотренные договором на оказание юридических услуг № ${cn} от ${cd} на сумму `),
          t(`${total.rubStr}`, { bold: true }),
          t(` ${pluralRubles(total.rubInt)} (`),
          t(`${total.rubWords}`, { bold: true }),
          t(`) ${total.kopStr} копеек, в том числе НДС 22% в размере `),
          t(`${vat.rubStr}`, { bold: true }),
          t(` ${pluralRubles(vat.rubInt)} (`),
          t(`${vat.rubWords}`, { bold: true }),
          t(`) ${vat.kopStr} ${pluralKopeks(vat.kopInt)}.`),
        ], AlignmentType.JUSTIFIED, 300),

        // Standard clauses
        p([
          t("Оказанные услуги в полном объеме удовлетворяют условиям Договора и требованиям Заказчика. Заказчик подтверждает приемку услуг в полном объеме."),
        ], AlignmentType.JUSTIFIED, 200),
        p([
          t("Заказчик по объему и качеству оказанных услуг претензий не имеет."),
        ], AlignmentType.JUSTIFIED, 200),
        p([
          t("Настоящий Акт составлен в 2-х экземплярах, имеющих равную юридическую силу, по одному для каждой из Сторон."),
        ], AlignmentType.JUSTIFIED, 600),

        // Signatures table
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          columnWidths: [4500, 4500],
          rows: [
            new TableRow({
              children: [
                sigCell("Заказчик:", true),
                sigCell("Исполнитель:", true),
              ],
            }),
            new TableRow({
              children: [sigCell(""), sigCell("")],
            }),
            new TableRow({
              children: [sigCell(""), sigCell("")],
            }),
            new TableRow({
              children: [
                sigCell("___________________________________"),
                sigCell("___________________________________"),
              ],
            }),
            new TableRow({
              children: [sigCell("М.П."), sigCell("М.П.")],
            }),
          ],
        }),
      ],
    }],
  });

  return Packer.toBuffer(doc);
}
