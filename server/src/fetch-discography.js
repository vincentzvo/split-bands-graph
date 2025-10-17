import 'dotenv/config';
import fs from 'node:fs/promises';
import axios from 'axios';
import { GROUPS } from './artistSeeds.js';

const mb = axios.create({
  baseURL: 'https://musicbrainz.org/ws/2',
  headers: {
    'User-Agent': 'split-bands-graph/1.0 (https://github.com/<your-username>/split-bands-graph)'
  }
});
const dg = axios.create({
  baseURL: 'https://api.discogs.com',
  headers: { 'User-Agent': 'bands-graph/1.0', 'Authorization': `Discogs token=${process.env.DISCOGS_TOKEN}` }
});
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const yearOf = d => (d && /^\d{4}/.test(d)) ? +d.slice(0,4) : null;

async function musicBrainzAlbums(mbid) {
  try {
    // NOTE: valid "inc" values include artist-credits, ratings, tags, etc.
    // "secondary-types" is NOT a valid inc — remove it.
    const { data } = await mb.get('/release-group', {
      params: {
        artist: mbid,
        type: 'album',
        fmt: 'json',
        limit: 200,
        inc: 'artist-credits+ratings' // valid
      }
    });

    const groups = data['release-groups'] ?? [];

    // Filter to studio albums: primary-type === "Album" and NO secondary-types (comp/live/etc.)
    const studios = groups.filter(rg => {
      const primaryOK = (rg['primary-type'] ?? 'Album') === 'Album';
      const secondary = rg['secondary-types'] ?? []; // field is present without any extra "inc"
      return primaryOK && secondary.length === 0;
    });

    // Map to what we need, including MB ratings so the chart has data
    return studios.map(rg => ({
      mbid: rg.id,
      title: rg.title,
      firstReleaseDate: rg['first-release-date'] || null,
      mb_rating: rg.rating?.value ?? null,
      mb_votes: rg.rating?.['vote-count'] ?? 0
    }));
  } catch (err) {
    console.warn(`MB fetch failed for artist ${mbid}: ${err?.response?.status || err.message}`);
    return [];
  }
}




async function discogsSearchMaster(artist, title) {
  const q = encodeURIComponent(`${artist} ${title}`);
  const { data } = await dg.get(`/database/search?q=${q}&type=master&per_page=1`);
  if (data?.results?.length) return { type: 'master', id: data.results[0].id };
  const r = await dg.get(`/database/search?q=${q}&type=release&per_page=5`);
  return { type: 'releases', items: (r.data?.results ?? []).map(x => ({ id: x.id })) };
}

async function discogsRating(entity) {
  if (!entity) return null;
  if (entity.type === 'master') {
    const { data } = await dg.get(`/masters/${entity.id}`);
    const direct = data?.community?.rating;
    if (direct?.average) return { avg: +direct.average.toFixed(2), count: direct.count ?? 0 };
    const versions = await dg.get(`/masters/${entity.id}/versions?per_page=50`);
    const ratings = [];
    for (const v of versions.data?.versions ?? []) {
      const avg = v?.stats?.community?.rating?.average;
      const cnt = v?.stats?.community?.rating?.count;
      if (avg && cnt) ratings.push({ avg, count: cnt });
    }
    if (!ratings.length) return null;
    const w = ratings.reduce((a, x) => a + x.avg * x.count, 0);
    const c = ratings.reduce((a, x) => a + x.count, 0);
    return { avg: +(w / c).toFixed(2), count: c };
  } else {
    const ratings = [];
    for (const r of entity.items ?? []) {
      const { data } = await dg.get(`/releases/${r.id}`);
      const avg = data?.community?.rating?.average;
      const cnt = data?.community?.rating?.count;
      if (avg && cnt) ratings.push({ avg, count: cnt });
      await sleep(300);
    }
    if (!ratings.length) return null;
    const w = ratings.reduce((a, x) => a + x.avg * x.count, 0);
    const c = ratings.reduce((a, x) => a + x.count, 0);
    return { avg: +(w / c).toFixed(2), count: c };
  }
}

async function main() {
  const rows = [];
  for (const g of GROUPS) {
    const albums = await musicBrainzAlbums(g.musicbrainzId);
    for (const a of albums) {
  let ratingObj = null;

  // Prefer MusicBrainz rating if present
  if (a.mb_rating != null) {
    ratingObj = { avg: +a.mb_rating.toFixed(2), count: a.mb_votes || 0 };
  } else {
    // Fallback to Discogs only when MB has no rating
    const entity = await discogsSearchMaster(g.display, a.title).catch(() => null);
    ratingObj = await discogsRating(entity).catch(() => null);
    await sleep(300); // be polite to Discogs
  }

  rows.push({
    family: g.family,
    artist_group: g.display,
    name: a.title,
    first_release_date: a.firstReleaseDate,
    year: yearOf(a.firstReleaseDate),
    avg_rating: ratingObj?.avg ?? null,
    ratings_count: ratingObj?.count ?? 0,
  });

  await sleep(200); // small pause for MB too
}

  }
  await fs.mkdir('data', { recursive: true });
  const header = "family,artist_group,name,first_release_date,year,avg_rating,ratings_count\n";
  const csv = header + rows
    .filter(r => r.year)
    .map(r => [r.family, r.artist_group, r.name.replaceAll(',', ' '), r.first_release_date, r.year, r.avg_rating ?? '', r.ratings_count].join(','))
    .join('\n');
  await fs.writeFile('data/albums.json', JSON.stringify(rows, null, 2));
  await fs.writeFile('data/albums.csv', csv);
  console.log(`Wrote ${rows.length} rows`);
}
main().catch(e => { console.error(e); process.exit(1); });
