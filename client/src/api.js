import Papa from 'papaparse';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5175';

// Turn YYYY-MM-DD into a JS timestamp
const toTs = (s) => {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d) ? null : d.getTime();
};

// Ensure year exists if the CSV didn’t include it
const yearFromDate = (s) => {
  if (!s) return null;
  const m = /^(\d{4})/.exec(s);
  return m ? +m[1] : null;
};

export async function fetchAlbums() {
  const res = await fetch(`${API}/api/csv`);
  const text = await res.text();
  const { data, errors } = Papa.parse(text, { header: true, skipEmptyLines: true });
  if (errors?.length) {
    console.warn('CSV parse errors:', errors.slice(0, 3));
  }
  // Normalize types and add timestamp
  return data.map(r => {
    const first_release_date = r.first_release_date?.trim() || null;
    const year = r.year ? +r.year : yearFromDate(first_release_date);
    const avg_rating = r.avg_rating !== '' && r.avg_rating != null ? +r.avg_rating : null;
    const ratings_count = r.ratings_count ? +r.ratings_count : 0;
    const ts = toTs(first_release_date);
    return {
      family: r.family?.trim() || '',
      artist_group: r.artist_group?.trim() || '',
      name: r.name?.trim() || '',
      first_release_date,
      year,
      avg_rating,
      ratings_count,
      ts
    };
  }).filter(r => r.year && r.avg_rating != null); // keep valid rows
}
