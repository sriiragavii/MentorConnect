export function formatDate(dateString) {
  if (!dateString) return '—';
  // Parse YYYY-MM-DD as local date to avoid timezone shifts
  const parts = dateString.split('-');
  if (parts.length === 3) {
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const date = new Date(year, month, day);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return dateString;
}

export function getStatusClass(status) {
  if (status === 'Completed') return 'badge badge-success';
  if (status === 'In Progress') return 'badge badge-info';
  return 'badge badge-warning';
}
