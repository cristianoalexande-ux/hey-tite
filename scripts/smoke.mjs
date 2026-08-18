const base = process.env.API_URL || 'http://localhost:3000';
try {
  const r = await fetch(`${base}/api/health`);
  if (!r.ok) throw new Error(`Health falhou: ${r.status}`);
  const h = await r.json();
  console.log('HEY TITI health:', h);
  if (!h.ok) process.exit(1);
} catch (err) {
  console.error('Falha ao conectar no endpoint de health:', err.message);
  process.exit(1);
}
