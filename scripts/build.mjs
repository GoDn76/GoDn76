#!/usr/bin/env node
// Builds all GoDn76 profile SVGs into assets/ and syncs live project links in README.md.
// Zero external dependencies; uses Node 20+ built-in fetch.
//
//   node scripts/build.mjs           build static + live GitHub SVGs (default)
//   node scripts/build.mjs static    build banner, buttons, and stack cards only
//   node scripts/build.mjs live      fetch live GitHub data and build project, stats, chess & view cards

import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { profile } from './content.mjs';
import { fetchGitHubProfileData } from './github.mjs';
import {
  LOGIN, banner, button, stackLayout, stackCard, projectCard,
  totalCard, yearsCard, chessBoard, viewsCard, profileViews, publishedViewsCard,
} from './draw.mjs';

const ASSETS_DIR = process.env.OUT_DIR || 'assets';
const CACHE_FILE = '.cache/live-data.json';
const ASSET_REF_BASE = './assets';
const PROJECTS_START = '<!-- PROJECTS:START -->';
const PROJECTS_END = '<!-- PROJECTS:END -->';

async function writeBoth(dir, name, draw) {
  for (const theme of ['light', 'dark']) {
    await writeFile(`${dir}/${name}-${theme}.svg`, draw(theme));
  }
}

function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderProjectsMarkdown(projects) {
  const rows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((repo, j) => {
      const idx = i + j + 1;
      const alt = escAttr(`${repo.name}: ${repo.description}`);
      return `  <a href="${escAttr(repo.url)}">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="${ASSET_REF_BASE}/work-${idx}-dark.svg" />
      <img src="${ASSET_REF_BASE}/work-${idx}-light.svg" width="410" alt="${alt}" />
    </picture>
  </a>`;
    });
    rows.push(`<p>\n${pair.join('\n  &nbsp;\n')}\n</p>`);
  }
  return `${PROJECTS_START}\n${rows.join('\n\n')}\n${PROJECTS_END}`;
}

async function syncReadmeProjects(projects) {
  if (!projects.length) return;
  const readme = await readFile('README.md', 'utf8');
  const startIdx = readme.indexOf(PROJECTS_START);
  const endIdx = readme.indexOf(PROJECTS_END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return;
  const block = renderProjectsMarkdown(projects);
  const next = readme.slice(0, startIdx) + block + readme.slice(endIdx + PROJECTS_END.length);
  if (next !== readme) await writeFile('README.md', next, 'utf8');
}

function emptyCalendarWeeks(count = 24) {
  return Array.from({ length: count }, () => ({
    contributionDays: Array.from({ length: 7 }, () => ({ date: '', contributionCount: 0 })),
  }));
}

const mode = process.argv[2] || 'all';
if (!['all', 'static', 'live'].includes(mode)) {
  console.error('Usage: node scripts/build.mjs [all|static|live]');
  process.exit(1);
}

await mkdir(ASSETS_DIR, { recursive: true });

if (mode === 'all' || mode === 'static') {
  await writeBoth(ASSETS_DIR, 'banner', banner);
  for (const [i, link] of profile.links.entries()) {
    await writeBoth(ASSETS_DIR, `link-${link.id}`, (theme) => button(link, i === 0, theme));
  }
  const stackHeight = Math.max(...profile.stack.map((card) => stackLayout(card).height));
  for (const card of profile.stack) {
    await writeBoth(ASSETS_DIR, card.id, (theme) => stackCard(card, stackHeight, theme));
  }
}

if (mode === 'all' || mode === 'live') {
  let data = null;
  try {
    data = await fetchGitHubProfileData(LOGIN);
    if (!data.partialRest && data.projects.length) {
      await mkdir('.cache', { recursive: true });
      await writeFile(CACHE_FILE, JSON.stringify(data, null, 2));
    } else if (existsSync(CACHE_FILE)) {
      const cached = JSON.parse(await readFile(CACHE_FILE, 'utf8'));
      if (!data.projects.length && cached.projects?.length) data.projects = cached.projects;
      if (data.partialRest && cached.stats?.commits) {
        data.stats = { ...cached.stats, totalContributions: data.stats.totalContributions, years: data.stats.years };
      }
    }
  } catch (error) {
    console.warn(`Live GitHub fetch unavailable (${error.message}).`);
    if (existsSync(CACHE_FILE)) {
      console.warn(`Using cached live GitHub snapshot from ${CACHE_FILE}.`);
      data = JSON.parse(await readFile(CACHE_FILE, 'utf8'));
    } else {
      const hasBoard = existsSync(`${ASSETS_DIR}/chess-contrib-dark.svg`) && existsSync(`${ASSETS_DIR}/chess-contrib-light.svg`);
      if (hasBoard) {
        console.warn('Keeping existing live SVGs in assets/ and exiting cleanly.');
        process.exit(0);
      }
      const year = new Date().getUTCFullYear();
      data = {
        source: 'offline-baseline-fallback',
        login: LOGIN,
        projects: [],
        stats: { totalContributions: 0, years: [{ year, count: 0 }], commits: 0, mergedPRs: 0, openPRs: 0, issues: 0, reviews: 0 },
        calendarWeeks: emptyCalendarWeeks(24),
      };
    }
  }

  for (const [i, repo] of data.projects.entries()) {
    await writeBoth(ASSETS_DIR, `work-${i + 1}`, (theme) => projectCard(repo, theme));
  }
  await syncReadmeProjects(data.projects);

  if (!data.partialRest || !existsSync(`${ASSETS_DIR}/contributions-total-dark.svg`)) {
    await writeBoth(ASSETS_DIR, 'contributions-total', (theme) => totalCard(data.stats, theme));
    await writeBoth(ASSETS_DIR, 'contributions-years', (theme) => yearsCard(data.stats, theme));
  }

  // Single 6-Month (24-Week) 3D Checkered Chess Board with Patrolling Snake Pawn
  const weeks6m = data.calendarWeeks.slice(-24);
  await writeBoth(ASSETS_DIR, 'chess-contrib', (theme) => chessBoard(weeks6m, theme, { title: '6-Month Contribution Board' }));

  let views = null;
  try {
    views = await profileViews(LOGIN);
  } catch (error) {
    console.warn(`Could not read profile views (${error.message}); keeping existing card.`);
  }
  for (const theme of ['light', 'dark']) {
    let card = null;
    if (views !== null) {
      card = viewsCard(views, theme);
    } else if (existsSync(`${ASSETS_DIR}/views-${theme}.svg`)) {
      card = await readFile(`${ASSETS_DIR}/views-${theme}.svg`, 'utf8');
    } else {
      card = (await publishedViewsCard(theme)) ?? viewsCard(null, theme);
    }
    await writeFile(`${ASSETS_DIR}/views-${theme}.svg`, card);
  }

  const windowCounts = weeks6m.flatMap((w) => w.contributionDays.map((d) => d.contributionCount));
  const summary = {
    source: data.source,
    login: data.login,
    projects: data.projects.map((p) => ({
      name: p.name,
      url: p.url,
      stars: p.stars,
      forks: p.forks,
      languages: p.languages,
    })),
    stats: {
      totalContributions: data.stats.totalContributions,
      years: data.stats.years,
      commits: data.stats.commits,
      mergedPRs: data.stats.mergedPRs,
      openPRs: data.stats.openPRs,
      issues: data.stats.issues,
      reviews: data.stats.reviews,
      profileViews: views,
    },
    chessBoard24Weeks: {
      weeks: weeks6m.length,
      contributionsInWindow: windowCounts.reduce((s, n) => s + n, 0),
      peakDay: Math.max(0, ...windowCounts),
    },
  };
  console.log(JSON.stringify(summary, null, 2));
}
