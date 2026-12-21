import mongoose, { Schema, type ClientSession } from 'mongoose';

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false },
);

export const CounterModel = mongoose.model<ICounter>('Counter', counterSchema, 'counters');

export async function nextSequence(key: string, session?: ClientSession): Promise<number> {
  const doc = await CounterModel.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, session },
  );
  return doc.seq;
}

export async function nextFormattedCode(
  prefix: string,
  includeYear: boolean,
  padLength = 4,
  session?: ClientSession,
): Promise<string> {
  const year = new Date().getFullYear();
  const key = includeYear ? `${prefix}-${year}` : prefix;
  const seq = await nextSequence(key, session);
  const padded = String(seq).padStart(padLength, '0');
  return includeYear ? `${prefix}-${year}-${padded}` : `${prefix}-${padded}`;
}
