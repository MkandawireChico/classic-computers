import "server-only";

export type BusinessDocumentPdfInput = {
  documentType: "quotation" | "invoice";
  documentNumber: number;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  billingAddress?: string | null;
  issuedAt?: string | null;
  createdAt: string;
  validUntil?: string | null;
  notes?: string | null;
  subtotal: number;
  discountAmount: number;
  discountReason?: string | null;
  taxableAmount: number;
  vatRate: number;
  vatAmount: number;
  ppdaRate: number;
  ppdaAmount: number;
  grandTotal: number;
  items: Array<{ description: string; quantity: number; unitPrice: number; lineTotal: number }>;
};

function ascii(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—]/g, "-").replace(/[·•]/g, "-").replace(/[^\x20-\x7E]/g, "?");
}

function pdfText(value: string): string {
  return ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function money(value: number): string {
  return new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function date(value?: string | null): string {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-GB", { timeZone: "Africa/Blantyre" });
}

export function buildBusinessDocumentPdf(input: BusinessDocumentPdfInput): Buffer {
  const title = input.documentType === "quotation" ? "QUOTATION" : "INVOICE";
  const lines: Array<{ text: string; bold?: boolean; size?: number; gap?: number }> = [];
  const add = (text: string, options: { bold?: boolean; size?: number; gap?: number } = {}) => lines.push({ text, ...options });
  const wrap = (text: string, width = 88) => {
    const words = ascii(text).split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!word) continue;
      if (current && (current + " " + word).length > width) {
        add(current);
        current = word;
      } else current = current ? current + " " + word : word;
    }
    if (current) add(current);
  };

  add("CLASSIC COMPUTERS LLC", { bold: true, size: 18, gap: 5 });
  add("Technology | Sales | Rentals | Repairs", { size: 9 });
  add("Glyn Jones Road, Shop #4, Shree Satyanarayan Building", { size: 8 });
  add("Opposite First Capital Bank, Blantyre, Malawi", { size: 8 });
  add("Tel: +265 (0) 995837735 / 0 880287483 | info@classiccomputers.mw", { size: 8 });
  add("TPIN: 70357738", { size: 8, gap: 18 });
  add(title, { bold: true, size: 17, gap: 5 });
  add("Document No: " + input.documentNumber, { bold: true, size: 10 });
  add("Date: " + date(input.issuedAt ?? input.createdAt), { size: 9 });
  if (input.validUntil) add("Valid until: " + date(input.validUntil), { size: 9 });
  add("BILLED TO", { bold: true, size: 9, gap: 13 });
  wrap(input.customerName, 88);
  if (input.customerEmail) wrap("Email: " + input.customerEmail);
  if (input.customerPhone) wrap("Phone: " + input.customerPhone);
  if (input.billingAddress) wrap("Address: " + input.billingAddress);
  add("ITEMS", { bold: true, size: 10, gap: 15 });
  add("QTY     DESCRIPTION                                      UNIT PRICE (MWK)       TOTAL (MWK)", { bold: true, size: 8, gap: 4 });
  add("----------------------------------------------------------------------------------------------", { size: 8 });
  for (const item of input.items) {
    const description = ascii(item.description);
    const chunks = description.match(/.{1,48}(?:\s|$)|.{1,48}/g) ?? [description];
    chunks.forEach((chunk, index) => {
      const prefix = index === 0
        ? String(item.quantity).padEnd(8) + chunk.trimEnd().padEnd(49)
        : "        " + chunk.trimEnd().padEnd(49);
      const suffix = index === 0
        ? money(item.unitPrice).padStart(15) + "   " + money(item.lineTotal).padStart(13)
        : "";
      add(prefix + suffix, { size: 8 });
    });
  }
  add("----------------------------------------------------------------------------------------------", { size: 8, gap: 8 });
  add("Selling subtotal: MWK " + money(input.subtotal), { size: 9 });
  if (input.discountAmount > 0) {
    add("Authorised discount: -MWK " + money(input.discountAmount), { size: 9 });
    if (input.discountReason) wrap("Discount reason: " + input.discountReason);
  }
  add("Taxable selling price: MWK " + money(input.taxableAmount), { size: 9 });
  add("VAT (" + input.vatRate + "%): MWK " + money(input.vatAmount), { size: 9 });
  add("PPDA (" + input.ppdaRate + "%): MWK " + money(input.ppdaAmount), { size: 9 });
  add("GRAND TOTAL: MWK " + money(input.grandTotal), { bold: true, size: 13, gap: 12 });
  if (input.notes) {
    add("NOTES / TERMS", { bold: true, size: 9, gap: 10 });
    wrap(input.notes, 88);
  }
  add("Bank: Standard Bank, Blantyre Branch", { size: 8, gap: 15 });
  add("Account name: Classic Computers | Account number: 9100007675396", { size: 8 });
  add("All prices are in Malawi Kwacha (MWK). Thank you for your business.", { size: 8, gap: 5 });

  const pages: typeof lines[] = [];
  let page: typeof lines = [];
  let used = 0;
  for (const line of lines) {
    const height = (line.size ?? 9) + (line.gap ?? 5);
    if (used + height > 720 && page.length) {
      pages.push(page);
      page = [];
      used = 0;
    }
    page.push(line);
    used += height;
  }
  if (page.length) pages.push(page);

  const objects: string[] = [];
  const addObject = (body: string) => { objects.push(body); return objects.length; };
  const catalogId = addObject("");
  const pagesId = addObject("");
  const fontRegularId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBoldId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds: number[] = [];

  for (const pageLines of pages) {
    let y = 790;
    const commands = ["0.04 0.15 0.36 rg", "0 802 595 40 re f", "1 1 1 rg", "BT /F2 12 Tf 50 816 Td (CLASSIC COMPUTERS) Tj ET"];
    y = 778;
    for (const line of pageLines) {
      y -= line.gap ?? 5;
      const size = line.size ?? 9;
      const font = line.bold ? "F2" : "F1";
      commands.push("0.08 0.12 0.20 rg");
      commands.push("BT /" + font + " " + size + " Tf 50 " + y + " Td (" + pdfText(line.text) + ") Tj ET");
      y -= size;
    }
    const stream = commands.join("\n");
    const contentId = addObject("<< /Length " + Buffer.byteLength(stream, "ascii") + " >>\nstream\n" + stream + "\nendstream");
    const pageId = addObject("<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 " + fontRegularId + " 0 R /F2 " + fontBoldId + " 0 R >> >> /Contents " + contentId + " 0 R >>");
    pageIds.push(pageId);
  }
  objects[catalogId - 1] = "<< /Type /Catalog /Pages " + pagesId + " 0 R >>";
  objects[pagesId - 1] = "<< /Type /Pages /Kids [" + pageIds.map((id) => id + " 0 R").join(" ") + "] /Count " + pageIds.length + " >>";

  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output, "ascii"));
    output += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
  });
  const xrefOffset = Buffer.byteLength(output, "ascii");
  output += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  for (const offset of offsets.slice(1)) output += String(offset).padStart(10, "0") + " 00000 n \n";
  output += "trailer\n<< /Size " + (objects.length + 1) + " /Root " + catalogId + " 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF";
  return Buffer.from(output, "ascii");
}
