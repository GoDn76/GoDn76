// Live GitHub data fetcher for GoDn76.
// Primary path: GitHub GraphQL API using process.env.GH_PAT || process.env.GITHUB_TOKEN.
// Fallback path (when run locally without a token): live unauthenticated GitHub REST & profile endpoints.

const GRAPHQL_URL = 'https://api.github.com/graphql';
const REST_URL = 'https://api.github.com';

async function graphql(token, login, query, variables = {}) {
  const res = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      authorization: `bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': `${login}-profile-readme`,
    },
    body: JSON.stringify({ query, variables: { login, ...variables } }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors) {
    throw new Error(`GitHub GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body)}`);
  }
  return body.data;
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers: { 'user-agent': 'GoDn76-profile-readme', ...headers } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function normalizeRepo(node) {
  return {
    name: node.name,
    nameWithOwner: node.nameWithOwner,
    description: node.description || 'Open-source repository on GitHub.',
    url: node.url,
    stars: node.stargazerCount ?? 0,
    forks: node.forkCount ?? 0,
    languages: (node.languages?.nodes || []).map((l) => l.name).slice(0, 3),
  };
}

async function fetchViaGraphQL(login, token) {
  const overviewQuery = `
    query($login: String!) {
      user(login: $login) {
        pinnedItems(first: 4, types: REPOSITORY) {
          nodes {
            ... on Repository {
              name
              nameWithOwner
              description
              url
              stargazerCount
              forkCount
              isFork
              languages(first: 3, orderBy: {field: SIZE, direction: DESC}) {
                nodes { name }
              }
            }
          }
        }
        repositories(first: 10, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: PUSHED_AT, direction: DESC}) {
          nodes {
            name
            nameWithOwner
            description
            url
            stargazerCount
            forkCount
            isFork
            languages(first: 3, orderBy: {field: SIZE, direction: DESC}) {
              nodes { name }
            }
          }
        }
        mergedPRs: pullRequests(states: MERGED) { totalCount }
        openPRs: pullRequests(states: OPEN) { totalCount }
        contributionsCollection {
          contributionYears
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
  `;

  const { user } = await graphql(token, login, overviewQuery);
  if (!user) throw new Error(`GitHub user "${login}" not found.`);

  // Featured repositories: up to 4 pinned items, filled from recent owned non-fork repos if needed
  const profileSlug = `${login}/${login}`.toLowerCase();
  const seen = new Set();
  const projects = [];
  for (const node of user.pinnedItems.nodes) {
    if (!node?.nameWithOwner || seen.has(node.nameWithOwner.toLowerCase())) continue;
    seen.add(node.nameWithOwner.toLowerCase());
    projects.push(normalizeRepo(node));
    if (projects.length === 4) break;
  }
  if (projects.length < 4) {
    for (const node of user.repositories.nodes) {
      if (!node || node.isFork) continue;
      const slug = node.nameWithOwner.toLowerCase();
      if (slug === profileSlug || seen.has(slug)) continue;
      seen.add(slug);
      projects.push(normalizeRepo(node));
      if (projects.length === 4) break;
    }
  }

  // Loop through every contribution year for complete all-time stats
  const activeYears = user.contributionsCollection.contributionYears;
  const minYear = activeYears.length ? Math.min(...activeYears) : new Date().getUTCFullYear();
  const maxYear = new Date().getUTCFullYear();
  const yearsList = [];
  for (let y = minYear; y <= maxYear; y++) yearsList.push(y);

  const yearFields = yearsList.map(
    (y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      restrictedContributionsCount
      contributionCalendar { totalContributions }
    }`
  );

  const yearsData = await graphql(
    token,
    login,
    `query($login: String!) { user(login: $login) { ${yearFields.join('\n')} } }`
  );

  const years = [];
  let commits = 0;
  let prContribs = 0;
  let issues = 0;
  let reviews = 0;
  for (const year of yearsList) {
    const col = yearsData.user[`y${year}`];
    const count = col.contributionCalendar.totalContributions;
    years.push({ year, count });
    commits += col.totalCommitContributions;
    prContribs += col.totalPullRequestContributions;
    issues += col.totalIssueContributions;
    reviews += col.totalPullRequestReviewContributions;
  }

  const weeks = user.contributionsCollection.contributionCalendar.weeks;

  return {
    source: 'github-graphql',
    login,
    projects,
    stats: {
      totalContributions: years.reduce((sum, y) => sum + y.count, 0),
      years,
      commits,
      pullRequestContributions: prContribs,
      mergedPRs: user.mergedPRs.totalCount,
      openPRs: user.openPRs.totalCount,
      issues,
      reviews,
    },
    calendarWeeks: weeks,
  };
}

// Live unauthenticated public fallback when GH_PAT / GITHUB_TOKEN is not set locally.
async function fetchViaPublicFallback(login) {
  const safeJson = async (url) => {
    try {
      return await fetchJson(url);
    } catch {
      return null;
    }
  };
  const safeText = async (url) => {
    const res = await fetch(url, { headers: { 'user-agent': `${login}-profile-readme` } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.text();
  };

  const [userInfo, profileHtml, reposList, mergedSearch, openSearch, issueSearch, commitSearch, reviewSearch, calHtml] = await Promise.all([
    safeJson(`${REST_URL}/users/${encodeURIComponent(login)}`),
    safeText(`https://github.com/${encodeURIComponent(login)}`),
    safeJson(`${REST_URL}/users/${encodeURIComponent(login)}/repos?sort=pushed&per_page=20&type=owner`),
    safeJson(`${REST_URL}/search/issues?q=${encodeURIComponent(`author:${login} type:pr is:merged`)}&per_page=1`),
    safeJson(`${REST_URL}/search/issues?q=${encodeURIComponent(`author:${login} type:pr is:open`)}&per_page=1`),
    safeJson(`${REST_URL}/search/issues?q=${encodeURIComponent(`author:${login} type:issue`)}&per_page=1`),
    safeJson(`${REST_URL}/search/commits?q=${encodeURIComponent(`author:${login}`)}&per_page=1`),
    safeJson(`${REST_URL}/search/issues?q=${encodeURIComponent(`reviewed-by:${login} type:pr`)}&per_page=1`),
    safeText(`https://github.com/users/${encodeURIComponent(login)}/contributions`),
  ]);

  let projects = [];
  if (reposList) {
    const ol = profileHtml.match(/<ol[\s\S]*?pinned-item-list-item[\s\S]*?<\/ol>/);
    const pinnedSlugs = ol
      ? [...new Set([...ol[0].matchAll(/<a[^>]*href="\/([^"/]+\/[^"/]+)"[^>]*>\s*<span class="repo">/g)].map((m) => m[1]))]
      : [];

    const profileSlug = `${login}/${login}`.toLowerCase();
    const selectedSlugs = [];
    for (const slug of pinnedSlugs) {
      if (!selectedSlugs.includes(slug)) selectedSlugs.push(slug);
      if (selectedSlugs.length === 4) break;
    }
    if (selectedSlugs.length < 4) {
      for (const r of reposList) {
        if (r.fork || r.full_name.toLowerCase() === profileSlug) continue;
        if (!selectedSlugs.includes(r.full_name)) selectedSlugs.push(r.full_name);
        if (selectedSlugs.length === 4) break;
      }
    }

    const repoMap = new Map(reposList.map((r) => [r.full_name.toLowerCase(), r]));
    projects = await Promise.all(
      selectedSlugs.map(async (slug) => {
        const repo = repoMap.get(slug.toLowerCase()) ?? (await safeJson(`${REST_URL}/repos/${slug}`));
        if (!repo) return null;
        const langsObj = (await safeJson(repo.languages_url)) ?? {};
        const topLangs = Object.entries(langsObj)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name]) => name);
        if (topLangs.length === 0 && repo.language) topLangs.push(repo.language);
        return {
          name: repo.name,
          nameWithOwner: repo.full_name,
          description: repo.description || 'Open-source repository on GitHub.',
          url: repo.html_url,
          stars: repo.stargazers_count ?? 0,
          forks: repo.forks_count ?? 0,
          languages: topLangs,
        };
      })
    );
    projects = projects.filter(Boolean);
  }

  // Contributions across active years (discover from userInfo or year links on profile/contributions page)
  const yearMatches = [...(profileHtml + calHtml).matchAll(/id="year-link-(\d{4})"/g)].map((m) => Number(m[1]));
  const currentYear = new Date().getUTCFullYear();
  const startYear = userInfo?.created_at
    ? new Date(userInfo.created_at).getUTCFullYear()
    : (yearMatches.length ? Math.min(...yearMatches) : currentYear);
  const years = [];
  for (let y = startYear; y <= currentYear; y++) {
    const html = await safeText(`https://github.com/users/${encodeURIComponent(login)}/contributions?from=${y}-01-01&to=${y}-12-31`);
    const raw = html.match(/([\d,]+)\s+contributions?\s+in\s+\d{4}/i)?.[1] || '0';
    years.push({ year: y, count: Number(raw.replaceAll(',', '')) });
  }

  const tipCounts = new Map();
  for (const m of calHtml.matchAll(/for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]+)<\/tool-tip>/g)) {
    const numMatch = m[2].match(/^(\d+)\s+contribution/);
    tipCounts.set(m[1], numMatch ? Number(numMatch[1]) : 0);
  }

  const weeksMap = new Map();
  for (const m of calHtml.matchAll(/<td[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="(contribution-day-component-(\d+)-(\d+))"/g)) {
    const date = m[1];
    const id = m[2];
    const row = Number(m[3]);
    const col = Number(m[4]);
    const count = tipCounts.get(id) ?? 0;
    if (!weeksMap.has(col)) weeksMap.set(col, []);
    weeksMap.get(col).push({ row, date, contributionCount: count });
  }

  const weeks = [...weeksMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, days]) => ({
      contributionDays: days
        .sort((a, b) => a.row - b.row)
        .map(({ date, contributionCount }) => ({ date, contributionCount })),
    }));

  const totalContributions = years.reduce((s, y) => s + y.count, 0);
  const restAvailable = Boolean(mergedSearch && openSearch && issueSearch && commitSearch);
  const mergedPRs = mergedSearch?.total_count ?? 0;
  const openPRs = openSearch?.total_count ?? 0;
  const issues = issueSearch?.total_count ?? 0;
  const commits = commitSearch?.total_count ?? 0;
  const reviews = reviewSearch?.total_count ?? 0;

  return {
    source: 'github-public-rest-fallback (set GH_PAT or GITHUB_TOKEN for authenticated GraphQL)',
    partialRest: !restAvailable || projects.length === 0,
    login,
    projects,
    stats: {
      totalContributions,
      years,
      commits,
      pullRequestContributions: mergedPRs + openPRs,
      mergedPRs,
      openPRs,
      issues,
      reviews,
    },
    calendarWeeks: weeks,
  };
}

export async function fetchGitHubProfileData(login) {
  const token = process.env.GH_PAT || process.env.GITHUB_TOKEN;
  if (token) {
    try {
      return await fetchViaGraphQL(login, token);
    } catch (error) {
      console.warn(`GraphQL fetch failed (${error.message}); falling back to live public endpoints.`);
    }
  } else {
    console.warn('No GH_PAT or GITHUB_TOKEN set; fetching live data from public GitHub endpoints.');
  }
  return fetchViaPublicFallback(login);
}
