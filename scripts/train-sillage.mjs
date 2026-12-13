// Run with node scripts/train-sillage.mjs. All examples are editorial, never visitor input.
// Small supervised bag-of-words network: embedding bag -> tanh -> softmax.
import { writeFileSync } from 'node:fs';
import { tokens } from '../src/archive/tokens.mjs';

const examples = {
  tour: "take me on a tour|guided visit|director's cut|director mode|show me around|start the tour|guide me|play the narration|din's voice|listen to his voice|hear him speak|audio guide|starte die führung|führung|rundgang|führ mich durch das archiv|stimme|stimme hören|erzähl mir die geschichte|tour starten|vorlesen|sprich mit mir|vertonung|directors cut|rundführung",
  overview:
    'direct mode|overview|summary|quick view|skip the intro|all chapters|plain text|direktmodus|übersicht|alles auf einen blick|kurzfassung|zusammenfassung|kapitel anzeigen|alle kapitel|ohne animationen|schnellansicht',
  contact:
    'contact|how do I reach him|reach out|where can i reach din|where can i contact din|where can i get in touch|where can i connect|where can i find his contact details|connect with din|linkedin|email|e-mail|contact links|send a message|write to din|get in touch|hire din|kontakt|kontaktieren|wie erreiche ich ihn|erreichen|anschreiben|zusammenarbeiten|ihm schreiben|kontakt aufnehmen|kontaktdaten|mail|anfragen|engagieren|nachricht schicken|vernetzen',
  education:
    'what did he study|where did he study|studied|degree|education|educational background|school|college|university|training|qualifications|diploma|academic background|what is his educational background|ich interessiere mich für dins ausbildung|erzähl mir etwas über die ausbildung von din|apprenticeship|ausbildung|abschluss|schule|studium|studiert|ims|ausgebildet|gelernt|wo war er in der schule|diplom|lehre|universität|qualifikationen|schulischer werdegang|informatikmittelschule',
  bank: 'st galler kantonalbank|sgkb|bank|banking|reporting|reporting interface|leanix|admin interface|what did he do at the bank|chart js|financial sector|was macht er bei der bank|was hat er bei der bank gemacht|kantonalbank|st.galler kantonalbank|bankpraktikum|bank gearbeitet|praktikum bei der sgkb|reporting anwendung|finanzsektor|wo hat er chart.js verwendet|banking projects|bank internship',
  experience:
    'where did din work|where has din been working|where did he work before|where has he worked so far|where has he worked|work history|work experience|experience|work background|employers|internships|internship|previous roles|career|job history|companies|jobs|professional experience|cv|resume|places he worked|employment|experience as a developer|professional background|where was he employed|wo hat din gearbeitet|arbeitgeber|erfahrung|erfahrungen|beruf|beruflich|berufserfahrung|berufliche laufbahn|werdegang|lebenslauf|praktika|praktikum|firmen|unternehmen|angestellt|jobs|stationen|arbeitserfahrung|karriere|wo arbeitet er|wer ist sein arbeitgeber|wer waren seine arbeitgeber|wo war er tätig|bisher gearbeitet|bisherige arbeit',
  navbar:
    'sticky navbar|navbar|sticky|navigation bar|navigation|wie funktioniert die navigation|scroll indicator|marker|menu|reading position|underlining links|scrolling|sticky navigation|sticky navbar project|sticky navbar built|how does the marker work|navigationsleiste|menü|markierung|scrollposition|leseposition|scrollen|indikator|bewegte linie',
  cars: 'cars|car|corvette|corvettes|c5|c6|automotive engineering|american v8|headlights|silhouettes|automobiles|sports cars|automotive|car design|automotive design|autos|auto|welche autos mag er|welche autos interessieren din|autos mag din|auto design|fahrzeug|fahrzeuge|automobil|scheinwerfer|motoren|motor|wagen|sportwagen|automobile|silhouetten|autos interessieren ihn|fahrzeugtechnik|v8|c5 und c6',
  silver:
    'jewellery|jewelry|silver|engraving|engraved|ds logo|monogram|initials|jewels|silver design|logo|schmuck|silber|ds|monogramm|gravur|eingraviert|initialen|graviert|silberschliff|schmuckdesign',
  collection:
    'perfume collection|collection|which perfumes|which fragrances|which perfumes does din own|favorite perfume|favourite scent|what perfume does he wear|what does he wear|owned bottles|sammlung|parfumsammlung|duftsammlung|lieblingsduft|lieblingsparfum|welches parfum hat din|welche düfte|welche parfums|welches parfum trägt er|welchen duft trägt er|welche besitzt er|welche hat er|welchen duft mag er|zeig mir das duftarchiv|duftarchiv|parfums die er besitzt|parfümsammlung|welche flakons hat er|was trägt er',
  fragrance:
    'fragrance|scent|niche perfume|perfume|perfumes|perfumes and scents|smell|drydown|vanilla|amber|fragrances|why perfume|scent on a sleeve|niche fragrances|düfte|duft|parfüm|parfum|parfums|nischenparfum|nischendüfte|geruch|vanille|ausklang|warum parfum|warum mag er düfte|riecht',
  automation:
    'ai|artificial intelligence|ai and automation|automation|machine learning|date extraction|workflow|automated|what does he think about AI|automate|next friday|artificial intelligence projects|ki|künstliche intelligenz|intelligenz|automation|automatisierung|automatisieren|künstlicher intelligenz|nächsten freitag|maschinelles lernen|prüfschritt|ki projekte|ai projects|his ai projects|ki projekt|ai ideas|automation projects|workflows',
  bottle:
    'how was the bottle built|bottle|perfume bottle|how was this built|how this website was built|how did he make the website|what powers this site|nozzle|pump|spray|glass|atomizer|flacon|how does it work|inside the archive|how was the archive made|wer hat diese webseite gemacht|how did he build this site|how did he create this website|wie entstand der flakon|flakon|wie wurde diese seite gebaut|wie funktioniert die website|wie ist das archiv entstanden|wie funktioniert das|wie hast du das gemacht|wie hat er die seite entwickelt|wie ist die seite entstanden|wie wurde diese website umgesetzt|wie funktioniert diese seite|sprühkopf|sprüher|glas|düse|parfümflasche|parfumflasche|sprühstoss|pumpe|wie wurde das gemacht|entstehung der website',
  particles:
    'particle system|droplets|particles|three js|shaders|webgl|gpu|mist|trail|motion|cursor|mouse trail|how do particles work|spray animation|partikel|tropfen|schweif|spur|partikelsystem|maus|duftwolke|nebel|mauszeiger|animationen|animation|shader|moleküle|duftspur',
  projects:
    "projects|selected work|what has he built|show me din's work|his work|what did he build|what has he made|work samples|show me his projects|portfolio|repos|repositories|github|examples of his work|what did din create|show me the code|projekte|projekt|was hat er gebaut|zeig mir dins arbeit|zeig mir dins projekte und arbeit|welche projekte hat din umgesetzt|zeig mir dins projekte|seine arbeit|arbeitsproben|was hat er entwickelt|was hat er programmiert|quellcode|repository|referenzen|was hat er gemacht|eigene projekte|zeige mir seine werke",
  interests:
    'hobbies|interests|personal archive|personal interests|what inspires him|passions|spare time|outside work|interested in|what does he like|in his free time|what are his interests|leisure|design|what does he do for fun|was macht er in seiner freizeit|was macht din in der freizeit|was macht er in seiner freien zeit|what does he enjoy|interessen|hobbys|hobbie|hobby|persönliches archiv|leidenschaften|leidenschaft|was mag er|was gefällt ihm|was interessiert ihn|freizeit|neben der arbeit|ausserhalb der arbeit|privatinteressen|was begeistert din|was inspiriert ihn',
  intro:
    'who is din|who is he|hello|hi|hey|introduce din|about din|about him|tell me about din sabic|where is he based|where is he from|who are you|who is this person|who made this website|what does din do|where is din located|where does he live|where is he based|location|hallo|hoi|grüezi|salü|wer ist din|wer ist er|wer bist du|woher kommt er|wo lebt er|erzähl mir von din|über din|standort|wo wohnt er|stell ihn vor|was macht er|was macht din|wer ist das|st gallen|wer ist din sabic|erzähl mal was über din sabic|erzähl mir etwas über din|wer bist du und was kannst du|was kannst du mir über din erzählen|was kannst du mir über ihn erzählen|was kannst du über din sagen|kannst du mir was über din erzählen|wer ist das hier|wem gehört diese seite|wem gehört die website|who owns this site|was macht din sabic beruflich|tell me more about din|introduce yourself|tell me something about him',
  skills:
    'skills|engineering|technical skills|technologies|technology|tech stack|stack|coding|programming|frameworks|languages for programming|programming languages|what languages can he code in|coding languages|what can he do|what can din do|what is his experience with react|what stack powers this website|what’s the stack behind this website|wie gut kennt er react|typescript|javascript|sql|react|next js|scss|css|frontend|fullstack|jest|vitest|redux|development tools|git|what tools does he use|worauf ist er spezialisiert|spezialisiert|spezialgebiet|what is his specialty|womit programmiert er|frontend developer skills|programmiert|technische fähigkeiten|fähigkeiten|kenntnisse|was kann din|was beherrscht er|technologien|programmiersprachen|programmieren|techniken|kennt er react|was nutzt er|tools|kompetenzen|stärken|technik|welche sprachen programmiert er|womit arbeitet er|welche technologien nutzt die website',
  shop: 'shopify|mystery vision|storefront|online store|website optimization|ecommerce|shop|what did he do at mystery vision|onlineshop|webshop|shopify shop|optimierung|was macht din bei shopify|was hat er bei mystery vision gemacht|shopify erfahrung|mystery vision gearbeitet|frontend at mystery vision',
  cms: 'vermando|cms|content management|content updates|data maintenance|manual testing|website content|first internship|vermando ag|was macht er bei vermando|was hat din bei vermando gemacht|datenpflege|manuelle tests|webinhalte|erstes praktikum|inhalte pflegen',
  languages:
    'what languages does he speak|languages|german|english|spoken languages|speak|which languages|was spricht er für sprachen|sprachen|welche sprachen spricht er|deutsch|englisch|spricht er deutsch|fremdsprachen|sprachkenntnisse',
  availability:
    'available|availability|looking for work|open to work|job search|remote|hybrid|junior position|open for hire|looking for a job|verfügbar|verfügbarkeit|jobsuche|sucht er eine stelle|neue stelle|offen für angebote|sucht er einen job|junior stelle|wann kann er anfangen|einstieg|homeoffice',
  notes:
    'top notes|notes|lemon|mandarin|bergamot|citrus|heart note|base notes|fragrance notes|which notes|five notes|duftnoten|noten|kopfnote|kopfnoten|basisnote|herznote|zitrone|mandarine|bergamotte|zitrus|safran|kardamom|zeder',
  liquid:
    'liquid|refill|empty|fragrance level|fill level|water|refill bottle|how much is left|remaining|drops left|flüssigkeit|füllstand|nachfüllen|auffüllen|leer|wasser|bewegt sich|füllmenge|verbraucht|flüssigkeit im flakon',
  assistant:
    'sillage ai|sillage|what can you do|how does the chat work|chatbot|assistant|your model|chat|what ai is this|who is sillage|was kannst du|was ist sillage|was für eine ki bist du|wie funktioniert sillage ai|was kann man hier machen|was kann ich hier machen|was gibt es hier|wie funktioniert der chat|was bist du|modell|assistent|welche ki wird verwendet|datenschutz|privacy',
  portfolio:
    'personal portfolio|portfolio project|classic portfolio|components|component boundaries|portfolio architecture|portfolio website|classic site|portfolio source|persönliches portfolio|klassisches portfolio|komponenten|aufbau des portfolios|wie wurde das portfolio erstellt|how was the portfolio built|komponentenstruktur',
  unknown:
    'weather|news|age|how old is din|salary|home address|family|capital|president|football|politics|pizza|sister|dog|girlfriend|relationship|birthday|favorite color|what is the capital of france|hauptstadt|geboren|wie viel verdient er bei der bank|temperature|tell me a joke|tell me a story|write code|price|how much does he earn|today|is he married|future|parents|job offer amount|recommend a perfume|wetter|geld|alter|wie alt ist er|was verdient er|gehalt|familie|kinder|freundin|lieblingsfarbe|geburtstag|hund|heute|morgen|fussball|politik|witz|witz erzählen|zukunft|eltern|adresse|empfiehl mir ein parfum|wer hat gewonnen|schreibe mir code|wie teuer|was kostet|wann geboren|ist er verheiratet|welches auto fährt er|which car does he own|what car does he drive|what is his favourite car|lieblingsauto',
};

let seed = 37;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const labels = Object.keys(examples);
const words = new Map();
const samples = [];
for (const [i, phrases] of Object.values(examples).entries()) {
  for (const phrase of phrases.split('|')) {
    const input = tokens(phrase).map((token) => {
      if (!words.has(token)) words.set(token, words.size);
      return words.get(token);
    });
    if (input.length) samples.push({ input, label: i });
  }
}
const width = 32;
const matrix = (n) =>
  Array.from({ length: n }, () => Array.from({ length: width }, () => 0.25 * (random() - 0.5)));
const embeds = matrix(words.size),
  output = matrix(labels.length);
for (let epoch = 0; epoch < 95; epoch++) {
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }
  const rate = 0.14 / (1 + epoch / 50);
  for (const { input, label } of samples) {
    const scale = 1 / Math.sqrt(input.length);
    const hidden = Array.from({ length: width }, (_, j) =>
      Math.tanh(input.reduce((sum, id) => sum + embeds[id][j], 0) * scale),
    );
    const scores = output.map((row) => Math.exp(row.reduce((s, w, j) => s + w * hidden[j], 0)));
    const total = scores.reduce((a, b) => a + b, 0);
    const gradient = Array(width).fill(0);
    output.forEach((row, k) => {
      const err = (scores[k] / total - (k === label ? 1 : 0)) * rate;
      for (let j = 0; j < width; j++) {
        gradient[j] += row[j] * err;
        row[j] -= hidden[j] * err;
      }
    });
    for (const id of input) {
      for (let j = 0; j < width; j++) embeds[id][j] -= gradient[j] * (1 - hidden[j] ** 2) * scale;
    }
  }
}
const bytes = (matrix) =>
  Buffer.from(matrix.flat().map((n) => Math.round(Math.max(-127, Math.min(127, n * 48))))).toString(
    'base64',
  );
const model = {
  labels,
  words: [...words.keys()],
  width,
  scale: 48,
  embeds: bytes(embeds),
  output: bytes(output),
};
writeFileSync(
  new URL('../src/archive/intent.json', import.meta.url),
  JSON.stringify(model, null, 2) + '\n',
);
console.log(samples.length + ' examples, ' + words.size + ' tokens, ' + labels.length + ' classes');
