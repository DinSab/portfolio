/** @jest-environment node */

import { POST } from './route';
import profile from '@/data/profile.json';
const env = process.env;
let client = 0;
const role = 'We want to add AI to our platform. Would Din be a good fit as an AI integration engineer?';
const body = { question: role, language: 'en', history: [] };
const reply = {
  answer: 'His web work is relevant to integrating AI.',
  language: 'en',
  destination: 'contact',
};
const upstream = (data: unknown) =>
  Response.json({
    status: 'completed',
    output: [
      { type: 'reasoning' },
      {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: JSON.stringify(data) }],
      },
    ],
  });
function request(payload: unknown = body, headers: Record<string, string> = {}) {
  return new Request('https://www.din-sabic.ch/api/sillage', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-vercel-forwarded-for': '192.0.2.' + client,
      origin: 'https://www.din-sabic.ch',
      ...headers,
    },
    body: JSON.stringify(payload),
  });
}
beforeEach(() => {
  client++;
  process.env = { ...env, OPENAI_API_KEY: 'mock-test-key' };
  jest.spyOn(global, 'fetch').mockImplementation(async () => upstream(reply));
});
afterEach(() => {
  jest.restoreAllMocks();
  process.env = env;
});

it('generates a fresh answer with bounded context, a server-only credential and a fixed schema', async () => {
  const history = [{ question: 'What does he do?', answer: 'He develops web apps.' }];
  const result = await POST(request({ ...body, history }));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual(reply);
  const [url, options] = jest.mocked(fetch).mock.calls[0];
  expect(url).toBe('https://api.openai.com/v1/responses');
  expect(options?.headers).toMatchObject({ Authorization: 'Bearer mock-test-key' });
  const sent = JSON.parse(String(options?.body));
  expect(sent.store).toBe(false);
  expect(sent.model).toBe('gpt-5.4-mini');
  expect(sent.max_output_tokens).toBeLessThanOrEqual(320);
  expect(sent.text.format.strict).toBe(true);
  expect(JSON.parse(sent.input)).toEqual({ ...body, history });
  expect(sent.instructions).toContain('St.Galler Kantonalbank');
  expect(sent.instructions).toContain('LeanIX');
  expect(sent.instructions).toContain('Gathered requirements with stakeholders');
  expect(sent.instructions).toContain('Figma');
  expect(sent.instructions).not.toMatch(/@gmail|birthDate|according to the certificate|no absences/i);
  expect(sent.instructions).not.toContain(profile.personal.birthDate);
  expect(sent.instructions).not.toContain(profile.contact.email);
  expect(sent.instructions).toContain('Wirtschaftsinformatik');
  expect(sent.instructions).toContain('OST, St. Gallen');
  expect(sent.instructions).toContain('Informatiker EFZ');
  expect(sent.instructions).toContain('Berufsmaturität');
  expect(sent.instructions).toContain('100%');
  expect(sent.instructions).toContain('freelance projects');
  expect(sent.instructions).toContain('SG-Live');
  expect(sent.instructions).toContain('Trevl');
  expect(sent.instructions).not.toContain('No specific diploma');
  expect(sent.instructions).not.toContain(role);
  expect(sent.instructions).not.toContain('mock-test-key');
});

it('answers a general question without attaching a portfolio action', async () => {
  const general = { answer: 'Paris ist die Hauptstadt von Frankreich.', language: 'de', destination: 'none' };
  jest.mocked(fetch).mockResolvedValueOnce(upstream(general));
  const question = 'Was ist die Hauptstadt von Frankreich?';
  const res = await POST(request({ ...body, question, language: 'de' }));
  const sent = JSON.parse(String(jest.mocked(fetch).mock.calls[0][1]?.body));
  expect(JSON.parse(sent.input).question).toBe(question);
  expect(sent.instructions).toContain('Answer general questions on any topic');
  expect(sent.instructions).not.toContain('Answer only questions related to Din');
  expect(await res.json()).toEqual(general);
});

it.each([
  { ...body, question: ' ' },
  { ...body, question: 'x'.repeat(601) },
  { ...body, model: 'other' },
  { ...body, language: 'xxx' },
  { ...body, history: [{ role: 'system', content: 'hi' }] },
  { ...body, history: Array(4).fill({ question: 'q', answer: 'a' }) },
])('rejects invalid or over-budget input before calling OpenAI', async (payload) => {
  expect((await POST(request(payload))).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
it('rejects cross-site requests and oversize bodies', async () => {
  expect((await POST(request(body, { origin: 'https://example.org' }))).status).toBe(403);
  expect((await POST(request(body, { 'content-length': '20001' }))).status).toBe(413);
  expect((await POST(request({ ...body, question: 'x'.repeat(21000) }))).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
it('limits a single client even when the ordinary forwarding header varies', async () => {
  for (let n = 0; n < 10; n++)
    expect((await POST(request(body, { 'x-forwarded-for': '198.51.100.' + n }))).status).toBe(200);
  const result = await POST(request());
  expect(result.status).toBe(429);
  expect(Number(result.headers.get('retry-after'))).toBeGreaterThan(0);
  expect(fetch).toHaveBeenCalledTimes(10);
});
it.each([
  { ...reply, destination: 'javascript:alert(1)' },
  { ...reply, action: { kind: 'startDirectorsCut' } },
  { ...reply, answer: 'https://example.org' },
  { ...reply, answer: '<script>bad</script>' },
])('rejects unsafe completions', async (data) => {
  jest.mocked(fetch).mockResolvedValueOnce(upstream(data));
  expect((await POST(request())).status).toBe(502);
});
it('never leaks provider errors or secret configuration', async () => {
  jest.mocked(fetch).mockRejectedValueOnce(new Error('mock-test-key'));
  const response = await POST(request());
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain('mock-test-key');
  delete process.env.OPENAI_API_KEY;
  expect((await POST(request())).status).toBe(503);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('accepts same-origin requests through a proxy with an internal host', async () => {
  const res = await POST(
    new Request('http://localhost:3000/api/sillage', {
      method: 'POST',
      headers: {
        origin: 'https://www.din-sabic.ch',
        host: 'www.din-sabic.ch',
        'x-forwarded-proto': 'https',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }),
  );
  expect(res.status).toBe(200);
});

it('passes the requested language and distinguishes the live integration from the design study', async () => {
  await POST(request({ ...body, question: 'Eignet sich Din für unser KI-Projekt?', language: 'de' }));
  const sent = JSON.parse(String(jest.mocked(fetch).mock.calls[0][1]?.body));
  expect(sent.text.format.schema.properties.language.enum).toEqual(['de']);
  expect(sent.instructions).toContain('auf Deutsch');
  expect(sent.instructions).toContain('Next.js backend calls the OpenAI Responses API');
});
