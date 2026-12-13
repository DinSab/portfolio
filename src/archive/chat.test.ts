/** @jest-environment node */
import { askSillage } from './curator';
const question =
  'We want to add AI to our platform. Would Din be a good fit as an AI integration engineer?';
const signal = new AbortController().signal;
afterEach(() => jest.restoreAllMocks());
it('uses generated text directly and maps navigation locally', async () => {
  const answer = 'The relevant comparison is integrating a model in a browser-based app.';
  const query = jest
    .spyOn(global, 'fetch')
    .mockResolvedValueOnce(Response.json({ language: 'en', answer, destination: 'contact' }));
  const history = Array.from({ length: 6 }, (_, n) => ({
    question: 'question ' + n,
    answer: 'answer ' + n,
  }));
  const reply = await askSillage(question, true, history, undefined, signal);
  expect(reply).toMatchObject({ source: 'openai', answer, action: { kind: 'openContact' } });
  expect(JSON.parse(String(query.mock.calls[0][1]?.body)).history).toEqual(history.slice(-3));
});
it.each([429, 503])('labels the local answer when the endpoint returns %s', async (status) => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response(null, { status }));
  const result = await askSillage(question, true, [], undefined, signal);
  expect(result).toMatchObject({ source: status === 429 ? 'limit' : 'offline', topic: 'aiFit' });
});
it('aborts pending calls on clear without appending a fallback', async () => {
  const controller = new AbortController();
  jest.spyOn(global, 'fetch').mockImplementation(
    (_, opts) =>
      new Promise((_, reject) => {
        opts?.signal?.addEventListener('abort', () => reject(Error('cleared')));
      }),
  );
  const pending = askSillage(question, true, [], undefined, controller.signal);
  controller.abort();
  expect(await pending).toBeUndefined();
});
