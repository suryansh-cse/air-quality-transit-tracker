import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, LoaderCircle, MessageCircle, Send, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTIONS = [
  'Summarize conditions here',
  'Is the transit data live?',
  'What does my AQI mean?',
];

export function AirPulseAssistant() {
  const { state } = useAppContext();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: `Hi! I’m your AirPulse helper. Ask me about air quality, weather, transit, or how to use the dashboard for ${state.activeLocation.name}.` },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy, open]);

  useEffect(() => () => requestRef.current?.abort(), []);

  const quickContext = {
    city: state.activeLocation.name,
    aqiStandard: state.settings.aqiStandard,
    usAqi: state.airQuality?.usAqi ?? null,
    euAqi: state.airQuality?.euAqi ?? null,
    pm25: state.airQuality?.pollutants.pm25 ?? null,
    temperatureC: state.weather?.temperatureC ?? null,
    weather: state.weather?.conditionLabel ?? null,
    airQualityCached: state.airQuality?.fromCache ?? null,
    weatherCached: state.weather?.fromCache ?? null,
    transitCached: state.transit?.fromCache ?? null,
    transitProvider: state.transit?.provider ?? null,
    stops: (state.transit?.stops ?? []).slice(0, 8).map((stop) => ({
      name: stop.name,
      distanceMeters: stop.distanceMeters,
      modes: stop.modes,
      departures: stop.departures.slice(0, 4).map((departure) => ({
        route: departure.routeShortName,
        headsign: departure.headsign,
        etaMinutes: departure.etaMinutes,
        scheduledTime: departure.scheduledTime,
        realtime: departure.isRealtime,
      })),
    })),
  };

  async function sendMessage(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const nextMessages = [...messages, { role: 'user' as const, content: question }].slice(-12);
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setBusy(true);
    const controller = new AbortController();
    requestRef.current = controller;

    try {
      const endpoint = import.meta.env.VITE_ASSISTANT_ENDPOINT || '/api/assistant';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.filter((message, index) => !(index === 0 && message.role === 'assistant')),
          context: quickContext,
        }),
        signal: controller.signal,
      });
      const result = await response.json() as { answer?: unknown; error?: unknown };
      if (!response.ok || typeof result.answer !== 'string') {
        throw new Error(typeof result.error === 'string' ? result.error : 'The helper could not answer right now.');
      }
      const reply: ChatMessage = { role: 'assistant', content: result.answer };
      setMessages((current) => [...current, reply].slice(-12));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'The helper could not answer right now.');
    } finally {
      setBusy(false);
      requestRef.current = null;
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby="airpulse-helper-title"
          className="fixed bottom-20 right-4 z-40 flex h-[min(38rem,calc(100vh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:bottom-24 sm:right-6"
        >
          <header className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-3 text-white dark:border-slate-700">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15"><Bot className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <h2 id="airpulse-helper-title" className="text-sm font-semibold">AirPulse Helper</h2>
                <p className="text-[11px] text-sky-50">Current data for {state.activeLocation.name}</p>
              </div>
            </div>
            <button type="button" onClick={() => { setOpen(false); }} aria-label="Close AirPulse Helper" className="rounded-lg p-1.5 hover:bg-white/15">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div ref={scrollRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-slate-50/80 p-3.5 dark:bg-slate-950/50">
            {messages.map((message, index) => (
              <div key={`${message.role}-${String(index)}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <p className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${message.role === 'user' ? 'rounded-br-md bg-sky-600 text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
                  {message.content}
                </p>
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-xs text-slate-500" role="status"><LoaderCircle className="h-4 w-4 animate-spin" /> Thinking…</div>}
            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">{error}</p>}
          </div>

          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 px-3 pt-2.5 dark:border-slate-800">
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" disabled={busy} onClick={() => { void sendMessage(suggestion); }} className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-sky-300 hover:text-sky-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300">
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
            <label htmlFor="airpulse-helper-input" className="sr-only">Ask the AirPulse helper</label>
            <textarea
              id="airpulse-helper-input"
              rows={1}
              maxLength={3000}
              value={input}
              onChange={(event) => { setInput(event.target.value); }}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(input); } }}
              placeholder="Ask a question…"
              className="max-h-24 min-h-10 flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button type="submit" disabled={!input.trim() || busy} aria-label="Send message" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50">
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          <p className="bg-white px-3 pb-2 text-[10px] text-slate-400 dark:bg-slate-900">AI responses can be wrong. Check important health or travel decisions.</p>
        </section>
      )}
      <button
        type="button"
        onClick={() => { setOpen((visible) => !visible); }}
        aria-label={open ? 'Close AirPulse Helper' : 'Open AirPulse Helper'}
        aria-expanded={open}
        className="fixed bottom-4 right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-gradient-to-r from-sky-600 to-teal-600 px-4 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-offset-4 sm:bottom-6 sm:right-6"
      >
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <MessageCircle className="h-5 w-5" aria-hidden="true" />}
        <span>{open ? 'Close helper' : 'Ask AirPulse'}</span>
      </button>
    </>
  );
}
