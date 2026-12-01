import { useState } from 'react';

import { TODAY } from '@/data/readingLog';

// The month a page is showing, starting on this one, with a step back or
// forward. Shared by the calendar, the month's painting and the board.
export function useMonthStepper() {
  const [year, setYear] = useState(Number(TODAY.slice(0, 4)));
  const [month, setMonth] = useState(Number(TODAY.slice(5, 7)) - 1);
  const atToday = year === Number(TODAY.slice(0, 4)) && month === Number(TODAY.slice(5, 7)) - 1;

  const step = (by: number) => {
    const next = new Date(Date.UTC(year, month + by, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth());
  };

  return { year, month, atToday, step };
}
