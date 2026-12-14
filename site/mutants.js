// Bugs you can plant with one click. Each is a one-line change to the real source file.
// The page and `npm test` apply the same text change and run every case against the result.

export const MUTANTS = [
  { id: 'deductible', title: 'Forget the deductible', file: 'rules.js',
    find: 'Math.min(total - cov.deductible, cov.limit)', replace: 'Math.min(total, cov.limit)' },
  { id: 'late', title: 'Late reports slip through', file: 'rules.js',
    find: 'late <= 30,', replace: 'late <= 60,' },
  { id: 'cancelled', title: 'Cancelled policies stay live', file: 'rules.js',
    find: 'const end = policy.cancelled_on ? Date.parse(policy.cancelled_on) : Date.parse(policy.period_end);', replace: 'const end = Date.parse(policy.period_end);' },
  { id: 'flags', title: 'Flags stop blocking', file: 'rules.js',
    find: "add('flags', flags.length === 0,", replace: "add('flags', true," },
  { id: 'limit', title: 'Limit check off by one', file: 'rules.js',
    find: 'rec.amount <= authorityLimit,', replace: 'rec.amount < authorityLimit,' },
  { id: 'gradual', title: 'Slow leaks read as sudden', file: 'reader.js',
    find: "if (peril === 'water' && has('gradual'))", replace: "if (peril === 'water' && false)" },
];

// Apply one mutant to the two source files. Throws if the line is gone, so a refactor can't silently
// turn a planted bug into a no-op.
export function mutate(sources, m) {
  const src = sources[m.file];
  if (!src.includes(m.find)) throw new Error(`mutant ${m.id}: line not found in ${m.file}`);
  const line = src.slice(0, src.indexOf(m.find)).split('\n').length;
  return { ...sources, [m.file]: src.replace(m.find, m.replace), line };
}
