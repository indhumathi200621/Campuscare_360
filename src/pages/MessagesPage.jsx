import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getApiError } from '../services/api';

export default function MessagesPage() {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadMessages = async () => {
    const { data } = await api.get('/messages');
    setMessages(data.messages);
  };

  useEffect(() => {
    let active = true;
    api.get('/messages')
      .then(({ data }) => { if (active) setMessages(data.messages); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, 'Could not load messages.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const send = async (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError('');
    try {
      await api.post('/messages', { messageText: text.trim() });
      setText('');
      await loadMessages();
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not send this message.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <h1 className="page-title">Messages</h1>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      <div className="card mt-7 grid h-[620px] overflow-hidden lg:grid-cols-[260px_1fr]">
        <aside className="hidden border-r border-slate-100 p-4 lg:block"><p className="px-2 text-xs font-bold uppercase tracking-wider text-slate-400">Conversations</p><div className="mt-3 rounded-xl bg-lightPurple p-3"><p className="text-sm font-bold text-primary">Campus Admin</p><p className="mt-1 truncate text-xs text-slate-400">Your campus support team</p></div></aside>
        <section className="flex min-h-0 flex-col">
          <header className="flex h-16 items-center gap-3 border-b border-slate-100 px-5"><span className="grid h-9 w-9 place-items-center rounded-full bg-darkPurple text-xs font-bold text-white">A</span><div><p className="text-sm font-bold">Campus Admin</p><p className="text-xs text-emerald-500">Campus support</p></div></header>
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-5">
            {loading ? <p className="text-sm text-slate-400">Loading conversation…</p>
              : messages.length ? messages.map((message) => {
                const ownMessage = String(message.senderId) === String(user.id);
                return <div key={message.id} className={`flex ${ownMessage ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[75%] rounded-2xl px-4 py-3 ${ownMessage ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md border border-slate-100 bg-white text-ink'}`}><p className="text-sm">{message.messageText}</p><p className={`mt-1 text-[10px] ${ownMessage ? 'text-white/60' : 'text-slate-400'}`}>{new Date(message.createdAt).toLocaleString()}</p></div></div>;
              }) : <p className="rounded-xl bg-white p-4 text-sm text-slate-500">No messages yet. Send a message to your campus admin.</p>}
          </div>
          <form onSubmit={send} className="flex gap-3 border-t border-slate-100 p-4"><input maxLength={4000} className="field" placeholder="Type a message..." value={text} onChange={(event) => setText(event.target.value)} /><button disabled={sending} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-white disabled:opacity-60" aria-label={`Send as ${user.name}`}><Send size={18} /></button></form>
        </section>
      </div>
    </div>
  );
}
