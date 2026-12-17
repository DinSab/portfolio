export const maxQuestion = 600;
export const maxAnswer = 900;
export const maxHistory = 3;
// Only these names cross the network. Labels and action parameters stay in the archive.
export const destinations = [
  'none',
  'projects',
  'sgLive',
  'portfolio',
  'navbar',
  'bottle',
  'particles',
  'skills',
  'automation',
  'experience',
  'bank',
  'cms',
  'shop',
  'interests',
  'cars',
  'silver',
  'fragrance',
  'notes',
  'contact',
  'overview',
  'tour',
] as const;
export type Exchange = { question: string; answer: string };
export type Conversation = { question: string; language: 'en' | 'de'; history: Exchange[] };
export type Completion = {
  answer: string;
  language: 'en' | 'de';
  destination: (typeof destinations)[number];
};

function hasKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k))
  );
}
function text(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.length <= limit && value.trim().length > 0;
}
export function isConversation(value: unknown): value is Conversation {
  return (
    hasKeys(value, ['language', 'question', 'history']) &&
    (value.language === 'en' || value.language === 'de') &&
    text(value.question, maxQuestion) &&
    Array.isArray(value.history) &&
    value.history.length <= maxHistory &&
    value.history.every(
      (turn) =>
        hasKeys(turn, ['question', 'answer']) &&
        text(turn.question, maxQuestion) &&
        text(turn.answer, maxAnswer),
    )
  );
}
export function isCompletion(value: unknown): value is Completion {
  return (
    hasKeys(value, ['language', 'answer', 'destination']) &&
    (value.language === 'en' || value.language === 'de') &&
    destinations.some((key) => value.destination === key) &&
    text(value.answer, maxAnswer) &&
    !/(?:https?:\/\/|www\.|mailto:|<[^>]*>|[\w.+-]+@[\w.-]+\.\w+|sk-[\w-]{16,})/i.test(value.answer)
  );
}
