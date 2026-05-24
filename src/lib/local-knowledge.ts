import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export interface KnowledgeInputDocument {
  raw_data: string;
}

export interface KnowledgeChunk {
  content: string;
  score: number;
  doc_id: string;
  dataset: string;
}

interface StoredKnowledgeChunk {
  id: string;
  dataset: string;
  content: string;
  createdAt: string;
}

interface KnowledgeStore {
  version: 1;
  chunks: StoredKnowledgeChunk[];
}

const STORE_PATH = path.join(process.cwd(), "data", "knowledge-store.json");

function emptyStore(): KnowledgeStore {
  return { version: 1, chunks: [] };
}

export function gameNameToDataset(name: string): string {
  return `game_rules_${name.replace(/[^a-zA-Z0-9\u4e00-\u9fff]/g, "_")}`;
}

async function readStore(): Promise<KnowledgeStore> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as KnowledgeStore;
    if (!Array.isArray(parsed.chunks)) return emptyStore();
    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return emptyStore();
    }

    throw error;
  }
}

async function writeStore(store: KnowledgeStore): Promise<void> {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
}

function splitText(content: string, maxChars: number): string[] {
  const text = content.trim();
  if (!text) return [];
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += maxChars) {
    chunks.push(text.slice(i, i + maxChars).trim());
  }
  return chunks.filter(Boolean);
}

export async function addKnowledgeDocuments(
  documents: KnowledgeInputDocument[],
  dataset: string,
  options: { maxChars?: number } = {}
): Promise<{ code: number; msg: string; doc_ids: string[] }> {
  const store = await readStore();
  const docIds: string[] = [];
  const maxChars = options.maxChars || 1800;

  for (const document of documents) {
    for (const content of splitText(document.raw_data, maxChars)) {
      const id = randomUUID();
      docIds.push(id);
      store.chunks.push({
        id,
        dataset,
        content,
        createdAt: new Date().toISOString(),
      });
    }
  }

  await writeStore(store);

  return { code: 0, msg: "ok", doc_ids: docIds };
}

function tokenize(value: string): string[] {
  const lower = value.toLowerCase();
  const asciiWords = lower.match(/[a-z0-9][a-z0-9_-]*/g) || [];
  const cjkChars = lower.match(/[\u3400-\u9fff]/g) || [];
  const cjkBigrams: string[] = [];

  for (let i = 0; i < cjkChars.length - 1; i += 1) {
    cjkBigrams.push(`${cjkChars[i]}${cjkChars[i + 1]}`);
  }

  return Array.from(
    new Set([
      ...asciiWords.filter((word) => word.length > 1),
      ...cjkBigrams,
      ...cjkChars.filter((char) => /\S/.test(char)),
    ])
  );
}

function scoreChunk(query: string, content: string): number {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedContent = content.toLowerCase();
  if (!normalizedQuery) return 0;

  const tokens = tokenize(normalizedQuery);
  if (tokens.length === 0) return 0;

  let matchedWeight = 0;
  let totalWeight = 0;

  for (const token of tokens) {
    const weight = token.length > 1 ? 2 : 0.5;
    totalWeight += weight;
    if (normalizedContent.includes(token)) {
      matchedWeight += weight;
    }
  }

  const phraseBonus = normalizedContent.includes(normalizedQuery) ? 0.25 : 0;
  return Math.min(1, matchedWeight / Math.max(totalWeight, 1) + phraseBonus);
}

export async function searchKnowledge(
  query: string,
  datasets?: string[],
  topK: number = 5,
  minScore: number = 0
): Promise<{ code: number; msg: string; chunks: KnowledgeChunk[] }> {
  const store = await readStore();
  const datasetSet = datasets?.length ? new Set(datasets) : null;

  const chunks = store.chunks
    .filter((chunk) => !datasetSet || datasetSet.has(chunk.dataset))
    .map((chunk) => ({
      content: chunk.content,
      score: scoreChunk(query, chunk.content),
      doc_id: chunk.id,
      dataset: chunk.dataset,
    }))
    .filter((chunk) => chunk.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return { code: 0, msg: "ok", chunks };
}
