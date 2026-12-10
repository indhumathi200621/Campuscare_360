import { useEffect, useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, getApiError } from '../../services/api';

export default function AdminMessages() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const conversations = useMemo(() => {
    const people = new Map();
    messages.forEach((message) => {
      const person = String(message.senderId) === String(user.id)
        ? { id: String(message.receiverId), name: message.receiverName, role: message.receiverRole }
        : { id: String(message.senderId), name: message.senderName, role: message.senderRole };
      if (!people.has(person.id)) people.set(person.id, { ...person, latest: message });
      else people.set(person.id, { ...people.get(person.id), latest: message });
    });
    return [...people.values()];
  }, [messages, user.id]);

  const selected = conversations.find((person) => person.id === selectedId) || conversations[0];
  const thread = selected ? messages.filter((message) =>
    (String(message.senderId) === String(selected.id) && String(message.receiverId) === String(user.id)) ||
    (String(message.receiverId) === String(selected.id) && String(message.senderId) === String(user.id)),
  ) : [];
  const unreadIds = thread
    .filter((message) => String(message.receiverId) === String(user.id) && !message.isRead)
    .map((message) => message.id);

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

  useEffect(() => {
    if (!selectedId && conversations.length) setSelectedId(conversations[0].id);
  }, [conversations, selectedId]);

  useEffect(() => {
    if (!unreadIds.length) return;
    Promise.all(unreadIds.map((id) => api.put(`/messages/${id}/read`)))
      .then(() => setMessages((items) => items.map((message) => unreadIds.includes(message.id) ? { ...message, isRead: true } : message)))
      .catch((requestError) => setError(getApiError(requestError, 'Could not mark messages as read.')));
  }, [unreadIds.join(','), user.id]);

  const send = async (event) => {
    event.preventDefault();
    if (!reply.trim() || !selected) return;
    setSending(true);
    setError('');
    try {
      await api.post('/messages', { receiverId: selected.id, messageText: reply.trim() });
      setReply('');
      await loadMessages();
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not send this reply.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div><h1 className="page-title">Manage Messages</h1>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      <div className="card mt-7 grid h-[620px] overflow-hidden lg:grid-cols-[300px_1fr]">
        <aside className="hidden overflow-y-auto border-r border-slate-100 p-4 lg:block"><p className="px-2 text-xs font-bold uppercase text-slate-400">Conversations</p>
          {conversations.map((person) => <button key={person.id} onClick={() => setSelectedId(person.id)} className={`mb-2 mt-2 w-full rounded-xl p-3 text-left ${selected?.id === person.id ? 'bg-lightPurple' : 'hover:bg-slate-50'}`}><div className="flex justify-between"><p className="text-sm font-bold">{person.name}</p><span className="text-[10px] text-slate-400">{new Date(person.latest.createdAt).toLocaleDateString()}</span></div><p className="mt-1 text-[11px] capitalize text-primary">{person.role}</p><p className="mt-1 truncate text-xs text-slate-400">{person.latest.messageText}</p></button>)}
        </aside>
        <section className="flex min-h-0 flex-col">
          <header className="flex h-16 items-center border-b border-slate-100 px-5"><p className="text-sm font-bold">{selected ? `${selected.name} · ${selected.role}` : 'Select a conversation'}</p></header>
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-5">
            {loading ? <p className="text-sm text-slate-400">Loading conversations…</p>
              : thread.length ? thread.map((message) => {
                const ownMessage = String(message.senderId) === String(user.id);
                return <div className={`flex ${ownMessage ? 'justify-end' : 'justify-start'}`} key={message.id}><div className={`max-w-[75%] rounded-2xl px-4 py-3 ${ownMessage ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md border border-slate-100 bg-white text-ink'}`}><p className="text-sm">{message.messageText}</p><p className={`mt-1 text-[10px] ${ownMessage ? 'text-white/60' : 'text-slate-400'}`}>{new Date(message.createdAt).toLocaleString()}</p></div></div>;
              }) : <p className="rounded-xl bg-white p-4 text-sm text-slate-500">No conversation selected yet.</p>}
          </div>
          <form onSubmit={send} className="flex gap-3 border-t border-slate-100 p-4"><input maxLength={4000} className="field" placeholder={selected ? `Reply to ${selected.name}...` : 'No conversation selected'} value={reply} onChange={(event) => setReply(event.target.value)} disabled={!selected} /><button disabled={sending || !selected} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-white disabled:opacity-50" aria-label="Send reply"><Send size={18} /></button></form>
        </section>
      </div>
    </div>
  );
}
