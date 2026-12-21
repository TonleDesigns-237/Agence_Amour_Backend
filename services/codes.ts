import Counter from "../models/Counter";

export const SALESPERSON_CODE_PATTERN = /^AMOR-\d{4,}$/;
export const CUSTOMER_CODE_PATTERN = /^AMOR-\d{4,}-\d{4,}$/;

export function formatSegment(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid code sequence: ${value}`);
  }
  return String(value).padStart(4, "0");
}

async function nextSequence(name: "salesperson" | "customer"): Promise<number> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const counter = await Counter.findOneAndUpdate(
        { _id: name },
        { $inc: { seq: 1 } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      if (!counter) throw new Error(`Counter not found: ${name}`);
      return counter.seq - 1;
    } catch (error) {
      const code = (error as { code?: number })?.code;
      if (code !== 11000 || attempt === 4) throw error;
    }
  }
  throw new Error(`Could not allocate ${name} sequence.`);
}

export async function nextSalespersonCode(): Promise<string> {
  return `AMOR-${formatSegment(await nextSequence("salesperson"))}`;
}

export async function nextCustomerCode(salespersonCode: string): Promise<string> {
  if (!SALESPERSON_CODE_PATTERN.test(salespersonCode)) {
    throw new Error(`Invalid salesperson code: ${salespersonCode}`);
  }
  return `${salespersonCode}-${formatSegment(await nextSequence("customer"))}`;
}
