// Live profile-view card, drawn on every request so the number is always current.
//
//   /api/views?theme=dark    /api/views?theme=light

import { viewsCard, profileViews, publishedViewsCard } from '../scripts/draw.mjs';
import { profile } from '../scripts/content.mjs';

let lastKnown = null;

export default async function handler(req, res) {
  const theme = req.query?.theme === 'light' ? 'light' : 'dark';

  let count = lastKnown;
  try {
    count = await profileViews(profile.user, 2500);
    lastKnown = count;
  } catch (error) {
    console.warn(`View count unavailable: ${error.message}`);
  }

  const card = count === null
    ? (await publishedViewsCard(theme, `${profile.user}/${profile.user}`)) ?? viewsCard(null, theme)
    : viewsCard(count, theme);

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, max-age=0, must-revalidate');
  res.status(200).send(card);
}
