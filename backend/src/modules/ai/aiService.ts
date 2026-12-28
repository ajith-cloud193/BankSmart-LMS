import { env } from '../../config/env';

export interface CourseSourceChunk {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  moduleTitle: string;
  lessonTitle: string;
  content: string;
}

export interface AssistantResult {
  answer: string;
  sources: Array<{ courseCode: string; courseTitle: string; module: string; title: string; snippet: string }>;
  provider: string;
  disclaimer: string;
}

export interface DraftQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceRef: string;
}

const SAFETY_DISCLAIMER =
  'Educational demo guidance only. BankSmart AI never makes real KYC, AML, fraud, lending, or financial decisions and only references authorized LMS curriculum.';

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'that', 'this', 'from', 'what', 'when', 'how', 'are', 'you', 'can', 'does', 'about', 'into'].includes(w));
}

function rankChunks(query: string, chunks: CourseSourceChunk[], limit = 3) {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return chunks.slice(0, limit).map((c) => ({ chunk: c, score: 1 }));

  return chunks
    .map((chunk) => {
      const haystack = `${chunk.courseCode} ${chunk.courseTitle} ${chunk.moduleTitle} ${chunk.lessonTitle} ${chunk.content}`.toLowerCase();
      let score = 0;
      for (const tok of qTokens) {
        if (haystack.includes(tok)) score += 2;
        if (chunk.lessonTitle.toLowerCase().includes(tok) || chunk.courseTitle.toLowerCase().includes(tok)) score += 3;
      }
      return { chunk, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function cleanExcerpt(text: string, maxLen = 280): string {
  const plain = text
    .replace(/#+\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/>\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen).trim()}...` : plain;
}

async function callOpenAIIfConfigured(systemPrompt: string, userPrompt: string): Promise<string | null> {
  if (env.AI_PROVIDER !== 'openai' || !env.OPENAI_API_KEY) {
    return null;
  }
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as any;
    return data?.choices?.[0]?.message?.content ?? null;
  } catch {
    return null;
  }
}

export async function generateGroundedAnswer(
  question: string,
  authorizedChunks: CourseSourceChunk[]
): Promise<AssistantResult> {
  const lower = question.toLowerCase();

  // Guardrail against real banking/financial decision requests
  const restrictedDecisionTerms = ['approve this loan', 'approve kyc', 'reject kyc', 'file sar for customer', 'freeze account', 'is this customer fraud', 'real transaction'];
  if (restrictedDecisionTerms.some((t) => lower.includes(t))) {
    return {
      answer:
        'I cannot make or recommend real KYC, AML, fraud, lending, or customer account decisions. BankSmart AI is strictly an educational learning assistant grounded in approved training modules. Please escalate any real banking case to an authorized compliance or credit officer.',
      sources: [],
      provider: 'demo-guardrail',
      disclaimer: SAFETY_DISCLAIMER,
    };
  }

  const ranked = rankChunks(question, authorizedChunks, 3);
  if (ranked.length === 0) {
    return {
      answer:
        'I could not find a matching answer in your currently authorized BankSmart LMS course materials. To avoid inventing banking policies, please ask about topics covered in your enrolled courses (such as KYC due diligence, AML laundering stages, dual-custody controls, phishing defense, data privacy, loans/deposits, or customer service).',
      sources: [],
      provider: 'demo',
      disclaimer: SAFETY_DISCLAIMER,
    };
  }

  const sources = ranked.map(({ chunk }) => ({
    courseCode: chunk.courseCode,
    courseTitle: chunk.courseTitle,
    module: chunk.moduleTitle,
    title: chunk.lessonTitle,
    snippet: cleanExcerpt(chunk.content, 200),
  }));

  const contextText = ranked
    .map(
      (r, idx) =>
        `[Source ${idx + 1}: ${r.chunk.courseCode} - ${r.chunk.lessonTitle}]\n${r.chunk.content}`
    )
    .join('\n\n');

  const llmResponse = await callOpenAIIfConfigured(
    `You are BankSmart LMS AI Learning Assistant. Answer ONLY using the provided authorized course materials. Do NOT invent banking policies. Cite sources like [Source 1]. Never make real KYC/AML/fraud/lending decisions.`,
    `Authorized Materials:\n${contextText}\n\nLearner Question: ${question}`
  );

  if (llmResponse) {
    return {
      answer: llmResponse,
      sources,
      provider: 'openai',
      disclaimer: SAFETY_DISCLAIMER,
    };
  }

  // Grounded Demo Mode synthesis directly from matched course chunks
  const bullets = ranked
    .map(
      (r, i) =>
        `**${i + 1}. From ${r.chunk.courseCode} — ${r.chunk.lessonTitle}:**\n${cleanExcerpt(r.chunk.content, 360)}`
    )
    .join('\n\n');

  return {
    answer: `Based strictly on your authorized learning materials, here is what your approved curriculum covers:\n\n${bullets}\n\n*If you need deeper policy interpretation for a live case, please consult your Trainer or Compliance Officer.*`,
    sources,
    provider: 'demo',
    disclaimer: SAFETY_DISCLAIMER,
  };
}

export async function generateDraftQuizQuestions(
  courseCode: string,
  courseTitle: string,
  chunks: CourseSourceChunk[],
  count = 3
): Promise<{ questions: DraftQuestion[]; provider: string }> {
  const safeCount = Math.min(Math.max(count, 1), 6);

  if (env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY) {
    const context = chunks.map((c) => `${c.lessonTitle}: ${cleanExcerpt(c.content, 400)}`).join('\n');
    const llmRaw = await callOpenAIIfConfigured(
      'Return ONLY a valid JSON array of multiple-choice questions with keys: prompt, options (4 strings), correctIndex (0-3), explanation, sourceRef. Base questions strictly on the provided material.',
      `Course: ${courseCode} - ${courseTitle}\nGenerate ${safeCount} questions.\nMaterials:\n${context}`
    );
    if (llmRaw) {
      try {
        const jsonMatch = llmRaw.match(/\[[\s\S]*\]/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : llmRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return { questions: parsed.slice(0, safeCount), provider: 'openai' };
        }
      } catch {
        // Fallback smoothly to deterministic grounded draft generator
      }
    }
  }

  // Deterministic, grounded demo-mode MCQ generator derived from actual course lessons
  const pool: DraftQuestion[] = [];
  for (const ch of chunks) {
    const ref = `${courseCode} · ${ch.moduleTitle} · ${ch.lessonTitle}`;
    const snippet = cleanExcerpt(ch.content, 110);
    pool.push({
      prompt: `[AI Draft] According to "${ch.lessonTitle}", which principle best summarizes the approved guidance for ${courseTitle}?`,
      options: [
        `Bypass documented controls to save processing time`,
        snippet.length > 15 ? `Follow the approved standard: "${snippet}"` : `Follow documented bank controls and escalate exceptions appropriately`,
        `Share sensitive records in unapproved personal channels`,
        `Rely on unverified assumptions without documentation`,
      ],
      correctIndex: 1,
      explanation: `Grounded directly in ${ch.lessonTitle}. Trainers should review wording before approving.`,
      sourceRef: ref,
    });
    pool.push({
      prompt: `[AI Draft] When handling an exception or unusual scenario discussed in "${ch.lessonTitle}", what is the recommended next step?`,
      options: [
        `Document factual details and escalate through official internal compliance or supervisory channels`,
        `Ignore the exception until next year's audit`,
        `Delete the record to prevent review`,
        `Ask an external unverified party to decide`,
      ],
      correctIndex: 0,
      explanation: `Safe banking governance requires transparent documentation and escalation via authorized channels.`,
      sourceRef: ref,
    });
  }

  if (pool.length === 0) {
    pool.push({
      prompt: `[AI Draft] Which statement best reflects compliance discipline for ${courseTitle}?`,
      options: [
        'Follow documented procedures and complete mandatory assessments on time',
        'Skip required review steps when busy',
        'Delegate approvals using shared passwords',
        'Rely solely on informal verbal notes',
      ],
      correctIndex: 0,
      explanation: 'Standard compliance practice emphasizes documented procedures and verified training completion.',
      sourceRef: `${courseCode} · Course Overview`,
    });
  }

  return {
    questions: pool.slice(0, safeCount),
    provider: 'demo',
  };
}
