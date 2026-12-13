// Shared preprocessing for model training and inference.
const stop = new Set(
  'a an the this that these those and or of in for at on by to with about from him his he i me my you your it is does did can could would has have was din dins sabic s please show tell give what which how why when do ist er ihn ihm sein seine seinen seiner die der den dem des das und oder auch ein eine einen einer von in im am für bei aus mit auf über zu zum hat hast es mir mich du ihr sich kann kannst erzaehl erzahl erzaehle zeig zeige mal bitte welche welchen welcher wie wo warum wann so noch mehr alles'
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(' '),
);

/** @param {string} input */
export function tokens(input) {
  const words =
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replaceAll('ß', 'ss')
      .match(/[a-z0-9]+/g) || [];
  const result = words.filter((word) => !stop.has(word));
  // Distinguish “show me his work” from “how does it work?”.
  if (result.length === 1 && result[0] === 'work' && words.includes('how')) return ['how work'];
  // Preserve short questions that consist entirely of function words.
  return [...new Set(result.length ? result : words.length ? [words.join(' ')] : [])];
}
