#!/usr/bin/env node
// Fetches recent public GitHub activity via the REST API, generates a concise
// 1-sentence status using Gemini (GEMINI_API_KEY) or OpenAI (OPENAI_API_KEY),
// and updates the <!-- AI-STATUS:START --> ... <!-- AI-STATUS:END --> block in README.md.

import { readFile, writeFile } from 'node:fs/promises';

const USERNAME = process.env.GH_USER || process.env.GITHUB_REPOSITORY_OWNER || 'GoDn76';
const GH_TOKEN = process.env.GITHUB_TOKEN;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const OPENAI_KEY = process.env.OPENAI_API_KEY;

const START_MARKER = '<!-- AI-STATUS:START -->';
const END_MARKER = '<!-- AI-STATUS:END -->';

async function fetchRecentActivity() {
  const headers = {
    'accept': 'application/vnd.github+json',
    'user-agent': `${USERNAME}-readme-status-bot`,
  };
  if (GH_TOKEN) headers.authorization = `Bearer ${GH_TOKEN}`;

  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(USERNAME)}/events/public?per_page=15`, { headers });
  if (!res.ok) throw new Error(`GitHub REST API failed (${res.status}): ${await res.text()}`);
  const events = await res.json();

  const summary = [];
  for (const ev of events) {
    const repo = ev.repo?.name;
    if (ev.type === 'PushEvent') {
      const commits = (ev.payload?.commits || []).map((c) => c.message.split('\n')[0]).slice(0, 2);
      if (commits.length) summary.push(`Pushed to ${repo}: ${commits.join('; ')}`);
    } else if (ev.type === 'PullRequestEvent') {
      summary.push(`${ev.payload?.action} PR in ${repo}: ${ev.payload?.pull_request?.title}`);
    } else if (ev.type === 'CreateEvent') {
      summary.push(`Created ${ev.payload?.ref_type} in ${repo}`);
    }
    if (summary.length >= 6) break;
  }

  if (summary.length === 0) {
    const repoRes = await fetch(`https://api.github.com/users/${encodeURIComponent(USERNAME)}/repos?sort=pushed&per_page=3`, { headers });
    if (repoRes.ok) {
      const repos = await repoRes.json();
      for (const r of repos) summary.push(`Recently updated repo ${r.full_name} (${r.language || 'code'})`);
    }
  }
  return summary.join('\n') || `Active on GitHub under ${USERNAME}.`;
}

function buildPrompt(activity) {
  return [
    'Write a single concise, grounded 1-sentence "Current Focus" developer status (max 22 words, no hashtags, no emojis, plain text) based only on this recent public GitHub activity:',
    activity,
  ].join('\n\n');
}

async function generateWithGemini(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 80 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini API failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
}

async function generateWithOpenAI(prompt) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'authorization': `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 80,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI API failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim();
}

async function main() {
  if (!GEMINI_KEY && !OPENAI_KEY) {
    console.log('Neither GEMINI_API_KEY nor OPENAI_API_KEY is set; skipping AI status update.');
    return;
  }

  const activity = await fetchRecentActivity();
  const prompt = buildPrompt(activity);
  const status = GEMINI_KEY ? await generateWithGemini(prompt) : await generateWithOpenAI(prompt);
  if (!status) throw new Error('AI API returned an empty status.');

  const cleanStatus = status.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '');
  const date = new Date().toISOString().slice(0, 10);

  const readme = await readFile('README.md', 'utf8');
  const startIdx = readme.indexOf(START_MARKER);
  const endIdx = readme.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(`Could not find ${START_MARKER} ... ${END_MARKER} block in README.md`);
  }

  const block = `${START_MARKER}\n> **GAURAV URMALIYA** · **Current Focus** · ${cleanStatus} <sub>(${date})</sub>\n${END_MARKER}`;
  const updated = readme.slice(0, startIdx) + block + readme.slice(endIdx + END_MARKER.length);

  if (updated !== readme) {
    await writeFile('README.md', updated, 'utf8');
    console.log(`Updated README.md status: ${cleanStatus}`);
  } else {
    console.log('README.md status is unchanged.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
