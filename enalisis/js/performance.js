document.addEventListener('DOMContentLoaded', () => {
  const range = document.getElementById('time-range');
  const selectedRange = document.querySelector('[data-selected-range]');
  const rangeLabels = {
    '24h': { label: 'Last 24 hours', caption: 'the last 24 hours' },
    '7d': { label: 'Last 7 days', caption: 'the last 7 days' },
    '30d': { label: 'Last 30 days', caption: 'the last 30 days' },
  };

  range?.addEventListener('change', () => {
    const selected = rangeLabels[range.value];
    if (!selected) return;
    if (selectedRange) selectedRange.textContent = selected.label;
    document.querySelectorAll('[data-range-label]').forEach(label => {
      label.textContent = selected.caption;
    });
  });
});
