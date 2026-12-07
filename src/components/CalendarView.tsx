import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin, Plus, Trash2, X } from 'lucide-react';
import type { CalendarEvent, RecurrenceRule } from '../types/smartlife';
import { formatDateShort, formatTimeShort } from '../utils/format';

interface CalendarViewProps {
  events: CalendarEvent[];
  onCreateEvent: (payload: {
    title: string;
    description: string;
    category: string;
    location: string;
    startTime: string;
    endTime: string;
    recurrence: RecurrenceRule;
    reminderMinutes: number;
  }) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ events, onCreateEvent, onDeleteEvent }) => {
  const [viewMode, setViewMode] = useState<'month' | 'agenda'>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Work');
  const [location, setLocation] = useState('');
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [startHour, setStartHour] = useState('10:00');
  const [endHour, setEndHour] = useState('11:00');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [description, setDescription] = useState('');

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();

  const monthDays = useMemo(() => {
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];

    for (let i = 0; i < startOffset; i++) {
      const d = new Date(year, month, 1 - (startOffset - i));
      cells.push({ dateStr: d.toISOString().slice(0, 10), dayNum: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      cells.push({ dateStr: `${yyyy}-${mm}-${dd}`, dayNum: day, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = new Date(year, month, daysInMonth + (cells.length - startOffset - daysInMonth + 1));
      cells.push({ dateStr: last.toISOString().slice(0, 10), dayNum: last.getDate(), inMonth: false });
    }
    return cells;
  }, [year, month]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const key = ev.startTime.slice(0, 10);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const selectedDayEvents = eventsByDay.get(selectedDay) || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const startIso = new Date(`${dateInput}T${startHour}:00`).toISOString();
    const endIso = new Date(`${dateInput}T${endHour}:00`).toISOString();
    await onCreateEvent({
      title: title.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      startTime: startIso,
      endTime: endIso,
      recurrence,
      reminderMinutes,
    });
    setTitle('');
    setLocation('');
    setDescription('');
    setShowForm(false);
    setSelectedDay(dateInput);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Calendar & Events</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Monthly overview, daily agenda, reminders, and recurring blocks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Month Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'agenda'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Full Agenda
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setDateInput(selectedDay);
              setShowForm((v) => !v);
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? 'Close' : 'Schedule Event'}</span>
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Event title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Architecture planning session"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Work">Work</option>
                <option value="Focus">Focus</option>
                <option value="Health">Health</option>
                <option value="Finance">Finance</option>
                <option value="Personal">Personal</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Date</label>
              <input
                type="date"
                required
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Start time</label>
              <input
                type="time"
                required
                value={startHour}
                onChange={(e) => setStartHour(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">End time</label>
              <input
                type="time"
                required
                value={endHour}
                onChange={(e) => setEndHour(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Location / Link</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Room or call link"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Recurrence</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Reminder</label>
              <select
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value={0}>At start time</option>
                <option value={15}>15 minutes before</option>
                <option value={30}>30 minutes before</option>
                <option value={60}>1 hour before</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-slate-500">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
              Save Event
            </button>
          </div>
        </form>
      )}

      {viewMode === 'month' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setCursorDate(new Date(year, month - 1, 1))}
                  className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCursorDate(now);
                    setSelectedDay(now.toISOString().slice(0, 10));
                  }}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Today
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => setCursorDate(new Date(year, month + 1, 1))}
                  className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-500 dark:text-slate-400 pb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {monthDays.map((cell) => {
                const dayEvents = eventsByDay.get(cell.dateStr) || [];
                const isSelected = cell.dateStr === selectedDay;
                const isToday = cell.dateStr === new Date().toISOString().slice(0, 10);
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDay(cell.dateStr)}
                    className={`min-h-20 p-2 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                        : 'border-slate-100 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                    } ${!cell.inMonth ? 'opacity-40' : ''}`}
                  >
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isToday ? 'font-bold text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="space-y-0.5 mt-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div key={ev.id} className="text-[11px] truncate text-blue-700 dark:text-blue-300 font-medium">
                            {formatTimeShort(ev.startTime)} {ev.title}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <div className="text-[10px] text-slate-500">+{dayEvents.length - 2} more</div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
              {formatDateShort(selectedDay)}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 tabular-nums">
              {selectedDayEvents.length} scheduled {selectedDayEvents.length === 1 ? 'event' : 'events'}
            </p>

            {selectedDayEvents.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">No events on this date.</p>
                <button
                  type="button"
                  onClick={() => {
                    setDateInput(selectedDay);
                    setShowForm(true);
                  }}
                  className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Add event for {formatDateShort(selectedDay)}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedDayEvents.map((ev) => (
                  <div key={ev.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{ev.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTimeShort(ev.startTime)} – {formatTimeShort(ev.endTime)}
                        </span>
                        {ev.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {ev.location}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {ev.category} · Reminder {ev.reminderMinutes}m prior
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${ev.title}`}
                      onClick={() => onDeleteEvent(ev.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {events.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No events scheduled yet.</div>
          ) : (
            events.map((ev) => (
              <div key={ev.id} className="p-4 md:p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{ev.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                    {formatDateShort(ev.startTime)} · {formatTimeShort(ev.startTime)} – {formatTimeShort(ev.endTime)} · {ev.category}
                    {ev.location ? ` · ${ev.location}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEvent(ev.id)}
                  className="p-2 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
