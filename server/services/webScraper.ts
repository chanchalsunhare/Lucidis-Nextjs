import { db } from '../db';
import { knowledgeSources, knowledgeChunks, crawlJobs } from '../../shared/schema';
import { eq, and, lte, isNull, or } from 'drizzle-orm';

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;

interface CrawlResult {
  success: boolean;
  content?: string;
  title?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

function extractTextFromHtml(html: string): { text: string; title: string } {
  let title = '';
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) {
    title = titleMatch[1].trim();
  }

  let text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  return { text, title };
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
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }

  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: text.slice(0, 8000),
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI API error: ${error}`);
  }

  const data = await response.json();
  return data.data[0].embedding;
}

export async function crawlUrl(url: string): Promise<CrawlResult> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LucidisBot/1.0; +https://lucidis.ai)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return {
        success: false,
        error: `Unsupported content type: ${contentType}`,
      };
    }

    const html = await response.text();
    const { text, title } = extractTextFromHtml(html);

    if (text.length < 100) {
      return {
        success: false,
        error: 'Page has insufficient content',
      };
    }

    return {
      success: true,
      content: text,
      title: title || new URL(url).hostname,
      metadata: {
        url,
        contentLength: text.length,
        crawledAt: new Date().toISOString(),
      },
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Unknown error occurred',
    };
  }
}

export async function createSourceFromUrl(
  workspaceId: string,
  url: string,
  name?: string,
  schedule: string = 'none'
): Promise<{ sourceId: string; jobId: string }> {
  const [source] = await db.insert(knowledgeSources).values({
    workspaceId,
    type: 'url',
    name: name || new URL(url).hostname,
    sourceUrl: url,
    status: 'pending',
    crawlStatus: 'pending',
    crawlSchedule: schedule,
    nextCrawlAt: calculateNextCrawl(schedule),
  }).returning();

  const [job] = await db.insert(crawlJobs).values({
    sourceId: source.id,
    workspaceId,
    jobType: 'initial_crawl',
    status: 'pending',
  }).returning();

  processCrawlJob(job.id, source.id, workspaceId, url).catch(err => {
    console.error('Background crawl job failed:', err);
  });

  return { sourceId: source.id, jobId: job.id };
}

function calculateNextCrawl(schedule: string): Date | null {
  if (schedule === 'none') return null;
  
  const now = new Date();
  switch (schedule) {
    case 'hourly':
      return new Date(now.getTime() + 60 * 60 * 1000);
    case 'daily':
      return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    case 'weekly':
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    case 'monthly':
      return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    default:
      return null;
  }
}

async function processCrawlJob(
  jobId: string,
  sourceId: string,
  workspaceId: string,
  url: string
): Promise<void> {
  await db.update(crawlJobs)
    .set({ status: 'processing', startedAt: new Date() })
    .where(eq(crawlJobs.id, jobId));

  await db.update(knowledgeSources)
    .set({ crawlStatus: 'crawling' })
    .where(eq(knowledgeSources.id, sourceId));

  try {
    const result = await crawlUrl(url);

    if (!result.success || !result.content) {
      await db.update(crawlJobs)
        .set({ 
          status: 'failed', 
          error: result.error,
          completedAt: new Date(),
        })
        .where(eq(crawlJobs.id, jobId));

      await db.update(knowledgeSources)
        .set({ 
          crawlStatus: 'failed',
          crawlError: result.error,
          status: 'failed',
        })
        .where(eq(knowledgeSources.id, sourceId));
      return;
    }

    await db.delete(knowledgeChunks)
      .where(eq(knowledgeChunks.sourceId, sourceId));

    const chunks = chunkText(result.content);
    let chunksCreated = 0;

    for (const chunkContent of chunks) {
      try {
        const embedding = await generateEmbedding(chunkContent);
        await db.insert(knowledgeChunks).values({
          sourceId,
          workspaceId,
          content: chunkContent,
          embedding,
          metadata: { url, type: 'url' },
        });
        chunksCreated++;
      } catch (err) {
        console.error('Failed to create chunk:', err);
      }
    }

    const schedule = (await db.select().from(knowledgeSources).where(eq(knowledgeSources.id, sourceId)))[0]?.crawlSchedule || 'none';

    await db.update(crawlJobs)
      .set({ 
        status: 'completed',
        pagesProcessed: 1,
        chunksCreated,
        completedAt: new Date(),
      })
      .where(eq(crawlJobs.id, jobId));

    await db.update(knowledgeSources)
      .set({ 
        crawlStatus: 'completed',
        status: 'indexed',
        fullContent: result.content,
        detail: result.content.slice(0, 500),
        name: result.title || new URL(url).hostname,
        lastCrawledAt: new Date(),
        lastIndexed: new Date(),
        nextCrawlAt: calculateNextCrawl(schedule),
        chunkCount: chunksCreated,
        crawlError: null,
        updatedAt: new Date(),
      })
      .where(eq(knowledgeSources.id, sourceId));

  } catch (error: any) {
    await db.update(crawlJobs)
      .set({ 
        status: 'failed',
        error: error.message,
        completedAt: new Date(),
      })
      .where(eq(crawlJobs.id, jobId));

    await db.update(knowledgeSources)
      .set({ 
        crawlStatus: 'failed',
        crawlError: error.message,
        status: 'failed',
      })
      .where(eq(knowledgeSources.id, sourceId));
  }
}

export async function recrawlSource(sourceId: string, workspaceId: string): Promise<{ jobId: string }> {
  const [source] = await db.select()
    .from(knowledgeSources)
    .where(and(
      eq(knowledgeSources.id, sourceId),
      eq(knowledgeSources.workspaceId, workspaceId)
    ));

  if (!source) {
    throw new Error('Knowledge source not found');
  }

  if (!source.sourceUrl) {
    throw new Error('Source does not have a URL to crawl');
  }

  const [job] = await db.insert(crawlJobs).values({
    sourceId,
    workspaceId,
    jobType: 'recrawl',
    status: 'pending',
  }).returning();

  processCrawlJob(job.id, sourceId, workspaceId, source.sourceUrl).catch(err => {
    console.error('Recrawl job failed:', err);
  });

  return { jobId: job.id };
}

export async function updateSourceSchedule(
  sourceId: string,
  workspaceId: string,
  schedule: string
): Promise<void> {
  await db.update(knowledgeSources)
    .set({
      crawlSchedule: schedule,
      nextCrawlAt: calculateNextCrawl(schedule),
      updatedAt: new Date(),
    })
    .where(and(
      eq(knowledgeSources.id, sourceId),
      eq(knowledgeSources.workspaceId, workspaceId)
    ));
}

export async function getCrawlJobs(
  sourceId: string,
  workspaceId: string,
  limit: number = 10
): Promise<any[]> {
  return db.select()
    .from(crawlJobs)
    .where(and(
      eq(crawlJobs.sourceId, sourceId),
      eq(crawlJobs.workspaceId, workspaceId)
    ))
    .orderBy(crawlJobs.createdAt)
    .limit(limit);
}

export async function processScheduledCrawls(): Promise<number> {
  const now = new Date();
  
  const dueSources = await db.select()
    .from(knowledgeSources)
    .where(and(
      lte(knowledgeSources.nextCrawlAt, now),
      or(
        eq(knowledgeSources.crawlStatus, 'completed'),
        isNull(knowledgeSources.crawlStatus)
      )
    ));

  let processed = 0;

  for (const source of dueSources) {
    if (!source.sourceUrl) continue;

    try {
      await recrawlSource(source.id, source.workspaceId);
      processed++;
    } catch (err) {
      console.error(`Failed to process scheduled crawl for source ${source.id}:`, err);
    }
  }

  return processed;
}

let schedulerInterval: NodeJS.Timeout | null = null;

export function startCrawlScheduler(intervalMs: number = 60000): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
  }

  schedulerInterval = setInterval(async () => {
    try {
      const count = await processScheduledCrawls();
      if (count > 0) {
        console.log(`Processed ${count} scheduled crawls`);
      }
    } catch (err) {
      console.error('Crawl scheduler error:', err);
    }
  }, intervalMs);

  console.log('Crawl scheduler started');
}

export function stopCrawlScheduler(): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('Crawl scheduler stopped');
  }
}

export const webScraperService = {
  crawlUrl,
  createSourceFromUrl,
  recrawlSource,
  updateSourceSchedule,
  getCrawlJobs,
  processScheduledCrawls,
  startCrawlScheduler,
  stopCrawlScheduler,
};
