import { useEffect, useMemo, useState } from 'react';
import { fetchAlbums } from './api';
import { colorFor } from './colors';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Scatter
} from 'recharts';

// Helper: turn "YYYY-MM-DD" → timestamp (in ms)
const toTimestamp = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d) ? null : d.getTime();
};


/** Tooltip that shows ALBUM name (plus artist, year, rating) */
function AlbumTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload; // the hovered datum
  return (
    <div style={{
      background: 'white', border: '1px solid #ddd', padding: '8px 10px',
      boxShadow: '0 2px 8px rgba(0,0,0,.08)', fontSize: 13
    }}>
      <div style={{ fontWeight: 600 }}>{d.name}</div>
      <div style={{ color: '#555' }}>
        {d.artist_group} • {d.first_release_date || d.year}
      </div>
      <div>Rating: {d.avg_rating}</div>
    </div>
  );
}

export default function App() {
  const [rows, setRows] = useState([]);
  const [mode, setMode] = useState('beatles1960s'); // 'beatles1960s' | 'all'

  useEffect(() => {
    fetchAlbums().then(setRows).catch(console.error);
  }, []);

  // Dataset selection
  const dataset = useMemo(() => {
  const data = mode === 'beatles1960s'
    ? rows.filter(r =>
        r.artist_group === 'The Beatles' &&
        typeof r.year === 'number' &&
        r.year <= 1970 &&
        r.avg_rating != null
      )
    : rows.filter(r => r.year && r.avg_rating != null);

  // add timestamp field (used for x-axis)
  return data.map(r => ({ ...r, ts: toTimestamp(r.first_release_date) }));
}, [rows, mode]);

  // Group rows by artist_group for multi-series lines
  const byGroup = useMemo(() => {
    const m = new Map();
    for (const r of dataset) {
      if (!m.has(r.artist_group)) m.set(r.artist_group, []);
      m.get(r.artist_group).push(r);
    }
    for (const arr of m.values()) arr.sort((a, b) => a.year - b.year);
    return Array.from(m.entries());
  }, [dataset]);

  const xDomain = useMemo(() => {
    if (!dataset.length) return ['dataMin', 'dataMax'];
    const ys = dataset.map(r => r.year);
    return [Math.min(...ys), Math.max(...ys)];
  }, [dataset]);

  return (
    <div style={{ padding: 24, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <h1 style={{ marginBottom: 8 }}>Beatles & Solo Discography — Ratings Over Time</h1>
      <p style={{ marginTop: 0, color: '#555' }}>
        Rating (y-axis) vs Year (x-axis). Beatles = black; related groups share a shade.
      </p>

      {/* Mode toggle */}
      <div style={{ marginBottom: 12 }}>
        <button
          onClick={() => setMode('beatles1960s')}
          style={{
            marginRight: 8, padding: '6px 10px',
            background: mode === 'beatles1960s' ? '#111' : '#f2f2f2',
            color: mode === 'beatles1960s' ? 'white' : '#111',
            border: '1px solid #ddd', borderRadius: 6, cursor: 'pointer'
          }}
        >
          Beatles only (≤ 1970)
        </button>
        <button
          onClick={() => setMode('all')}
          style={{
            padding: '6px 10px',
            background: mode === 'all' ? '#111' : '#f2f2f2',
            color: mode === 'all' ? 'white' : '#111',
            border: '1px solid #ddd', borderRadius: 6, cursor: 'pointer'
          }}
        >
          Show all artists
        </button>
      </div>

      <LineChart width={1100} height={600}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="ts"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(ts) => {
            const d = new Date(ts);
            return d.getFullYear();
          }}
          label={{ value: 'Year', position: 'insideBottom', offset: -5 }}
        />

        <YAxis
          type="number"
          domain={[0, 5]}
          label={{ value: 'Rating', angle: -90, position: 'insideLeft' }}
        />
        <Tooltip content={<AlbumTooltip />} />
        <Legend />

        {byGroup.map(([groupName, data]) => (
          <Scatter
            key={`dots-${groupName}`}
            name={groupName}
            data={data}
            dataKey="avg_rating"
            fill={colorFor(groupName, data[0]?.family)}
            shape="circle"
            line={{ stroke: colorFor(groupName, data[0]?.family) }}
          />
        ))}

        {byGroup.map(([groupName, data]) => (
          <Line
            key={`line-${groupName}`}
            name={groupName}
            data={data}
            type="monotone"
            dataKey="avg_rating"
            stroke={colorFor(groupName, data[0]?.family)}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>

      <div style={{ marginTop: 16 }}>
        <a
          href={(import.meta.env.VITE_API_URL || 'http://localhost:5175') + '/api/csv'}
          target="_blank"
          rel="noreferrer"
        >
          Download CSV
        </a>
      </div>
    </div>
  );
}
