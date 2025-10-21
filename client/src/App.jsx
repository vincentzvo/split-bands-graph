import { useEffect, useMemo, useState } from 'react';
import { fetchAlbums } from './api';
import { colorFor } from './colors';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Scatter, ResponsiveContainer
} from 'recharts';

// convert YYYY-MM-DD → timestamp (ms)
const toTimestamp = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d) ? null : d.getTime();
};

function AlbumTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{
      background: 'white', border: '1px solid #ddd', padding: '8px 10px',
      boxShadow: '0 2px 8px rgba(0,0,0,.08)', fontSize: 13
    }}>
      <div style={{ fontWeight: 600 }}>{d.name}</div>
      <div style={{ color: '#555' }}>
        {d.artist_group} • {d.first_release_date}
      </div>
      <div>Rating: {d.avg_rating}</div>
    </div>
  );
}

export default function App() {
  const [rows, setRows] = useState([]);
  const [lineType, setLineType] = useState('monotone'); // 'monotone' (curved) | 'linear' (straight)

  useEffect(() => { fetchAlbums().then(setRows).catch(console.error); }, []);

  // add ts (timestamp) for exact X placement
  const dataset = useMemo(
    () => rows
      .filter(r => r.avg_rating != null && (r.first_release_date || r.ts))
      .map(r => ({ ...r, ts: r.ts ?? toTimestamp(r.first_release_date) }))
      .filter(r => r.ts != null), // require a real date now
    [rows]
  );

  // build unique list of groups (stable: sort by family then name)
  const groups = useMemo(() => {
    const m = new Map();
    for (const r of dataset) {
      if (!m.has(r.artist_group)) m.set(r.artist_group, r.family);
    }
    return Array.from(m.entries())
      .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0])); // by family, then name
  }, [dataset]);

  // visibility map for per-artist toggles
  const [visible, setVisible] = useState({});
  // initialize to all visible when groups first load
  useEffect(() => {
    if (!groups.length) return;
    setVisible(prev => {
      // keep previous choices, default new ones to true
      const next = { ...prev };
      for (const [g] of groups) if (!(g in next)) next[g] = true;
      return next;
    });
  }, [groups]);

  // group rows by artist and sort points by date
  const byGroup = useMemo(() => {
    const m = new Map();
    for (const r of dataset) {
      if (!m.has(r.artist_group)) m.set(r.artist_group, []);
      m.get(r.artist_group).push(r);
    }
    for (const arr of m.values()) arr.sort((a, b) => a.ts - b.ts);
    return Array.from(m.entries());
  }, [dataset]);

  const xDomain = useMemo(() => {
    if (!dataset.length) return ['dataMin', 'dataMax'];
    const xs = dataset.map(r => r.ts);
    return [Math.min(...xs), Math.max(...xs)];
  }, [dataset]);

  const toggle = (name) => setVisible(v => ({ ...v, [name]: !v[name] }));

  return (
    <div style={{ padding: 16, height: '90vh', boxSizing: 'border-box', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <h1 style={{ margin: '0 0 6px' }}>Beatles & Solo Discography — Ratings Over Time</h1>
      <p style={{ margin: 0, color: '#555' }}>
        Rating (y-axis) vs release date (x-axis). Beatles = black; related groups share a shade.
      </p>

      {/* Per-artist toggles */}
      <div style={{ margin: '12px 0', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {groups.map(([name, family]) => (
          <button
            key={name}
            onClick={() => toggle(name)}
            title={name}
            style={{
              padding: '6px 10px',
              background: visible[name] ? colorFor(name, family) : '#f2f2f2',
              color: visible[name] ? '#fff' : '#111',
              border: '1px solid #ddd',
              borderRadius: 6,
              cursor: 'pointer'
            }}
          >
            {name}
          </button>
        ))}

        {/* Line style toggle */}
        <span style={{ marginLeft: 12, alignSelf: 'center', color: '#555' }}>Line style:</span>
        <button
          onClick={() => setLineType('monotone')}
          style={{
            padding: '6px 10px',
            background: lineType === 'monotone' ? '#111' : '#f2f2f2',
            color: lineType === 'monotone' ? 'white' : '#111',
            border: '1px solid #ddd', borderRadius: 6, cursor: 'pointer'
          }}
        >Curved</button>
        <button
          onClick={() => setLineType('linear')}
          style={{
            padding: '6px 10px',
            background: lineType === 'linear' ? '#111' : '#f2f2f2',
            color: lineType === 'linear' ? 'white' : '#111',
            border: '1px solid #ddd', borderRadius: 6, cursor: 'pointer'
          }}
        >Straight</button>
      </div>

      {/* Full-screen-ish chart */}
      <div style={{ height: '80vh' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="ts"
              domain={xDomain}
              tickFormatter={(ts) => new Date(ts).getFullYear()}
              label={{ value: 'Year', position: 'insideBottom', offset: -5 }}
            />
            <YAxis
              type="number"
              domain={[1, 5]}           // your requested scale
              tickCount={9}
              label={{ value: 'Rating', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip content={<AlbumTooltip />} />
            <Legend />

            {/* Dots only; prevent Scatter from creating legend entries */}
            {byGroup.filter(([name]) => visible[name]).map(([name, data]) => (
              <Scatter
                key={`dots-${name}`}
                name={name}
                data={data}
                dataKey="avg_rating"
                fill={colorFor(name, data[0]?.family)}
                shape="circle"
                legendType="none"    // 👈 stops duplicate legend labels
              />
            ))}

            {/* One set of lines; these create the SINGLE legend entry per group */}
            {byGroup.filter(([name]) => visible[name]).map(([name, data]) => (
              <Line
                key={`line-${name}`}
                name={name}
                data={data}
                type={lineType}       // 'monotone' or 'linear'
                dataKey="avg_rating"
                stroke={colorFor(name, data[0]?.family)}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div style={{ marginTop: 8 }}>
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
