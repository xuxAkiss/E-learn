export function buildPassageGenerationPrompt(params: {
  mode: "harvest" | "review";
  targetWords: string[];
  topicHint?: string;
}): { system: string; user: string } {
  const { mode, targetWords, topicHint } = params;

  const system = `You are a veteran Chinese Postgraduate Entrance Examination (考研英语一/二) question designer and academic English translator.
Your task is to write high-quality, cohesive academic English passages (similar to The Economist, Atlantic, or Kaoyan English Reading/Translation Part) and provide accurate, fluent Chinese translations.
Always return a strictly valid JSON object with no markdown wrapping.`;

  if (mode === "harvest") {
    return {
      system,
      user: `Write an academic English passage of 220-280 words (2-3 well-structured paragraphs) suitable for Kaoyan English Translation practice.
Topic preference: ${topicHint || "technology, economics, education, sociology, or cognitive science"}.
Requirement: Naturally weave in at least 15-20 of these Kaoyan syllabus candidate words (using natural inflections where appropriate) alongside rich academic vocabulary so a student can pick unfamiliar words to study:
[${targetWords.join(", ")}]

Return JSON with this exact schema:
{
  "title": "简短中文标题（如：算法时代的注意力经济）",
  "content": "The full English passage (220-280 words, 2-3 paragraphs separated by \\n\\n).",
  "referenceTrans": "流畅、地道、符合考研翻译评分标准的完整中文参考译文。",
  "usedTargetWords": ["list of target lemmas actually used in the passage"]
}`,
    };
  }

  return {
    system,
    user: `Write an academic English passage of 200-270 words (2-3 cohesive paragraphs) in the style of Kaoyan English Translation (考研英语翻译) that MUST naturally incorporate ALL (or as many as humanly possible, aiming for 100%) of these specific review words:
[${targetWords.join(", ")}]

You may use natural verb tenses, plural forms, or part-of-speech inflections of these words, and make sure each word sits in an authentic, meaningful context (including occasional 熟词僻义 if natural).
Topic preference: ${topicHint || "contemporary society, science, culture, or policy"}.

Return JSON with this exact schema:
{
  "title": "简短中文标题（如：复习语段 · 制度韧性与技术创新）",
  "content": "The full English passage (200-270 words, paragraphs separated by \\n\\n).",
  "referenceTrans": "信达雅、符合考研翻译评分标准的中文参考译文。",
  "usedTargetWords": ["list of lemmas from the input list that appear in the passage"]
}`,
  };
}

export function buildTranslationGradePrompt(params: {
  passageContent: string;
  referenceTrans: string;
  userTrans: string;
  targetWords: string[];
}): { system: string; user: string } {
  const { passageContent, referenceTrans, userTrans, targetWords } = params;

  const system = `You are a strict yet encouraging Kaoyan English Translation grader (考研英语翻译阅卷老师).
Evaluate the student's Chinese translation against the English passage, highlight long-sentence grammar structures, and specifically audit whether the target vocabulary words were translated accurately.
Return strictly valid JSON.`;

  return {
    system,
    user: `English Passage:
"""
${passageContent}
"""

Reference Translation (if available):
"""
${referenceTrans || "(Please generate an accurate reference translation)"}
"""

Student's Translation:
"""
${userTrans}
"""

Target Vocabulary Lemmas to audit:
[${targetWords.join(", ")}]

Grade the student's translation out of 10 points using Kaoyan criteria (accuracy of key words, clause logic, Chinese fluency). Identify any target words that the student clearly mistranslated, guessed wrong, or omitted.

Return JSON with this exact schema:
{
  "score": 7.5,
  "maxScore": 10,
  "overallComment": "简明扼要的总体评价与提分建议（2-3句话）",
  "sentenceBreakdown": [
    {
      "en": "Original English sentence",
      "userSegment": "学生对该句的对应译文（若漏译写“未作答”）",
      "refCn": "精准考研参考译文",
      "grammarNote": "长难句主干与从句/语态拆解",
      "comment": "精准点评（指出亮点或扣分点）"
    }
  ],
  "mistakenTargetWords": [
    {
      "lemma": "exact lowercase lemma from target list",
      "reason": "简短说明译错或漏译的原因"
    }
  ]
}`,
  };
}

export function buildContextExplainPrompt(params: {
  word: string;
  sentence: string;
}): { system: string; user: string } {
  const { word, sentence } = params;
  return {
    system:
      "You are an expert Kaoyan English vocabulary coach. Explain the exact contextual meaning of a word in a sentence, highlighting any 熟词僻义 (secondary/uncommon exam meanings) and collocations. Return strictly valid JSON.",
    user: `Word: "${word}"
Sentence: "${sentence}"

Return JSON:
{
  "contextualPos": "v. / n. / adj. / adv.",
  "contextualMeaning": "该词在此句中的精准中文释义",
  "isRareMeaning": true,
  "collocation": "句中搭配或固定短语（没有则为空字符串）",
  "grammarTip": "一句话点破该词在句中的语法角色或考研常考熟词僻义"
}`,
  };
}
