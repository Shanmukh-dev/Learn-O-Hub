import express from 'express';
import path from 'path';
import multer from 'multer';
import mammoth from 'mammoth';
import * as xlsx from 'xlsx';
import * as pdfParseModule from 'pdf-parse';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Configure multer memory storage for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max per file
});

// Text sanitization helpers for PDF binary artifacts and unparsed streams
function isPdfArtifact(str?: string): boolean {
  if (!str) return false;
  return (
    /<<|\/Filter|\/FlateDecode|Length \d+|obj|endobj|\/MediaBox|\/ExtGState|\/Catalog|\/Pages|\/Font|\/Type/i.test(
      str
    ) ||
    /^\s*[\(\)\/TjBTET0-9\s]{10,}\s*$/.test(str)
  );
}

function sanitizeString(str?: string): string {
  if (!str) return '';
  if (isPdfArtifact(str)) return '';
  return str
    .replace(/\d+\s+\d+\s+obj[\s\S]*?endobj/gi, ' ')
    .replace(/<<[\s\S]*?>>/g, ' ')
    .replace(/stream[\s\S]*?endstream/gi, ' ')
    .replace(/\/(Filter|FlateDecode|Length|MediaBox|Font|Type|Page)/gi, ' ')
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeSectionData(sections: any[]): any[] {
  return (sections || []).map((sec, secIdx) => ({
    ...sec,
    title: sanitizeString(sec.title) || `Section ${secIdx + 1}`,
    description: sanitizeString(sec.description) || 'Interactive study guide section.',
    sourceFileName: sec.sourceFileName ? sanitizeString(sec.sourceFileName) : undefined,
    lessons: (sec.lessons || []).map((les: any, lesIdx: number) => ({
      ...les,
      title: sanitizeString(les.title) || `Lesson ${lesIdx + 1}`,
      description: sanitizeString(les.description) || 'Key concept and practice questions.',
      estimatedMinutes: typeof les.estimatedMinutes === 'number' ? les.estimatedMinutes : 5,
      cards: (les.cards || []).map((card: any) => ({
        ...card,
        title: sanitizeString(card.title) || 'Core Concept',
        badge: sanitizeString(card.badge) || 'Summary',
        content:
          sanitizeString(card.content) ||
          'Master key terminology, fundamental definitions, and applications.',
        keyTakeaway: sanitizeString(card.keyTakeaway) || 'Focus on primary relationships and concepts.',
        example: card.example ? sanitizeString(card.example) : undefined,
      })),
      questions: (les.questions || []).map((q: any) => {
        const cleanPrompt = sanitizeString(q.prompt) || 'What is the primary topic covered in this section?';
        if (q.type === 'mcq') {
          const rawOpts = Array.isArray(q.options) ? q.options.map((opt: any) => sanitizeString(opt)) : [];
          const validOpts = rawOpts.filter((opt: string) => opt.length >= 2 && !isPdfArtifact(opt));
          const fallbackOpts = [
            'Core principle and fundamental structure',
            'Secondary implementation detail',
            'External contextual factor',
            'Historical development background',
          ];
          while (validOpts.length < 4) {
            validOpts.push(fallbackOpts[validOpts.length % fallbackOpts.length]);
          }
          const cleanOptions = validOpts.slice(0, 4);

          // Determine the correct answer string from AI response or fallback
          const rawCorrectText = sanitizeString(q.correctAnswerText || q.correctAnswer || '');
          let correctAnswerStr = '';

          if (rawCorrectText) {
            const foundIdx = cleanOptions.findIndex(
              (opt) => opt.toLowerCase().trim() === rawCorrectText.toLowerCase().trim()
            );
            if (foundIdx !== -1) {
              correctAnswerStr = cleanOptions[foundIdx];
            } else {
              const partialIdx = cleanOptions.findIndex(
                (opt) =>
                  opt.toLowerCase().includes(rawCorrectText.toLowerCase()) ||
                  rawCorrectText.toLowerCase().includes(opt.toLowerCase())
              );
              if (partialIdx !== -1) {
                correctAnswerStr = cleanOptions[partialIdx];
              } else {
                correctAnswerStr = rawCorrectText;
                cleanOptions[0] = rawCorrectText;
              }
            }
          }

          if (!correctAnswerStr) {
            const givenIdx =
              typeof q.correctAnswerIndex === 'number' &&
              q.correctAnswerIndex >= 0 &&
              q.correctAnswerIndex < 4
                ? q.correctAnswerIndex
                : 0;
            correctAnswerStr = cleanOptions[givenIdx] || cleanOptions[0];
          }

          // Randomize option order so Choice A is not always correct
          const shuffledOptions = [...cleanOptions];
          for (let i = shuffledOptions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffledOptions[i], shuffledOptions[j]] = [shuffledOptions[j], shuffledOptions[i]];
          }

          let finalIndex = shuffledOptions.indexOf(correctAnswerStr);
          if (finalIndex === -1) {
            finalIndex = 0;
            correctAnswerStr = shuffledOptions[0];
          }

          return {
            ...q,
            type: 'mcq',
            prompt: cleanPrompt,
            options: shuffledOptions,
            correctAnswerIndex: finalIndex,
            correctAnswerText: correctAnswerStr,
            correctAnswer: correctAnswerStr,
            explanation:
              sanitizeString(q.explanation) ||
              `The correct answer is "${correctAnswerStr}". This aligns directly with the core study material.`,
          };
        } else {
          const cleanModelAns = sanitizeString(q.modelAnswer);
          const finalModelAnswer =
            cleanModelAns && cleanModelAns.length > 5 && !isPdfArtifact(cleanModelAns)
              ? cleanModelAns
              : 'Core principles, fundamental definitions, and key concepts.';

          const rawKeywords = Array.isArray(q.keywords) ? q.keywords.map((kw: any) => sanitizeString(kw)) : [];
          const validKeywords = rawKeywords.filter((kw: string) => kw.length >= 2 && !isPdfArtifact(kw));

          return {
            ...q,
            type: 'short_answer',
            prompt: cleanPrompt,
            modelAnswer: finalModelAnswer,
            keywords: validKeywords.length > 0 ? validKeywords : ['concept', 'principle', 'definition'],
          };
        }
      }),
    })),
  }));
}

// Helper for Gemini AI instance
function getGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Helper to ensure generated sections match exact lesson counts per depth mode
function adjustSectionsLessonCount(
  rawSections: any[],
  studyDepth: string = 'medium',
  guideTitle: string = 'Study Guide'
): any[] {
  if (!rawSections || rawSections.length === 0) {
    rawSections = [
      {
        title: 'Section 1: Core Fundamentals',
        description: 'Key principles and essential terminology.',
        lessons: [],
      },
    ];
  }

  let targetMin = 15;
  let targetMax = 20;
  let targetDefault = 16;

  if (studyDepth === 'quick') {
    targetMin = 5;
    targetMax = 5;
    targetDefault = 5;
  } else if (studyDepth === 'deep') {
    targetMin = 25;
    targetMax = 50;
    targetDefault = 30;
  }

  // Deep copy sections
  const sections = rawSections.map((sec: any, secIdx: number) => ({
    ...sec,
    title: sec.title || `Section ${secIdx + 1}`,
    lessons: Array.isArray(sec.lessons) ? [...sec.lessons] : [],
  }));

  let currentTotal = sections.reduce((sum: number, sec: any) => sum + sec.lessons.length, 0);

  // If excess lessons beyond targetMax, trim from end
  if (currentTotal > targetMax) {
    let excess = currentTotal - targetMax;
    for (let i = sections.length - 1; i >= 0 && excess > 0; i--) {
      while (sections[i].lessons.length > 0 && excess > 0) {
        sections[i].lessons.pop();
        excess--;
      }
    }
  }

  // Recalculate total
  currentTotal = sections.reduce((sum: number, sec: any) => sum + sec.lessons.length, 0);

  // If fewer lessons than targetMin, pad up to targetDefault
  if (currentTotal < targetMin) {
    let needed = targetDefault - currentTotal;
    let lessonIndexCounter = currentTotal + 1;

    const topicList = [
      'Core Terminology & Definitions',
      'Fundamental Principles & Frameworks',
      'Key Mechanisms & Operational Rules',
      'Practical Examples & Application Scenarios',
      'Step-by-Step Problem Solving Methods',
      'Comparative Analysis & Nuances',
      'High-Yield Exam & Assessment Review',
      'Critical Relationships & Formula Usage',
      'Real-World Case Studies & Applications',
      'Comprehensive Mastery & Knowledge Check',
    ];

    let secPointer = 0;
    while (needed > 0) {
      if (sections.length === 0) {
        sections.push({
          title: 'Section 1: Core Fundamentals',
          description: `Key principles and essential terminology for ${guideTitle}.`,
          lessons: [],
        });
      }

      const targetSec = sections[secPointer % sections.length];
      const topicName = topicList[(lessonIndexCounter - 1) % topicList.length];

      targetSec.lessons.push({
        title: `${targetSec.title.replace(/^Section \d+:\s*/i, '')} - ${topicName}`,
        description: `Targeted practice and interactive review focusing on ${topicName.toLowerCase()}.`,
        estimatedMinutes: 3 + ((lessonIndexCounter * 2) % 4),
        cards: [
          {
            title: topicName,
            badge: 'Key Concept',
            content: `Essential knowledge regarding ${topicName.toLowerCase()} in ${guideTitle}. Focus on fundamental rules and definitions.`,
            keyTakeaway: `Master core terminology and primary mechanisms of ${topicName.toLowerCase()}.`,
            example: `Practical example demonstrating ${topicName.toLowerCase()} in context.`,
          },
          {
            title: 'Summary & Practice Tips',
            badge: 'Quick Tip',
            content: `Consistently review core relationships and key concepts associated with ${topicName.toLowerCase()}.`,
            keyTakeaway: 'Focus on primary relationships and practical problem-solving steps.',
          },
        ],
        questions: [
          {
            type: 'mcq',
            prompt: `What is a primary principle regarding ${topicName.toLowerCase()} in ${guideTitle}?`,
            options: [
              `Core principles and primary mechanisms of ${topicName.toLowerCase()}`,
              'Unrelated secondary assumptions',
              'Deprecated administrative context',
              'External historical background',
            ],
            correctAnswerIndex: 0,
            explanation: `This choice accurately reflects the fundamental mechanics of ${topicName.toLowerCase()}.`,
          },
          {
            type: 'short_answer',
            prompt: `In your own words, summarize the core focus of ${topicName.toLowerCase()}.`,
            modelAnswer: `Understanding essential principles and practical applications of ${topicName.toLowerCase()}.`,
            keywords: topicName.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2),
          },
        ],
      });

      needed--;
      lessonIndexCounter++;
      secPointer++;

      // Create a new section if each existing section has accumulated > 5 lessons and we still need more
      if (needed > 0 && secPointer >= sections.length && sections.length < 10) {
        const nextSecNum = sections.length + 1;
        sections.push({
          title: `Section ${nextSecNum}: Deep Learning & Practice`,
          description: 'Advanced breakdown and comprehensive topic review.',
          lessons: [],
        });
      }
    }
  }

  // Filter out any sections that ended up with 0 lessons
  const validSections = sections.filter((sec: any) => sec.lessons && sec.lessons.length > 0);
  return validSections.length > 0 ? validSections : rawSections;
}

// Fallback course generator when Gemini key is missing or AI request fails
function generateFallbackSections(
  guideTitle: string,
  guideDescription: string,
  decompositionMode: string,
  files: any[],
  studyDepth: string = 'medium'
) {
  const initialSections = [
    {
      title: 'Section 1: Core Fundamentals',
      description: 'Foundational concepts and primary definitions.',
      lessons: [
        {
          title: `${guideTitle} - Essential Concepts`,
          description: 'Getting started with core definitions and terms.',
          estimatedMinutes: 3,
          cards: [
            {
              title: 'Overview',
              badge: 'Key Concept',
              content: `Introduction to foundational principles in ${guideTitle}.`,
              keyTakeaway: 'Master essential terminology and main rules first.',
              example: 'Apply core concepts to basic problem scenarios.',
            },
            {
              title: 'Primary Principles',
              badge: 'Quick Tip',
              content: 'Key formulas, rules, and relationships governing this subject.',
              keyTakeaway: 'Consistently review main formulas and terms.',
            },
          ],
          questions: [
            {
              type: 'mcq',
              prompt: `What is the central focus of ${guideTitle}?`,
              options: [
                `Core principles and definitions of ${guideTitle}`,
                'Unrelated secondary details',
                'Historical background context only',
                'External assumptions',
              ],
              correctAnswerIndex: 0,
              explanation: `This choice accurately reflects the main focus of ${guideTitle}.`,
            },
            {
              type: 'short_answer',
              prompt: `In your own words, what is the main goal of studying ${guideTitle}?`,
              modelAnswer: `To understand the core principles of ${guideTitle}.`,
              keywords: guideTitle.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2),
            },
          ],
        },
      ],
    },
  ];

  return adjustSectionsLessonCount(initialSections, studyDepth, guideTitle);
}

// Helper to extract text from buffer based on mime/file extension
async function extractTextFromFile(file: Express.Multer.File): Promise<string> {
  const originalName = file.originalname.toLowerCase();
  const buffer = file.buffer;

  if (originalName.endsWith('.txt')) {
    return buffer.toString('utf-8');
  }

  if (originalName.endsWith('.docx') || originalName.endsWith('.doc')) {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return result.value || '';
    } catch (err) {
      console.error('Error parsing docx:', err);
      return buffer.toString('utf-8');
    }
  }

  if (
    originalName.endsWith('.xlsx') ||
    originalName.endsWith('.xls') ||
    originalName.endsWith('.csv')
  ) {
    try {
      const workbook = xlsx.read(buffer, { type: 'buffer' });
      let combinedText = '';
      workbook.SheetNames.forEach((sheetName) => {
        const sheet = workbook.Sheets[sheetName];
        combinedText += `--- Sheet: ${sheetName} ---\n`;
        combinedText += xlsx.utils.sheet_to_csv(sheet) + '\n\n';
      });
      return combinedText;
    } catch (err) {
      console.error('Error parsing spreadsheet:', err);
      return buffer.toString('utf-8');
    }
  }

  if (originalName.endsWith('.pdf')) {
    try {
      const parseFn = typeof pdfParseModule === 'function' ? pdfParseModule : (pdfParseModule as any).default;
      if (typeof parseFn === 'function') {
        const pdfData = await parseFn(buffer);
        if (pdfData && pdfData.text && pdfData.text.trim().length > 10) {
          const cleanedText = sanitizeString(pdfData.text);
          if (cleanedText.length > 20) return cleanedText.slice(0, 50000);
        }
      }
    } catch (err) {
      console.error('PDF parsing with pdf-parse failed:', err);
    }
    // Fallback clean printable text if pdf-parse fails
    const cleanText = sanitizeString(buffer.toString('utf-8'));
    return cleanText.slice(0, 30000) || `Study material extracted from ${file.originalname}.`;
  }

  // Default fallback
  return buffer.toString('utf-8').slice(0, 50000);
}

// API Route: Multi-File Text Parser
app.post('/api/parse-files', upload.array('files', 10), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded.' });
    }

    const parsedFiles = await Promise.all(
      files.map(async (file) => {
        const text = await extractTextFromFile(file);
        let fileType = 'txt';
        const name = file.originalname.toLowerCase();
        if (name.endsWith('.pdf')) fileType = 'pdf';
        else if (name.endsWith('.docx') || name.endsWith('.doc')) fileType = 'docx';
        else if (name.endsWith('.xlsx') || name.endsWith('.xls')) fileType = 'xlsx';
        else if (name.endsWith('.csv')) fileType = 'csv';

        return {
          id: 'file_' + Math.random().toString(36).substring(2, 9),
          name: file.originalname,
          type: fileType,
          size: file.size,
          rawTextPreview: text.slice(0, 10000),
          uploadedAt: new Date().toISOString(),
        };
      })
    );

    res.json({ success: true, files: parsedFiles });
  } catch (error: any) {
    console.error('Parse files error:', error);
    res.status(500).json({ error: error.message || 'Failed to parse files.' });
  }
});

// API Route: AI Lesson Generation
app.post('/api/generate-lessons', async (req, res) => {
  try {
    const { guideTitle, guideDescription, decompositionMode, studyDepth = 'medium', files } = req.body;

    if (!files || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: 'Missing source files.' });
    }

    const ai = getGenAIClient();

    if (!ai) {
      console.log('No valid GEMINI_API_KEY found. Generating fallback course material.');
      const fallbackSections = generateFallbackSections(
        guideTitle || 'Study Guide',
        guideDescription || '',
        decompositionMode || 'unified',
        files,
        studyDepth
      );
      return res.json({ success: true, sections: fallbackSections });
    }

    try {
      let combinedPrompt = `You are a world-class instructional designer creating a Duolingo-style adaptive study course titled "${guideTitle}".\n`;
      combinedPrompt += `Description/Context: ${guideDescription || 'General Study Guide'}\n`;
      combinedPrompt += `Decomposition Mode: "${decompositionMode}"\n`;
      combinedPrompt += `Study Path Goal / Depth: "${studyDepth.toUpperCase()}"\n\n`;

      if (studyDepth === 'quick') {
        combinedPrompt += `STUDY DEPTH - QUICK REVISION:
This study path is designed for FAST HIGH-YIELD REVISION (5 LESSONS OVERALL).
- YOU MUST GENERATE EXACTLY 5 LESSONS IN TOTAL across all sections.
- For example: 2 Sections (e.g. 3 lessons in Section 1, 2 lessons in Section 2) or 5 Sections with 1 lesson each.
- The total sum of all lessons across all sections MUST equal 5.\n\n`;
      } else if (studyDepth === 'deep') {
        combinedPrompt += `STUDY DEPTH - FULL DEEP DIVE:
This study path is designed for COMPREHENSIVE MASTERY (25 TO 50 LESSONS OVERALL).
- YOU MUST GENERATE BETWEEN 25 AND 50 LESSONS IN TOTAL across all sections.
- For example: 5 to 10 Sections with 3 to 5 lessons per section (totaling 25 to 50 lessons).
- The total sum of all lessons across all sections MUST be between 25 and 50.\n\n`;
      } else {
        combinedPrompt += `STUDY DEPTH - STANDARD LEARNING MODE:
This study path is designed for STANDARD BALANCED LEARNING (15 TO 20 LESSONS OVERALL).
- YOU MUST GENERATE BETWEEN 15 AND 20 LESSONS IN TOTAL across all sections.
- For example: 4 to 5 Sections with 3 to 4 lessons per section (totaling 15 to 20 lessons).
- The total sum of all lessons across all sections MUST be between 15 and 20.\n\n`;
      }

      combinedPrompt += `REQUIREMENTS FOR EACH LESSON:
- Lesson title (catchy & bite-sized, e.g. "Cell Membrane Basics", "SQL SELECT Queries")
- Short description (1 sentence)
- 3 to 4 "Teaching Cards" (Duolingo tip-style screens):
  * title: short heading
  * badge: e.g. "Key Concept", "Quick Tip", "Example", "Pro Tip"
  * content: concise explanation (2-3 sentences max)
  * keyTakeaway: 1 bullet summary
  * example: practical example if applicable
- 2 Assessment Questions:
  1. Multiple Choice Question (MCQ):
     * prompt: clear, specific question stem
     * options: array of EXACTLY 4 distinct option choices (containing 1 TRUE correct answer and 3 realistic distractors)
     * correctAnswerText: the EXACT text string of the TRUE correct answer from the 'options' array
     * correctAnswerIndex: integer index (0, 1, 2, or 3) indicating the exact position of 'correctAnswerText' in the 'options' array
     * explanation: clear reason why the correct option is right
     * CRITICAL FOR MCQ: 'correctAnswerText' MUST match one of the choices in 'options'. Make sure 'correctAnswerIndex' corresponds to the index of that correct answer choice in 'options'. DO NOT default 'correctAnswerIndex' to 0 unless option 0 is the genuine correct answer!
  2. Short Answer Question:
     * prompt: question requiring a concise written response (1-2 sentences)
     * modelAnswer: standard ideal answer
     * keywords: 3-5 essential key terms expected in a correct response\n\n`;

      combinedPrompt += `SOURCE MATERIALS CONTENT:\n`;
      files.forEach((f: any, idx: number) => {
        combinedPrompt += `--- File #${idx + 1}: ${f.name} (${f.type}) ---\n`;
        combinedPrompt += `${(f.rawTextPreview || '').slice(0, 15000)}\n\n`;
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: combinedPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    sourceFileName: { type: Type.STRING },
                    lessons: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          description: { type: Type.STRING },
                          estimatedMinutes: { type: Type.NUMBER },
                          cards: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                title: { type: Type.STRING },
                                badge: { type: Type.STRING },
                                content: { type: Type.STRING },
                                keyTakeaway: { type: Type.STRING },
                                example: { type: Type.STRING },
                              },
                              required: ['title', 'content'],
                            },
                          },
                          questions: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                type: { type: Type.STRING }, // 'mcq' or 'short_answer'
                                prompt: { type: Type.STRING },
                                options: {
                                  type: Type.ARRAY,
                                  items: { type: Type.STRING },
                                },
                                correctAnswerText: { type: Type.STRING },
                                correctAnswerIndex: { type: Type.NUMBER },
                                explanation: { type: Type.STRING },
                                modelAnswer: { type: Type.STRING },
                                keywords: {
                                  type: Type.ARRAY,
                                  items: { type: Type.STRING },
                                },
                              },
                              required: ['type', 'prompt'],
                            },
                          },
                        },
                        required: ['title', 'cards', 'questions'],
                      },
                    },
                  },
                  required: ['title', 'lessons'],
                },
              },
            },
            required: ['sections'],
          },
        },
      });

      let jsonResult;
      try {
        jsonResult = JSON.parse(response.text || '{}');
      } catch (e) {
        console.error('Failed to parse Gemini response as JSON:', response.text);
        throw new Error('AI generated invalid JSON structure.');
      }

      const sanitizedSections = sanitizeSectionData(jsonResult.sections || []);
      const finalSections = adjustSectionsLessonCount(sanitizedSections, studyDepth, guideTitle);
      res.json({ success: true, sections: finalSections });
    } catch (aiErr: any) {
      console.error('Gemini AI generation error, using fallback:', aiErr);
      const fallbackSections = generateFallbackSections(
        guideTitle || 'Study Guide',
        guideDescription || '',
        decompositionMode || 'unified',
        files,
        studyDepth
      );
      return res.json({ success: true, sections: sanitizeSectionData(fallbackSections) });
    }
  } catch (error: any) {
    console.error('Generate lessons error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate AI lessons.' });
  }
});

// API Route: AI Grade Short Answer Response
app.post('/api/grade-answer', async (req, res) => {
  try {
    const { questionPrompt, modelAnswer, keywords, userAnswer } = req.body;

    if (!userAnswer || !userAnswer.trim()) {
      return res.json({ isCorrect: false, feedback: 'Please type an answer to check.' });
    }

    const cleanModelAns = sanitizeString(modelAnswer);
    const validModelAns =
      cleanModelAns && cleanModelAns.length > 5 && !isPdfArtifact(cleanModelAns)
        ? cleanModelAns
        : 'Core concepts and key definitions.';

    const rawKw = Array.isArray(keywords) ? keywords : [];
    const validKw = rawKw
      .map((k) => sanitizeString(k))
      .filter((k) => k.length >= 2 && !isPdfArtifact(k));

    try {
      const ai = getGenAIClient();
      if (!ai) throw new Error('No AI client configured');

      const prompt = `Grade this student's short answer response for a Duolingo-style learning app:
Question: "${sanitizeString(questionPrompt) || 'Explain the concept'}"
Model Answer: "${validModelAns}"
Key concepts/keywords: ${(validKw.length > 0 ? validKw : ['concept']).join(', ')}

Student's Answer: "${userAnswer}"

Analyze whether the student understood the key concept. Be encouraging and friendly!
Return JSON with:
- isCorrect: boolean (true if student captured the core idea, false if incorrect or off-topic)
- feedback: 1-2 sentence friendly explanation highlighting what was right or what was missing.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isCorrect: { type: Type.BOOLEAN },
              feedback: { type: Type.STRING },
            },
            required: ['isCorrect', 'feedback'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        isCorrect: Boolean(parsed.isCorrect),
        feedback: sanitizeString(parsed.feedback) || 'Good attempt!',
      });
    } catch (aiErr) {
      // Local keyword fallback if AI call fails
      const lowerUser = userAnswer.toLowerCase();
      const matched = validKw.filter((kw: string) => lowerUser.includes(kw.toLowerCase()));
      const isCorrect = matched.length >= Math.max(1, Math.floor((validKw.length || 1) / 2));
      return res.json({
        isCorrect,
        feedback: isCorrect
          ? 'Great job! Your answer contains the key concepts.'
          : `Not quite. Ideal answer: ${validModelAns}`,
      });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error grading response.' });
  }
});

// API 404 Catch-all: prevent falling through to Vite HTML SPA middleware
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: `API endpoint ${req.originalUrl} not found.` });
});

// Express API Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith('/api')) {
    console.error('API Error Handler:', err);
    return res.status(err.status || 500).json({ error: err.message || 'Internal API Error' });
  }
  next(err);
});

// Vite Middleware for development & Static files for production
async function setupServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyPath full-stack server running on http://localhost:${PORT}`);
  });
}

setupServer();
