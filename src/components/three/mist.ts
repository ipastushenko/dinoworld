/** How thick the morning mist is at an hour of the day: it rises before dawn and melts by ten. */
export function mistAt(hour: number): number {
  if (hour < 3.5 || hour > 10.5) return 0;
  if (hour < 5.5) return (hour - 3.5) / 2;
  if (hour < 7.5) return 1;
  return Math.max(0, 1 - (hour - 7.5) / 3);
}
