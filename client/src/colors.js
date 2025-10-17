export const colorMap = {
  beatles: { main: '#000', sub: '#000' },
  mccartney: { main: 'hsl(210,60%,30%)', sub: 'hsl(210,60%,55%)' },
  harrison:  { main: 'hsl(140,60%,30%)', sub: 'hsl(140,60%,55%)' },
  lennon:    { main: 'hsl(0,65%,40%)',   sub: 'hsl(0,65%,60%)' },
  ringo:     { main: 'hsl(280,60%,40%)', sub: 'hsl(280,60%,60%)' }
};
export function colorFor(group, fam) {
  if (group === 'The Beatles') return '#000';
  const f = colorMap[fam] ?? { main: '#555', sub: '#888' };
  const low = group.toLowerCase();
  return (low.includes('wings') || low.includes('wilburys')) ? f.sub : f.main;
}
