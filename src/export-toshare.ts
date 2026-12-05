import * as fs from 'fs';
import * as path from 'path';
import { topics } from './topics';
import { dialoguesByTopic } from './topics/dialogues';
import { Topic } from './types';
import { MiniDialogue } from './verbs/types';

function renderTopicMarkdown(
  topic: Topic,
  dialogue?: MiniDialogue,
  headingOffset = 0
): string {
  const h1 = '#'.repeat(1 + headingOffset);
  const h2 = '#'.repeat(2 + headingOffset);
  const lines: string[] = [];

  lines.push(`${h1} ${topic.titleRu} (${topic.titleEl})`);
  lines.push('');
  lines.push(`**Уровень:** ${topic.levels.join('–')}`);
  lines.push(`**Описание:** ${topic.subtitle}`);

  if (topic.tip) {
    lines.push('');
    lines.push(`${h2} Грамматическая заметка: ${topic.tip.title}`);
    lines.push('');
    lines.push(topic.tip.body);
    if (topic.tip.examples.length > 0) {
      lines.push('');
      for (const ex of topic.tip.examples) {
        lines.push(`- **${ex.el}** — ${ex.ru}`);
      }
    }
  }

  for (const section of topic.sections) {
    lines.push('');
    lines.push(`${h2} ${section.titleRu} (${section.titleEl})`);
    lines.push('');
    for (const item of section.items) {
      if (item.note) {
        lines.push(`- **${item.el}** — ${item.ru} *(${item.level})* — ${item.note}`);
      } else {
        lines.push(`- **${item.el}** — ${item.ru} *(${item.level})*`);
      }
    }
  }

  if (dialogue) {
    lines.push('');
    lines.push(`${h2} ${dialogue.titleRu} (${dialogue.titleEl})`);
    lines.push('');
    for (const turn of dialogue.turns) {
      lines.push(`- **${turn.speaker}:** ${turn.el}`);
      lines.push(`  *${turn.ru}*`);
    }
  }

  lines.push('');
  return lines.join('\n');
}

function countTopicItems(topic: Topic): number {
  return topic.sections.reduce((sum, section) => sum + section.items.length, 0);
}

function exportToShare(): void {
  const ROOT = path.resolve(__dirname, '..');
  const OUT_DIR = path.join(ROOT, 'toshare');
  const TOPICS_DIR = path.join(OUT_DIR, 'topics');

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(TOPICS_DIR, { recursive: true });

  let totalItems = 0;
  const topicMeta: Array<{
    num: string;
    file: string;
    topic: Topic;
    itemCount: number;
  }> = [];

  for (let i = 0; i < topics.length; i++) {
    const topic = topics[i];
    const num = String(i + 1).padStart(2, '0');
    const file = `${num}-${topic.slug}.md`;
    const dialogue = dialoguesByTopic[topic.slug];
    const md = renderTopicMarkdown(topic, dialogue, 0);

    fs.writeFileSync(path.join(TOPICS_DIR, file), md, 'utf8');

    const itemCount = countTopicItems(topic);
    totalItems += itemCount;
    topicMeta.push({ num, file, topic, itemCount });
  }

  // Single combined Markdown file for single-file upload to an AI teacher
  const allParts: string[] = [
    '# Греческий язык (A1–A2) — Методические материалы по темам',
    '',
    `Всего тем: ${topics.length}. Всего слов и фраз: ${totalItems}. Материалы сгруппированы строго по темам (слова и упражнения из отдельных уроков не включены).`,
    '',
    '## Содержание',
    '',
    ...topicMeta.map(
      ({ num, topic }) => `${num}. ${topic.titleRu} (${topic.titleEl})`
    ),
    '',
  ];

  for (const { topic } of topicMeta) {
    allParts.push('---');
    allParts.push('');
    allParts.push(renderTopicMarkdown(topic, dialoguesByTopic[topic.slug], 1));
  }

  fs.writeFileSync(path.join(OUT_DIR, 'all-topics.md'), allParts.join('\n'), 'utf8');

  // Clean structured JSON without UI fields and without lesson words
  const topicsJson = topics.map((topic) => ({
    slug: topic.slug,
    titleRu: topic.titleRu,
    titleEl: topic.titleEl,
    subtitle: topic.subtitle,
    levels: topic.levels,
    tip: topic.tip,
    sections: topic.sections,
    dialogue: dialoguesByTopic[topic.slug] ?? null,
  }));

  fs.writeFileSync(
    path.join(OUT_DIR, 'topics.json'),
    JSON.stringify(topicsJson, null, 2) + '\n',
    'utf8'
  );

  // README guide
  const firstFile = topicMeta[0]?.file ?? '01-home.md';
  const lastFile = topicMeta[topicMeta.length - 1]?.file ?? '25-study.md';
  const readmeLines: string[] = [
    '# Методические материалы по темам (`toshare`)',
    '',
    'Папка с чистыми тематическими материалами по новогреческому языку (уровни A1–A2) для загрузки в AI-учителя. Слова, упражнения и заметки из отдельных уроков (`src/lessons/`) сюда не включены.',
    '',
    '## Что внутри',
    '',
    `- \`all-topics.md\` — все ${topics.length} тем в одном Markdown-файле (удобно загружать одним файлом в AI-учителя).`,
    `- \`topics/\` — ${topics.length} отдельных Markdown-файлов (\`${firstFile}\` … \`${lastFile}\`) для пошаговой или тематической загрузки.`,
    '- `topics.json` — чистый структурированный JSON без UI-полей (`icon`, `accent`) и без слов уроков.',
    '',
    'Обновить выгрузку после изменений в темах: `npm run export:toshare`.',
    '',
    '## Список тем',
    '',
    ...topicMeta.map(
      ({ num, file, topic, itemCount }) =>
        `${num}. **${topic.titleRu}** (${topic.titleEl}) — \`topics/${file}\` (${itemCount} ед.)`
    ),
    '',
  ];

  fs.writeFileSync(path.join(OUT_DIR, 'README.md'), readmeLines.join('\n'), 'utf8');

  console.log(`Exported ${topics.length} topics (${totalItems} items) into ${OUT_DIR}`);
}

exportToShare();
