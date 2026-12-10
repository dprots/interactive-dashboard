import type { PriceTier, SaleRecord } from '../types/sales';

export const DEFAULT_DATASET_PATH = '/assets/aistudio/Sales_data_5e94d700';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_SHORT_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function parseIsoDateParts(isoDate: string): { year: number; month: number; day: number } | null {
  const trimmed = isoDate.trim();
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function getMondayWeekInfo(year: number, month: number, day: number): {
  weekKey: string;
  weekLabel: string;
  dayOfWeek: number;
  dayName: string;
} {
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const jsDay = utcDate.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const dayOfWeek = (jsDay + 6) % 7; // 0 = Mon ... 6 = Sun
  const monday = new Date(Date.UTC(year, month - 1, day - dayOfWeek));
  const mYear = monday.getUTCFullYear();
  const mMonth = monday.getUTCMonth() + 1;
  const mDay = monday.getUTCDate();
  const weekKey = `${mYear}-${String(mMonth).padStart(2, '0')}-${String(mDay).padStart(2, '0')}`;
  const weekLabel = `${MONTH_SHORT[mMonth - 1]} ${mDay}`;
  return {
    weekKey,
    weekLabel,
    dayOfWeek,
    dayName: DAY_SHORT_MON_FIRST[dayOfWeek],
  };
}

function getPriceTier(price: number): PriceTier {
  if (price < 80) return 'Under $80';
  if (price <= 100) return '$80–$100';
  return 'Over $100';
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseSalesCsv(csvText: string): { records: SaleRecord[]; errors: string[] } {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { records: [], errors: ['CSV file must contain a header row and at least one data row.'] };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ' ').trim());

  const findColumn = (candidates: string[], fallbackIndex: number): number => {
    const idx = headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));
    return idx >= 0 ? idx : fallbackIndex;
  };

  const orderIdx = findColumn(['order number', 'order id', 'order_id', 'order'], 0);
  const productIdx = findColumn(['product', 'item', 'sku', 'name'], 1);
  const priceIdx = findColumn(['price', 'amount', 'total', 'revenue'], 2);
  const dateIdx = findColumn(['date', 'order date', 'timestamp'], 3);
  const paymentIdx = findColumn(['payment method', 'payment', 'method'], 4);

  const records: SaleRecord[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 5) {
      errors.push(`Row ${i + 1}: expected 5 columns, found ${cols.length}.`);
      continue;
    }

    const orderNumber = cols[orderIdx];
    const product = cols[productIdx];
    const rawPrice = cols[priceIdx].replace(/[$,\s]/g, '');
    const price = Number.parseFloat(rawPrice);
    const rawDate = cols[dateIdx];
    const paymentMethod = cols[paymentIdx];

    if (!orderNumber || !product || Number.isNaN(price) || !rawDate || !paymentMethod) {
      errors.push(`Row ${i + 1}: invalid or missing field values.`);
      continue;
    }

    const dateParts = parseIsoDateParts(rawDate);
    if (!dateParts) {
      errors.push(`Row ${i + 1}: invalid date format "${rawDate}" (expected YYYY-MM-DD).`);
      continue;
    }

    const normalizedDate = `${dateParts.year}-${String(dateParts.month).padStart(2, '0')}-${String(
      dateParts.day
    ).padStart(2, '0')}`;
    const monthKey = `${dateParts.year}-${String(dateParts.month).padStart(2, '0')}`;
    const monthLabel = `${MONTH_SHORT[dateParts.month - 1]} ${dateParts.year}`;
    const weekInfo = getMondayWeekInfo(dateParts.year, dateParts.month, dateParts.day);

    records.push({
      id: `${orderNumber}-${i}`,
      orderNumber,
      product,
      price,
      date: normalizedDate,
      paymentMethod,
      monthKey,
      monthLabel,
      weekKey: weekInfo.weekKey,
      weekLabel: weekInfo.weekLabel,
      dayOfWeek: weekInfo.dayOfWeek,
      dayName: weekInfo.dayName,
      priceTier: getPriceTier(price),
    });
  }

  return { records, errors };
}

export async function loadDefaultSalesDataset(): Promise<SaleRecord[]> {
  const response = await fetch(DEFAULT_DATASET_PATH);
  if (!response.ok) {
    throw new Error(`Failed to load sales dataset (${response.status}).`);
  }
  const csvText = await response.text();
  const { records } = parseSalesCsv(csvText);
  if (records.length === 0) {
    throw new Error('The sales dataset file could not be parsed.');
  }
  return records;
}

export function serializeRecordsToCsv(records: SaleRecord[]): string {
  const header = 'Order Number,Product,Price,Date,Payment Method';
  const escapeField = (value: string) => {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };
  const rows = records.map((r) =>
    [
      escapeField(r.orderNumber),
      escapeField(r.product),
      `$${r.price.toFixed(2)}`,
      r.date,
      escapeField(r.paymentMethod),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
