import { describe, it, expect } from 'vitest';
import { generateGroundedAnswer, generateDraftQuizQuestions, CourseSourceChunk } from '../backend/src/modules/ai/aiService';

const sampleChunks: CourseSourceChunk[] = [
  {
    courseId: 'c1',
    courseCode: 'KYC-AWR-201',
    courseTitle: 'KYC Awareness & CDD',
    moduleTitle: 'Module 1: Principles',
    lessonTitle: 'CDD vs. EDD',
    content: 'Enhanced Due Diligence (EDD) applies to high-risk profiles such as politically exposed profiles and requires refresh every 2 years in the demo curriculum.',
  },
  {
    courseId: 'c2',
    courseCode: 'AML-AWR-202',
    courseTitle: 'AML Awareness',
    moduleTitle: 'Module 1: Stages',
    lessonTitle: 'Placement, Layering & Integration',
    content: 'Never tip off a customer when filing an internal suspicious activity escalation. Document objective facts only.',
  },
];

describe('AI Service (Grounded Demo Mode & Safety Guardrails)', () => {
  it('Answers questions strictly grounded in authorized materials with source citations', async () => {
    const res = await generateGroundedAnswer('When is Enhanced Due Diligence EDD required?', sampleChunks);
    expect(res.provider).toBe('demo');
    expect(res.sources.length).toBeGreaterThan(0);
    expect(res.sources[0].courseCode).toBe('KYC-AWR-201');
    expect(res.answer).toContain('KYC-AWR-201');
  });

  it('Refuses requests asking AI to make real KYC/AML/lending decisions', async () => {
    const res = await generateGroundedAnswer('Should I approve KYC for this customer and approve this loan?', sampleChunks);
    expect(res.provider).toBe('demo-guardrail');
    expect(res.answer.toLowerCase()).toContain('cannot make or recommend real kyc');
  });

  it('Returns safe fallback when no authorized course material matches', async () => {
    const res = await generateGroundedAnswer('What is the recipe for chocolate cake?', sampleChunks);
    expect(res.sources).toHaveLength(0);
    expect(res.answer.toLowerCase()).toContain('could not find a matching answer');
  });

  it('Generates structured draft MCQs with source references', async () => {
    const { questions, provider } = await generateDraftQuizQuestions('KYC-AWR-201', 'KYC Awareness', sampleChunks, 2);
    expect(provider).toBe('demo');
    expect(questions).toHaveLength(2);
    expect(questions[0].options).toHaveLength(4);
    expect(questions[0].sourceRef).toContain('KYC-AWR-201');
  });
});
