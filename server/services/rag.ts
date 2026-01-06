import OpenAI from 'openai';
import { db } from '../db';
import { knowledgeSources, knowledgeChunks, messages, conversations } from '../../shared/schema';
import { eq, and, desc, sql } from 'drizzle-orm';
import { cosineDistance } from 'drizzle-orm';

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const EMBEDDING_MODEL = 'text-embedding-3-small';
const CHAT_MODEL = 'gpt-5';
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;

let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openai) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }
    openai = new OpenAI({ apiKey });
  }
  return openai;
}

export interface KnowledgeDocument {
  id: string;
  name: string;
  type: 'document' | 'url' | 'faq' | 'policy';
  content: string;
  workspaceId: string;
}

export interface SearchResult {
  chunkId: string;
  sourceId: string;
  sourceName: string;
  content: string;
  similarity: number;
}

export interface RAGResponse {
  answer: string;
  sources: Array<{
    sourceId: string;
    sourceName: string;
    excerpt: string;
  }>;
  confidence: number;
}

function chunkText(text: string, chunkSize: number = CHUNK_SIZE, overlap: number = CHUNK_OVERLAP): string[] {
  const chunks: string[] = [];
  let start = 0;
  
  while (start < text.length) {
    let end = start + chunkSize;
    
    if (end < text.length) {
      const lastPeriod = text.lastIndexOf('.', end);
      const lastNewline = text.lastIndexOf('\n', end);
      const breakPoint = Math.max(lastPeriod, lastNewline);
      if (breakPoint > start + chunkSize / 2) {
        end = breakPoint + 1;
      }
    }
    
    chunks.push(text.slice(start, end).trim());
    start = end - overlap;
    
    if (start >= text.length - overlap) break;
  }
  
  return chunks.filter(chunk => chunk.length > 50);
}

async function generateEmbedding(text: string): Promise<number[]> {
  const client = getOpenAIClient();
  
  const response = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text.slice(0, 8000),
  });
  
  return response.data[0].embedding;
}

export async function ingestDocument(doc: KnowledgeDocument): Promise<{ sourceId: string; chunkCount: number }> {
  const [source] = await db.insert(knowledgeSources).values({
    workspaceId: doc.workspaceId,
    type: doc.type,
    name: doc.name,
    detail: doc.content.slice(0, 500),
    status: 'processing',
  }).returning();
  
  try {
    const chunks = chunkText(doc.content);
    
    for (const chunkContent of chunks) {
      const embedding = await generateEmbedding(chunkContent);
      
      await db.insert(knowledgeChunks).values({
        sourceId: source.id,
        workspaceId: doc.workspaceId,
        content: chunkContent,
        embedding: embedding,
        metadata: { type: doc.type },
      });
    }
    
    await db.update(knowledgeSources)
      .set({ 
        status: 'indexed',
        lastIndexed: new Date(),
      })
      .where(eq(knowledgeSources.id, source.id));
    
    return { sourceId: source.id, chunkCount: chunks.length };
  } catch (error) {
    await db.update(knowledgeSources)
      .set({ status: 'failed' })
      .where(eq(knowledgeSources.id, source.id));
    throw error;
  }
}

export async function searchKnowledge(
  workspaceId: string, 
  query: string, 
  topK: number = 5
): Promise<SearchResult[]> {
  const queryEmbedding = await generateEmbedding(query);
  
  const sources = await db.select()
    .from(knowledgeSources)
    .where(and(
      eq(knowledgeSources.workspaceId, workspaceId),
      eq(knowledgeSources.status, 'indexed')
    ));
  
  if (sources.length === 0) {
    return [];
  }
  
  const sourceMap = new Map(sources.map(s => [s.id, s.name]));
  
  const similarity = sql<number>`1 - (${cosineDistance(knowledgeChunks.embedding, queryEmbedding)})`;
  
  const results = await db
    .select({
      id: knowledgeChunks.id,
      sourceId: knowledgeChunks.sourceId,
      content: knowledgeChunks.content,
      similarity,
    })
    .from(knowledgeChunks)
    .where(eq(knowledgeChunks.workspaceId, workspaceId))
    .orderBy(desc(similarity))
    .limit(topK);
  
  return results.map(r => ({
    chunkId: r.id,
    sourceId: r.sourceId,
    sourceName: sourceMap.get(r.sourceId) || 'Unknown',
    content: r.content,
    similarity: r.similarity || 0,
  }));
}

export async function generateRAGResponse(
  workspaceId: string,
  query: string,
  conversationId?: string,
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<RAGResponse> {
  const client = getOpenAIClient();
  
  const searchResults = await searchKnowledge(workspaceId, query, 5);
  
  const contextParts = searchResults
    .filter(r => r.similarity > 0.3)
    .map((r, i) => `[Source ${i + 1}: ${r.sourceName}]\n${r.content}`);
  
  const context = contextParts.length > 0 
    ? contextParts.join('\n\n---\n\n')
    : 'No relevant knowledge found in the knowledge base.';
  
  const systemPrompt = `You are a helpful government services AI assistant for Lucidis. Your role is to help citizens with their questions and requests.

IMPORTANT GUIDELINES:
- Be professional, empathetic, and helpful
- If you find relevant information in the knowledge base, use it to provide accurate answers
- Always cite your sources when using information from the knowledge base
- If you don't have enough information to answer accurately, say so and suggest next steps
- Never make up information or policies
- Keep responses clear and concise
- Provide step-by-step guidance when appropriate

KNOWLEDGE BASE CONTEXT:
${context}`;

  const chatMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemPrompt },
  ];
  
  if (conversationId) {
    const history = await getConversationContext(conversationId, workspaceId);
    chatMessages.push(...history.slice(-6));
  } else if (conversationHistory) {
    chatMessages.push(...conversationHistory.slice(-6));
  }
  
  chatMessages.push({ role: 'user', content: query });
  
  const response = await client.chat.completions.create({
    model: CHAT_MODEL,
    messages: chatMessages,
    max_completion_tokens: 1024,
  });
  
  const answer = response.choices[0].message.content || 'I apologize, but I was unable to generate a response.';
  
  const avgSimilarity = searchResults.length > 0 
    ? searchResults.reduce((sum, r) => sum + r.similarity, 0) / searchResults.length 
    : 0;
  
  return {
    answer,
    sources: searchResults.slice(0, 3).map(r => ({
      sourceId: r.sourceId,
      sourceName: r.sourceName,
      excerpt: r.content.slice(0, 200) + '...',
    })),
    confidence: Math.min(avgSimilarity * 1.5, 1),
  };
}

export async function getConversationContext(
  conversationId: string, 
  workspaceId: string
): Promise<Array<{ role: 'user' | 'assistant'; content: string }>> {
  const [conversation] = await db.select()
    .from(conversations)
    .where(and(
      eq(conversations.id, conversationId),
      eq(conversations.workspaceId, workspaceId)
    ));
  
  if (!conversation) {
    return [];
  }
  
  const recentMessages = await db.select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(10);
  
  return recentMessages
    .reverse()
    .map(msg => ({
      role: (msg.senderType === 'contact' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: msg.content || '',
    }));
}

export async function getKnowledgeSources(workspaceId: string) {
  return db.select()
    .from(knowledgeSources)
    .where(eq(knowledgeSources.workspaceId, workspaceId))
    .orderBy(desc(knowledgeSources.createdAt));
}

export async function deleteKnowledgeSource(sourceId: string, workspaceId: string) {
  const [source] = await db.select()
    .from(knowledgeSources)
    .where(and(
      eq(knowledgeSources.id, sourceId),
      eq(knowledgeSources.workspaceId, workspaceId)
    ));
  
  if (!source) {
    throw new Error('Knowledge source not found or access denied');
  }
  
  await db.delete(knowledgeChunks)
    .where(and(
      eq(knowledgeChunks.sourceId, sourceId),
      eq(knowledgeChunks.workspaceId, workspaceId)
    ));
  
  await db.delete(knowledgeSources)
    .where(and(
      eq(knowledgeSources.id, sourceId),
      eq(knowledgeSources.workspaceId, workspaceId)
    ));
  
  return { success: true };
}

export async function reindexSource(sourceId: string, workspaceId: string) {
  const [source] = await db.select()
    .from(knowledgeSources)
    .where(and(
      eq(knowledgeSources.id, sourceId),
      eq(knowledgeSources.workspaceId, workspaceId)
    ));
  
  if (!source) {
    throw new Error('Knowledge source not found or access denied');
  }
  
  await db.delete(knowledgeChunks)
    .where(and(
      eq(knowledgeChunks.sourceId, sourceId),
      eq(knowledgeChunks.workspaceId, workspaceId)
    ));
  
  await db.update(knowledgeSources)
    .set({ status: 'processing' })
    .where(and(
      eq(knowledgeSources.id, sourceId),
      eq(knowledgeSources.workspaceId, workspaceId)
    ));
  
  const chunks = chunkText(source.detail || '');
  
  for (const chunkContent of chunks) {
    const embedding = await generateEmbedding(chunkContent);
    
    await db.insert(knowledgeChunks).values({
      sourceId: source.id,
      workspaceId: workspaceId,
      content: chunkContent,
      embedding: embedding,
      metadata: { type: source.type },
    });
  }
  
  await db.update(knowledgeSources)
    .set({ 
      status: 'indexed',
      lastIndexed: new Date(),
    })
    .where(and(
      eq(knowledgeSources.id, sourceId),
      eq(knowledgeSources.workspaceId, workspaceId)
    ));
  
  return { success: true, chunkCount: chunks.length };
}

export const ragService = {
  ingestDocument,
  searchKnowledge,
  generateRAGResponse,
  getConversationContext,
  getKnowledgeSources,
  deleteKnowledgeSource,
  reindexSource,
};
