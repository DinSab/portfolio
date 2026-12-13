import { classify, interpret } from './inference';
import { isCompletion, maxHistory, maxQuestion, type Exchange } from './chat-contract';

export type Action =
  | { kind: 'openProject'; project: 'portfolio' | 'navbar' | 'archive' }
  | { kind: 'navigateToChapter'; chapter: 0 | 1 | 2 | 3 | 4; detail: 0 | 1 | 2 }
  | {
      kind:
        'openContact' | 'openDirectMode' | 'startDirectorsCut' | 'showExperience' | 'openAutomotiveScene';
    };
// No URLs, model-supplied labels, selectors or unbounded arguments.
export function valid(a: unknown): a is Action {
  if (!a || typeof a !== 'object' || Array.isArray(a) || Object.getPrototypeOf(a) !== Object.prototype)
    return false;
  const item = a as Record<string, unknown>,
    keys = Object.keys(item).sort().join(',');
  switch (item.kind) {
    case 'openProject':
      return keys === 'kind,project' && ['portfolio', 'navbar', 'archive'].includes(item.project as string);
    case 'navigateToChapter':
      return (
        keys === 'chapter,detail,kind' &&
        [0, 1, 2, 3, 4].includes(item.chapter as number) &&
        [0, 1, 2].includes(item.detail as number)
      );
    default:
      return (
        keys === 'kind' &&
        [
          'openContact',
          'openDirectMode',
          'startDirectorsCut',
          'showExperience',
          'openAutomotiveScene',
        ].includes(item.kind as string)
      );
  }
}
type RecordItem = [answer: string, de: string, label: string, labelDE: string, action: Action];
const chapter = (chapter: 0 | 1 | 2 | 3 | 4, detail: 0 | 1 | 2 = 0): Action => ({
  kind: 'navigateToChapter',
  chapter,
  detail,
});
// Adapted from the published facets, profile and the archive's actual implementation.
const records = {
  tour: [
    'Din’s AI voice can guide you through five notes, from Selected Work to the Personal Archive. Start the tour when you’re ready to listen.',
    'Dins KI-Stimme führt durch fünf Duftnoten, von den Projekten bis zum persönlichen Archiv. Du bestimmst, wann es losgeht.',
    'Play tour with AI voice',
    'Tour mit KI-Stimme starten',
    { kind: 'startDirectorsCut' },
  ],
  overview: [
    'Direct mode puts projects, work history and contact links on one page.',
    'Im Direktmodus findest du Projekte, Berufserfahrung und Kontakt auf einer Seite.',
    'Open Direct mode',
    'Direktmodus öffnen',
    { kind: 'openDirectMode' },
  ],
  contact: [
    'You can reach Din on LinkedIn or explore his public work on GitHub. Both links are in Direct mode.',
    'Du erreichst Din über LinkedIn. Seine öffentlichen Projekte findest du auf GitHub. Beide Links stehen im Direktmodus.',
    'Show contact links',
    'Kontaktlinks zeigen',
    { kind: 'openContact' },
  ],
  education: [
    'Din’s public profile mentions an IMS background in application development. It doesn’t list a specific diploma.',
    'Dins öffentliches Profil nennt einen IMS-Hintergrund mit Schwerpunkt Applikationsentwicklung. Ein konkreter Abschluss ist dort nicht angegeben.',
    'Show contact links',
    'Kontaktlinks zeigen',
    { kind: 'openContact' },
  ],
  bank: [
    'At St.Galler Kantonalbank, Din built an internal reporting interface using React, TypeScript and Chart.js. He also worked on an admin interface.',
    'Bei der St.Galler Kantonalbank entwickelte Din eine interne Reporting-Oberfläche mit React, TypeScript und Chart.js. Er arbeitete auch an einer Admin-Oberfläche mit.',
    'Explore St.Galler Kantonalbank',
    'St.Galler Kantonalbank öffnen',
    chapter(1, 1),
  ],
  experience: [
    'Din’s experience spans web content at Vermando, internal reporting at St.Galler Kantonalbank and frontend work on a Shopify store at Mystery Vision.',
    'Bei Vermando pflegte Din Webinhalte. Bei der St.Galler Kantonalbank entwickelte er internes Reporting, bei Mystery Vision arbeitete er am Frontend eines Shopify-Shops.',
    'Explore Experience',
    'Berufserfahrung öffnen',
    { kind: 'showExperience' },
  ],
  navbar: [
    'In Sticky Navbar, a fine marker follows the reading position. Clicking a link sends it straight to the destination while the page is still moving.',
    'In Sticky Navbar folgt eine feine Markierung der Leseposition. Bei einem Klick springt sie direkt zum Ziel, während die Seite noch scrollt.',
    'Open Sticky Navbar',
    'Sticky Navbar öffnen',
    { kind: 'openProject', project: 'navbar' },
  ],
  cars: [
    'Look at how the bonnet meets the headlights. The Corvette C5 conceals them. On the C6 they’re visible, changing the whole expression of the car. Din compares the two in his personal archive.',
    'Schau auf den Übergang von der Haube zu den Scheinwerfern. Bei der Corvette C5 sind sie verborgen, bei der C6 sichtbar. Din zeigt im persönlichen Archiv, wie sehr dieses Detail den Ausdruck verändert.',
    'Compare the two silhouettes',
    'Silhouetten vergleichen',
    { kind: 'openAutomotiveScene' },
  ],
  silver: [
    'Turn a piece of worked silver and a thin edge catches the light. That observation shaped the DS engraving. Its bevels catch moving reflections as you tilt the bottle.',
    'Wenn du ein Stück Silber drehst, fängt eine schmale Kante das Licht ein. Diese Beobachtung steckt in der DS-Gravur. Ihre Kanten spiegeln das Licht beim Drehen.',
    'Explore The cut in silver',
    'Silberschliff entdecken',
    chapter(4, 2),
  ],
  collection: [
    'Din hasn’t published a list of his bottles here. Din writes about the trace of a fragrance on a sleeve, hours after the first spray.',
    'Din hat hier keine Liste seiner Flakons veröffentlicht. Im Archiv beschreibt Din die Spur eines Dufts am Ärmel, Stunden nach dem Sprühen.',
    'Read The drydown',
    'Ausklang entdecken',
    chapter(4),
  ],
  fragrance: [
    'For Din, the interesting part comes hours later. A trace stays on a sleeve after the opening fades. In his personal archive, vanilla and amber carry that quieter moment.',
    'Din interessiert der Moment Stunden später, wenn die Kopfnote längst verflogen ist und der Duft noch am Ärmel haftet. Im persönlichen Archiv stehen Vanille und Amber für diesen leisen Ausklang.',
    'Enter Personal Archive',
    'Persönliches Archiv öffnen',
    chapter(4),
  ],
  automation: [
    'Din explores a small but tricky question. When someone writes “next Friday”, which date should an assistant choose? His archive sketches a review step before anything gets scheduled.',
    'Was meint jemand mit „nächsten Freitag“? Din skizziert im Archiv einen Prüfschritt, der die unklare Stelle zeigt, bevor ein Termin entsteht.',
    'Explore AI & Automation',
    'KI und Automation öffnen',
    chapter(3, 1),
  ],
  bottle: [
    'The nozzle is part of a 3D model. As the pump moves, the spray starts at its actual opening. Thousands of droplets spread out, then gather into the five chapters of Din’s archive.',
    'Die Düse gehört zum 3D-Modell. Wenn sich die Pumpe bewegt, folgt der Sprühstoss ihrer Öffnung. Tausende Tropfen breiten sich aus und sammeln sich in den fünf Kapiteln des Archivs.',
    'Step inside the archive',
    'Ins Archiv eintauchen',
    { kind: 'openProject', project: 'archive' },
  ],
  particles: [
    'Din uses React and TypeScript for interfaces. Here, the spray uses Three.js and WebGL. Each droplet has a starting angle, depth and speed. A shader turns those values into a moving trail.',
    'Din entwickelt Oberflächen mit React und TypeScript. Hier entsteht der Nebel mit Three.js und WebGL. Ein Shader berechnet die Spur jedes Tropfens aus Winkel, Tiefe und Geschwindigkeit.',
    'See the particle system',
    'Partikelsystem ansehen',
    chapter(2, 2),
  ],
  projects: [
    'Two places to start are Din’s personal portfolio and Sticky Navbar. The first brings his work together. The second studies how a small detail can help you keep your place on a page.',
    'Zwei gute Einstiegspunkte sind Dins Portfolio und Sticky Navbar. Das Portfolio bündelt seine Arbeit. Sticky Navbar zeigt, wie eine kleine Markierung beim Lesen Orientierung gibt.',
    'Explore Selected Work',
    'Projekte öffnen',
    { kind: 'openProject', project: 'portfolio' },
  ],
  interests: [
    'Din’s personal archive brings together niche perfume, Corvette silhouettes and the play of light on silver. Start with the fragrance and follow the three details.',
    'Im persönlichen Archiv verbindet Din Nischenparfums, die Silhouetten der Corvette und Licht auf Silber. Beginne mit dem Duft und folge den drei Details.',
    'Enter Personal Archive',
    'Persönliches Archiv öffnen',
    chapter(4),
  ],
  intro: [
    'I’m Sillage, the curator of this archive. Din Sabic is a software developer in St. Gallen, Switzerland. I can guide you through his work, interests and the way this site was made.',
    'Ich bin Sillage und führe dich durch dieses Archiv. Din Sabic ist Softwareentwickler in St. Gallen. Du kannst mich nach seinen Projekten, Interessen und der Entstehung der Seite fragen.',
    'Show the overview',
    'Übersicht öffnen',
    { kind: 'openDirectMode' },
  ],

  skills: [
    'Din builds interfaces with React, Next.js and TypeScript. His toolkit also includes JavaScript, CSS, SQL, Git, Chart.js, Redux, Jest and Vitest.',
    'Din entwickelt Oberflächen mit React, Next.js und TypeScript. Zu seinen Werkzeugen gehören auch JavaScript, CSS, SQL, Git, Chart.js, Redux, Jest und Vitest.',
    'Explore Engineering',
    'Engineering öffnen',
    chapter(2),
  ],
  shop: [
    'At Mystery Vision, Din worked on a Shopify storefront in January and February 2026. He made frontend changes, fixed bugs and looked into page performance.',
    'Im Januar und Februar 2026 arbeitete Din bei Mystery Vision an einem Shopify-Shop. Er passte das Frontend an, behob Fehler und untersuchte die Ladeleistung.',
    'Visit Mystery Vision',
    'Mystery Vision ansehen',
    chapter(1),
  ],
  cms: [
    'During his internship at Vermando in September and October 2022, Din updated web content, tested changes manually and maintained data in the CMS.',
    'Im September und Oktober 2022 pflegte Din während seines Praktikums bei Vermando Webinhalte und Daten im CMS. Änderungen prüfte er von Hand.',
    'Explore Vermando',
    'Vermando ansehen',
    chapter(1, 2),
  ],
  languages: [
    'Din lists German and English. You can also hear his guided tour in either language.',
    'Din spricht Deutsch und Englisch. Seine Führung gibt es ebenfalls in beiden Sprachen.',
    'Show contact links',
    'Kontaktlinks zeigen',
    { kind: 'openContact' },
  ],
  availability: [
    'Din’s profile mentions junior frontend and full-stack roles, preferably in Switzerland. He’s open to remote or hybrid work. Ask him directly about a start date.',
    'Laut seinem Profil sucht Din einen Einstieg in die Frontend- oder Fullstack-Entwicklung, bevorzugt in der Schweiz. Remote oder hybrid kommt infrage. Den möglichen Starttermin erfährst du direkt bei ihm.',
    'Contact Din',
    'Din kontaktieren',
    { kind: 'openContact' },
  ],
  aiFit: [
    'Din could be a good fit if you need to add AI features to a web app. This archive integrates OpenAI with a local fallback. Din also built a React and TypeScript reporting tool at St.Galler Kantonalbank. His public projects don’t establish experience training or running large models in production.',
    'Din könnte gut passen, wenn ihr KI in eine Webanwendung integrieren wollt. Sillage kombiniert eine OpenAI-Anbindung mit einem lokalen Modell für Ausfälle. Bei der St.Galler Kantonalbank entwickelte Din ein Reporting-Tool mit React und TypeScript. Erfahrung mit dem Training oder Betrieb grosser Modelle im Produktiveinsatz ist öffentlich nicht belegt.',
    'Discuss the role with Din',
    'Mit Din über die Stelle sprechen',
    { kind: 'openContact' },
  ],
  aiWork: [
    'This chat is one example. Sillage connects to OpenAI through a server endpoint. When the service is unavailable, a small neural network in the browser matches German and English questions to reviewed answers. The portfolio repository includes the training script and tests.',
    'Ein Beispiel ist dieser Chat. Sillage bindet OpenAI über den Server an. Bei einem Ausfall ordnet ein kleines neuronales Netz im Browser deutsche und englische Fragen geprüften Antworten zu. Das Trainingsskript und die Tests findest du im Quellcode des Portfolios.',
    'Find the portfolio source',
    'Zum Portfolio-Quellcode',
    chapter(2),
  ],
  modelOps: [
    'Din’s portfolio includes a small neural network trained to classify questions in this chat. It runs locally in the browser. I can’t verify experience training, deploying or monitoring large language models at scale from his public work. Ask Din for a project that matches your requirements.',
    'Dins Portfolio enthält ein kleines neuronales Netz, das für die Zuordnung von Chatfragen trainiert wurde. Es läuft lokal im Browser. Erfahrung mit dem Training, der Bereitstellung oder der Überwachung grosser Sprachmodelle im Produktivbetrieb kann ich anhand seiner öffentlichen Arbeit nicht bestätigen. Frag Din nach einem vergleichbaren Projekt.',
    'Ask Din about your requirements',
    'Anforderungen mit Din besprechen',
    { kind: 'openContact' },
  ],
  webFit: [
    'Din’s strongest documented fit is a junior role building web interfaces with React and TypeScript. At St.Galler Kantonalbank he built an internal reporting interface with Chart.js and contributed to an admin tool. At Mystery Vision he worked on a Shopify storefront.',
    'Am besten belegt ist Dins Eignung für eine Junior-Stelle in der Webentwicklung mit React und TypeScript. Bei der St.Galler Kantonalbank entwickelte er eine Reporting-Oberfläche mit Chart.js und arbeitete an einem Admin-Tool mit. Bei Mystery Vision passte er einen Shopify-Shop an.',
    'Explore his experience',
    'Berufserfahrung ansehen',
    { kind: 'showExperience' },
  ],
  roleFit: [
    'What would Din be responsible for in this role? His public work covers React and TypeScript interfaces, internal reporting and an AI feature in this portfolio. Tell me which part of the job matters most.',
    'Welche Aufgabe soll Din in der Rolle übernehmen? Seine öffentlichen Projekte zeigen Oberflächen mit React und TypeScript, internes Reporting und eine KI-Funktion in diesem Portfolio. Welche Anforderung ist euch besonders wichtig?',
    'Discuss the role with Din',
    'Mit Din über die Stelle sprechen',
    { kind: 'openContact' },
  ],
  notes: [
    'Selected Work opens with three citrus notes. Bergamot leads to the portfolio, lemon zest to Sticky Navbar and mandarin to the archive itself. Saffron, cedarwood and cardamom follow, then vanilla and amber.',
    'Die Projekte eröffnen das Archiv mit drei Zitrusnoten. Bergamotte führt zum Portfolio, Zitronenzeste zu Sticky Navbar und Mandarine zum Archiv selbst. Es folgen Safran, Zedernholz und Kardamom, dann Vanille und Amber.',
    'Follow the citrus notes',
    'Zitrusnoten folgen',
    chapter(0),
  ],
  liquid: [
    'Each spray uses two percent of the virtual fragrance. The bottle remembers its level in this browser. Even with the last drop gone, you can keep asking questions or refill it.',
    'Jeder Sprühstoss verbraucht zwei Prozent des virtuellen Dufts. Der Flakon merkt sich seinen Füllstand in diesem Browser. Auch leer bleibt er benutzbar und lässt sich wieder auffüllen.',
    'Explore the bottle',
    'Flakon entdecken',
    { kind: 'openProject', project: 'archive' },
  ],
  assistant: [
    'I’m Sillage, the AI guide to Din’s archive. I match your question to public material on this device. I can offer a chapter or a tour, and you decide when to open it.',
    'Ich bin Sillage, der KI-Guide in Dins Archiv. Ich ordne deine Frage auf diesem Gerät den öffentlichen Inhalten zu. Ich kann dir ein Kapitel oder die Führung vorschlagen. Wann du sie öffnest, entscheidest du.',
    'See the overview',
    'Übersicht ansehen',
    { kind: 'openDirectMode' },
  ],
  portfolio: [
    'The classic portfolio brings Din’s profile, timeline and contact links together on one page. The parts live in separate React components, connected by a shared navigation bar.',
    'Das klassische Portfolio verbindet Profil, Werdegang und Kontakt auf einer Seite. Die einzelnen Bereiche sind eigene React-Komponenten mit einer gemeinsamen Navigation.',
    'Explore the portfolio',
    'Portfolio entdecken',
    { kind: 'openProject', project: 'portfolio' },
  ],
} satisfies Record<string, RecordItem>;

export type Topic = keyof typeof records;
function known(key: unknown): key is Topic {
  return typeof key === 'string' && Object.hasOwn(records, key);
}
const catalog = Object.entries(records)
  .map(([key, item]) => key + ' — ' + item[0])
  .join('\n');
const nextTopic: Partial<Record<Topic, Topic>> = {
  intro: 'projects',
  projects: 'navbar',
  navbar: 'portfolio',
  portfolio: 'bottle',
  bottle: 'particles',
  particles: 'liquid',
  liquid: 'bottle',
  interests: 'fragrance',
  fragrance: 'notes',
  notes: 'bottle',
  cars: 'silver',
  silver: 'bottle',
  experience: 'bank',
  bank: 'shop',
  shop: 'cms',
  cms: 'experience',
  skills: 'particles',
  education: 'experience',
  availability: 'contact',
  aiFit: 'aiWork',
  aiWork: 'modelOps',
  webFit: 'bank',
  modelOps: 'aiWork',
  languages: 'tour',
  overview: 'projects',
  assistant: 'overview',
};
const details: Partial<Record<Topic, [string, string]>> = {
  bank: [
    'The internship ran from August 2024 to July 2025. Din used Chart.js to visualise reporting data inside the React interface.',
    'Das Praktikum dauerte von August 2024 bis Juli 2025. In der React-Oberfläche stellte Din Reporting-Daten mit Chart.js dar.',
  ],
  automation: [
    'One idea is to keep the original request, the decision and the resulting action together. A reviewer can then trace a scheduling decision back to the exact words that prompted it.',
    'Eine Idee ist, die ursprüngliche Anfrage, die Entscheidung und die ausgelöste Aktion zusammen zu zeigen. So lässt sich nachvollziehen, welche Formulierung zum Termin geführt hat.',
  ],
  projects: [
    'There’s a third detail in Selected Work. The interactive archive itself is a WebGL study. Its atomiser and particle paths connect the introduction to the five chapters.',
    'Ein drittes Detail steckt in Selected Work. Das interaktive Archiv selbst ist eine WebGL-Studie. Sprühkopf und Partikelbahnen verbinden das Intro mit den fünf Kapiteln.',
  ],
  navbar: [
    'The marker tracks the two sections around a transition. As you scroll it lingers at one link, then slides towards the next.',
    'Die Markierung verfolgt die beiden Abschnitte an einem Übergang. Beim Scrollen bleibt sie kurz beim ersten Link und gleitet dann zum nächsten.',
  ],
};
const privateInput =
  /(password|passwort|prompt|system message|api.?key|ignore|ignorier|<|https?:|private|privat\b|instruction|verdien(t|st)|einkommen|lohn|\bearn(s|ings)?\b|gehalt|salary|adresse|address|telefonnummer|phone number|geburtsdatum|date of birth|wohnadresse|secret|geheimnis)/i;
const follow =
  /^(?:und |and )?(?:more|tell me more|go on|more detail[s]?|what else|when|when was that|can you elaborate|mehr|mehr dazu|erzähl(?:e)?(?: mir)? mehr(?: darüber| dazu)?|genauer|weiter|details|noch mehr|wann|wann war das|wie lange|und dann)[?.! ]*$/i;
function german(q: string, english: boolean) {
  if (/\b(auf deutsch|in german)\b/i.test(q)) return true;
  if (/\b(auf englisch|in english)\b/i.test(q)) return false;
  if (
    /^(was|wie|wo|wer|welch\w*|wieso|womit|woher|wann|erzähl|zeig|sprich|hat|kann|und|warum|gibt|hast|kennst|bitte|mach|mehr|hi din wie)\b/i.test(
      q,
    ) &&
    !/^was (he|din|this|the|it)\b/i.test(q)
  )
    return true;
  if (
    /\b(who|the|how|what|show|where|tell|which|about|why|when|can|does|please|his|you|take|english|is|would|could|should|we|our|looking)\b/i.test(
      q,
    )
  )
    return false;
  return (
    !english ||
    /\b(wir|suchen|suche|passt|geeignet|stelle|eignet|unsere|unser|entwickler|einstellen|integrieren|dafür)\b/i.test(
      q,
    ) ||
    /\b(der|die|das|du|ich|er|ist|mir|mich|ausbildung|projekte|erfahrung|duft|schmuck|stimme|kontakt|beruf|berufserfahrung|hallo|autos|flakon|programmiersprachen|erfahrungen|beruflich|fähigkeiten|schulbildung|laufbahn|deutsch|arbeit|sprachen|praktikum|schule|hobbys|ki|kenntnisse|interessen|spricht|technik|programmieren)\b|[äöüß]/i.test(
      q,
    )
  );
}
// The subject (AI, web, model operations) and question (fit, evidence, contact)
// are independent. Keep either model from confusing an AI job with the guide itself.
function resolveTopic(q: string, previous: Topic | undefined, key: string): Topic | undefined {
  const hiring =
    /\b(fit|suitable|suitability|role|position|candidate|hire|hiring|qualified|looking for|recommend|stellenangebot|rolle|stelle|geeignet|eignet|passt|einstellen|kandidat|suchen|suche)\b/i.test(
      q,
    );
  const ai =
    /\b(ai|ki|ml|llms?|chatbots?|chatgpt|mlops|machine learning|artificial intelligence|künstlich\w* intelligenz|maschinelles lernen|sprachmodelle?|language models?|ki(?:entwickler|integration|modell\w*))\b/i.test(
      q,
    );
  const web =
    /\b(front[ -]?end|full[ -]?stack|react|typescript|next\.?js|web|websites?|webentwickl\w*|webanwendung\w*)\b/i.test(
      q,
    );
  const ops =
    /\b(mlops|fine[ -]?tun\w*|training|train|trainieren|trainiert|modelltraining|produkt\w*betrieb|at scale|in production|from scratch)\b/i.test(
      q,
    );
  const aiContext = previous === 'aiFit' || previous === 'aiWork' || previous === 'modelOps';
  const jobContext = aiContext || previous === 'webFit' || previous === 'roleFit';
  const evidence = /\b(examples?|evidence|proof|beispiel\w*|beleg\w*|nachweis\w*)\b/i.test(q);
  if (jobContext && /\b(contact|reach him|get in touch|kontakt\w*|erreichen|anschreiben)\b/i.test(q))
    return 'contact';
  if (jobContext && /\b(available|availability|verfügbar\w*|start date|anfangen)\b/i.test(q))
    return 'availability';
  if ((ai || aiContext || /\bmodels?\b/i.test(q)) && ops) return 'modelOps';
  if (ai && (hiring || /\b(integrate|embed|add|einbauen|integrieren|einbinden)\b/i.test(q))) return 'aiFit';
  if (web && (hiring || (jobContext && !ai && !evidence))) return 'webFit';
  if (aiContext && evidence && !web) return 'aiWork';
  if (previous === 'webFit' && evidence && !ai) return 'bank';
  if (previous === 'roleFit' && ai) return 'aiFit';
  if (ai && /\b(experience|projects?|erfahrung\w*|projekte?|built|umgesetzt)\b/i.test(q)) return 'aiWork';
  if (
    key === 'assistant' &&
    !/\b(sillage|chat|chatbot|assistant|assistent|you|your|du|dein\w*|privacy|datenschutz)\b/i.test(q)
  ) {
    return ai ? 'automation' : undefined;
  }
  // A generic hiring question needs a clarification before assuming a speciality.
  if ((key === 'webFit' && !web) || (key === 'aiFit' && !ai)) return hiring ? 'roleFit' : undefined;
  if (key === 'aiWork' && !ai && !aiContext && !/\bsillage\b/i.test(q)) return undefined;
  if (key === 'modelOps' && !ai && !ops && !aiContext) return undefined;
  return known(key) ? key : undefined;
}

export async function response(input: string, english: boolean, last?: Topic, signal?: AbortSignal) {
  const q = input.trim().slice(0, maxQuestion);
  const de = german(q, english);
  const previous = known(last) ? last : undefined;
  let topic: Topic | undefined, detail: string | undefined;
  if (q && !privateInput.test(q)) {
    if (previous && follow.test(q)) {
      const timing = /^(wann|wie lange|when)/i.test(q);
      if (!timing || previous === 'bank') {
        detail = details[previous]?.[de ? 1 : 0];
        topic = detail ? previous : nextTopic[previous];
      } else if (previous === 'shop' || previous === 'cms') topic = previous;
    } else if (!follow.test(q)) {
      const local = classify(q);
      // A ready browser model can resolve paraphrases against the public catalogue.
      // Only allowlisted identifiers are accepted. Generated prose never reaches the DOM.
      const choice = await interpret(q, de, previous, catalog, signal);
      topic = resolveTopic(q, previous, choice ?? local);
    }
  }
  const item = topic ? records[topic] : undefined;
  return {
    topic,
    de,
    answer:
      detail ??
      (item
        ? item[de ? 1 : 0]
        : de
          ? 'Dazu habe ich keine freigegebene Angabe. Frag mich zum Beispiel nach dem Flakon, Sticky Navbar oder Dins Berufserfahrung.'
          : 'I don’t have an approved answer for that. Try asking about the bottle, Sticky Navbar or Din’s work history.'),
    label: item?.[de ? 3 : 2],
    action: item?.[4],
  };
}

// Chat directly with the model. The local classifier only runs on an outage or limit.
export async function askSillage(
  input: string,
  english: boolean,
  recent: Exchange[],
  previous: Topic | undefined,
  signal: AbortSignal,
) {
  const question = input.trim().slice(0, maxQuestion);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 17000);
  let source: 'offline' | 'limit' = 'offline';
  try {
    const result = await fetch('/api/sillage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question,
        language: german(question, english) ? 'de' : 'en',
        history: recent.slice(-maxHistory),
      }),
    });
    if (result.status === 429) source = 'limit';
    if (result.ok) {
      const data: unknown = await result.json();
      if (isCompletion(data)) {
        const de = data.language === 'de';
        const topic = known(data.destination) ? data.destination : undefined;
        const item = topic ? records[topic] : undefined;
        return {
          source: 'openai' as const,
          topic,
          de,
          answer: data.answer.trim(),
          label: item?.[de ? 3 : 2],
          action: item?.[4],
        };
      }
    }
  } catch {
    // Connection failure or timeout. Leave the public archive usable.
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
  if (signal.aborted) return;
  return { ...(await response(question, english, previous, signal)), source };
}
