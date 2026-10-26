export const naira = (kobo) =>
  `₦${(kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;

export const getImageUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('http')) return url; // Already a full URL
  
  // If it's a relative path like /uploads/..., prepend the backend URL
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const serverBase = apiBase.replace('/api', '');
  return `${serverBase}${url}`;
};