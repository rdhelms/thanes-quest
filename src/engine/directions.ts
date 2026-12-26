// Stage directions: what a line says outside its quotation marks.

/** Is a quotation mark opened inside another, or never shut: two lines run together that were not made to be? */
export function misquoted(text: string): boolean {
  let open = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '"') continue;
    if (open && /\s/.test(text[i - 1] ?? '')) return true;
    open = !open;
  }
  return open;
}

/** The line without what cannot be so just now: the clause that has it, or the whole sentence where it opens with it. */
export function without(text: string, not: RegExp[]): string {
  const wrong = (s: string): boolean => not.some((re) => re.test(s));
  const parts = text.split(/("[^"]*"?)/);
  const kept = parts.map((part, i) => {
    if (i % 2 || !wrong(part)) return part;
    return part.replace(/[^.!?]+(?:[.!?]+|$)\s*/g, (sentence) => {
      if (!wrong(sentence)) return sentence;
      const [, body, end] = /^([\s\S]*?)([.!?,:]*\s*)$/.exec(sentence)!;
      const [first, ...rest] = body.split(/,(?= )/);
      // What leads into speech, or says whose it was, has to stay.
      if (wrong(first)) return /[,:]\s*$/.test(end) || /\bsays\b/.test(first) ? sentence : /^\s*/.exec(sentence)![0];
      return [first, ...rest.filter((c) => !wrong(c))].join(',') + end;
    });
  });
  return kept.join('').replace(/ {2,}/g, ' ').replace(/ +\n/g, '\n').trim() || text;
}
