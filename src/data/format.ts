export function number(n: number, places = 2) {
  return n.toLocaleString("ko-KR", { maximumFractionDigits: places });
}

export function money(value: number) {
  // Use large Korean denominations for total GDP, retaining raw USD in the database.
  if (value >= 1e12) {
    const total = Math.round(value / 1e8);
    const remainder = total % 10000;
    return (
      number(Math.floor(total / 10000)) +
      "조" +
      (remainder ? " " + number(remainder) + "억" : "") +
      " 달러"
    );
  }
  if (value >= 1e8) return number(value / 1e8, value >= 1e10 ? 0 : 2) + "억 달러";
  return number(value / 1e4, 0) + "만 달러";
}
