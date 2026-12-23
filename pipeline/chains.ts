// Named supermarket chains, found in PriceCatcher premise names.
const CHAINS: [RegExp, string][] = [
  [/\bAEON\b/, 'AEON'],
  [/\bGIANT\b/, 'Giant'],
  [/\b99 ?SPEED ?MART\b/, '99 Speedmart'],
  [/\bLOTUS'?S?\b|\bTESCO\b/, "Lotus's"],
  [/\bMYDIN\b/, 'Mydin'],
  [/\bJAYA GROCER\b/, 'Jaya Grocer'],
  [/\bVILLAGE GROCER\b/, 'Village Grocer'],
  [/\bNSK\b/, 'NSK'],
  [/\bECONSAVE\b/, 'Econsave'],
  [/\bTF VALUE\b/, 'TF Value'],
];

export function chainOf(premiseName: string): string | null {
  const name = premiseName.toUpperCase();
  return CHAINS.find(([re]) => re.test(name))?.[1] ?? null;
}
