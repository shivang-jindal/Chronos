import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, MessageSquare, Send, Sparkles } from 'lucide-react';
import { Modal } from './Modal';
import { useToast } from './Toast';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

const SUGGESTIONS = [
  'Show me deforestation in the Amazon since 2000',
  'Predict Arctic sea ice in 2030',
  'Show me urban growth in Lagos since 2000',
  'Create a scenario: carbon price $50/ton'
];

export function AIChatModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { addToast } = useToast();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSend = async () => {
    const content = input.trim();
    if (!content || sending) return;

    setInput('');
    setSending(true);
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: Date.now()
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const response = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          context: { location: null, layers: [], timeRange: null }
        })
      });
      if (!response.ok) throw new Error(`The assistant request failed (${response.status}).`);
      const data = (await response.json()) as { message?: string };
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.message?.trim() || 'The assistant returned an empty answer.',
          timestamp: Date.now()
        }
      ]);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Assistant unavailable',
        message: error instanceof Error ? error.message : 'Unexpected error'
      });
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'I could not reach the assistant. Check the server connection and try again.',
          timestamp: Date.now()
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (message: ChatMessage) => {
    await navigator.clipboard.writeText(message.content);
    setCopiedId(message.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Chronos AI"
      description="Ask about Earth observation data, layers or scenarios."
      size="md"
      icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
      footer={
        <div className="flex w-full items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <textarea
            id="chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Ask about Earth's changes… (Enter to send, Shift+Enter for a new line)"
            rows={1}
            className="textarea max-h-32 min-h-[40px] flex-1 resize-none"
            disabled={sending}
          />
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={!input.trim() || sending}
            className="btn btn-primary p-2.5"
            aria-label="Send message"
            title={!input.trim() ? 'Type a message first' : 'Send message'}
          >
            {sending ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-3" role="log" aria-live="polite" aria-label="Conversation">
        {messages.length === 0 && (
          <div className="py-6 text-center">
            <MessageSquare className="mx-auto h-10 w-10 text-ink-faint" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-ink">Ask a question about the planet</p>
            <p className="mt-1 text-xs text-ink-muted">Answers come from the local assistant endpoint.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setInput(suggestion)}
                  className="chip transition-colors hover:border-brand-400/50 hover:text-ink"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`rounded-2xl px-3.5 py-2 text-sm ${
                  message.role === 'user'
                    ? 'rounded-tr-sm bg-brand-500 text-on-brand'
                    : 'rounded-tl-sm border border-line bg-surface-raised text-ink'
                }`}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>
              </div>
              <div className="mt-1 flex items-center gap-2 text-2xs text-ink-faint">
                <time dateTime={new Date(message.timestamp).toISOString()}>
                  {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </time>
                {message.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(message)}
                    className="rounded p-0.5 transition-colors hover:text-ink"
                    aria-label="Copy answer"
                  >
                    {copiedId === message.id ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
    </Modal>
  );
}
