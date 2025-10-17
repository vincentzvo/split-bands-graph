import axios from 'axios';
const API = import.meta.env.VITE_API_URL || 'http://localhost:5175';
export async function fetchAlbums() {
  const { data } = await axios.get(`${API}/api/albums`);
  return data.filter(r => r.year && r.avg_rating);
}
