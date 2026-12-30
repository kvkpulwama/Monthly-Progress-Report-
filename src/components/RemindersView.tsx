import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Send,
  Copy,
  CalendarPlus,
  CheckCircle2,
  AlertCircle,
  Save,
  ExternalLink,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  MONTHS,
  MonthlyReport,
  ReminderConfig,
  ReminderLog,
  Scientist,
} from '../types/mpr';
import {
  DEFAULT_REMINDER_CONFIG,
  formatPeriodKey,
  formatPeriodLabel,
} from '../lib/mprHelpers';
import { exportReminderIcsFile } from '../lib/exporters';

interface RemindersViewProps {
  year: number;
  month: number;
  onChangePeriod: (year: number, month: number) => void;
  availableYears: number[];
  scientists: Scientist[];
  reports: MonthlyReport[];
  config: ReminderConfig | null;
  logs: ReminderLog[];
  onSaveConfig: (cfg: Omit<ReminderConfig, 'updatedAt'>) => Promise<void>;
  onRecordLogs: (
    entries: Array<Omit<ReminderLog, 'id' | 'createdAt' | 'createdBy'>>
  ) => Promise<void>;
}

interface SmtpStatus {
  smtpConfigured: boolean;
  fromConfigured: boolean;
  timezone: string;
  activeJobCount: number;
  portalUrl: string;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  year,
  month,
  onChangePeriod,
  availableYears,
  scientists,
  reports,
  config,
  logs,
  onSaveConfig,
  onRecordLogs,
}) => {
  const [form, setForm] = useState<Omit<ReminderConfig, 'updatedAt'>>(DEFAULT_REMINDER_CONFIG);
  const [smtpStatus, setSmtpStatus] = useState<SmtpStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);

  useEffect(() => {
    if (config) {
      setForm({
        enabled: config.enabled,
        firstReminderDay: config.firstReminderDay,
        secondReminderDay: config.secondReminderDay,
        deadlineDay: config.deadlineDay,
        sendHourIst: config.sendHourIst,
        senderName: config.senderName,
        replyToEmail: config.replyToEmail || '',
        subjectTemplate: config.subjectTemplate,
        bodyTemplate: config.bodyTemplate,
      });
    }
  }, [config]);

  const fetchStatus = async () => {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      const resp = await fetch('/api/reminders/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        setSmtpStatus((await resp.json()) as SmtpStatus);
      }
    } catch {
      // Ignore network status failure
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const periodKey = formatPeriodKey(year, month);
  const periodLabel = formatPeriodLabel(year, month);
  const portalUrl = smtpStatus?.portalUrl || window.location.origin;

  const pendingScientists = useMemo(() => {
    const submittedEmails = new Set(
      reports
        .filter(
          (r) =>
            r.periodKey === periodKey &&
            (r.status === 'submitted' || r.status === 'reviewed')
        )
        .map((r) => r.ownerEmail.toLowerCase())
    );
    return scientists.filter((s) => s.active && !submittedEmails.has(s.email.toLowerCase()));
  }, [scientists, reports, periodKey]);

  useEffect(() => {
    setSelectedEmails(pendingScientists.map((s) => s.email));
  }, [pendingScientists]);

  const targets = pendingScientists.filter((s) => selectedEmails.includes(s.email));

  const handleSaveAndSyncSchedule = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSaveConfig(form);
      const token = await auth.currentUser?.getIdToken();
      if (token) {
        await fetch('/api/reminders/schedule', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            enabled: form.enabled,
            firstReminderDay: form.firstReminderDay,
            secondReminderDay: form.secondReminderDay,
            sendHourIst: form.sendHourIst,
            subjectTemplate: form.subjectTemplate,
            bodyTemplate: form.bodyTemplate,
            senderName: form.senderName,
            replyToEmail: form.replyToEmail || '',
            portalUrl,
            roster: scientists
              .filter((s) => s.active)
              .map((s) => ({ name: s.name, email: s.email, discipline: s.discipline })),
          }),
        });
        await fetchStatus();
      }
      setFeedback({
        type: 'ok',
        text: smtpStatus?.smtpConfigured
          ? 'Schedule saved and activated on the reminder server.'
          : 'Template and schedule saved. Add SMTP credentials in Settings -> Secrets to activate live automatic emails.',
      });
    } catch (e) {
      setFeedback({
        type: 'err',
        text: e instanceof Error ? e.message : 'Failed to save schedule.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const resp = await fetch('/api/reminders/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json()) as { ok?: boolean; sentTo?: string; error?: string };
      if (resp.ok && data.ok) {
        setFeedback({ type: 'ok', text: `Test email sent to ${data.sentTo}.` });
      } else {
        setFeedback({ type: 'warn', text: data.error || 'SMTP test could not be sent.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Failed to reach email reminder server.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSendSmtp = async () => {
    if (targets.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const resp = await fetch('/api/reminders/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          periodLabel,
          subject: form.subjectTemplate,
          bodyTemplate: form.bodyTemplate,
          senderName: form.senderName,
          replyToEmail: form.replyToEmail || '',
          portalUrl,
          recipients: targets.map((t) => ({
            name: t.name,
            email: t.email,
            discipline: t.discipline,
          })),
        }),
      });

      const data = (await resp.json()) as {
        smtpConfigured: boolean;
        sentCount?: number;
        failedCount?: number;
        message?: string;
        results: Array<{ email: string; name: string; status: string; error?: string }>;
      };

      if (!data.smtpConfigured) {
        setFeedback({
          type: 'warn',
          text:
            data.message ||
            'SMTP is not configured yet. Use "Open in Email Client" or "Copy Emails & Message" below.',
        });
        return;
      }

      await onRecordLogs(
        data.results.map((r) => ({
          periodKey,
          periodLabel,
          recipientName: r.name,
          recipientEmail: r.email,
          deliveryMode: 'smtp',
          status: r.status === 'sent' ? 'sent' : 'failed',
          triggerType: 'bulk_pending',
          subject: form.subjectTemplate.replace(/\{month\}/gi, periodLabel),
          errorMessage: r.error || '',
        }))
      );

      setFeedback({
        type: (data.failedCount || 0) === 0 ? 'ok' : 'warn',
        text: `Sent ${data.sentCount || 0} email(s)${data.failedCount ? `, ${data.failedCount} failed` : ''}.`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Failed to dispatch reminders.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyReminder = async () => {
    const emails = targets.map((t) => t.email).join(', ');
    const subject = form.subjectTemplate.replace(/\{month\}/gi, periodLabel).replace(/\{name\}/gi, 'Scientist');
    const body = form.bodyTemplate
      .replace(/\{month\}/gi, periodLabel)
      .replace(/\{name\}/gi, 'All')
      .replace(/\{discipline\}/gi, 'All Disciplines')
      .replace(/\{link\}/gi, portalUrl);
    await navigator.clipboard.writeText(`BCC: ${emails}\nSubject: ${subject}\n\n${body}`);
    if (targets.length > 0) {
      await onRecordLogs(
        targets.map((t) => ({
          periodKey,
          periodLabel,
          recipientName: t.name,
          recipientEmail: t.email,
          deliveryMode: 'copy',
          status: 'drafted',
          triggerType: 'manual',
          subject,
        }))
      );
    }
    setFeedback({ type: 'ok', text: `Copied ${targets.length} email address(es) and message template.` });
  };

  const mailtoHref = useMemo(() => {
    const bcc = targets.map((t) => t.email).join(',');
    const subject = form.subjectTemplate
      .replace(/\{month\}/gi, periodLabel)
      .replace(/\{name\}/gi, 'Colleague');
    const body = form.bodyTemplate
      .replace(/\{month\}/gi, periodLabel)
      .replace(/\{name\}/gi, 'Colleague')
      .replace(/\{discipline\}/gi, 'KVK Pulwama')
      .replace(/\{link\}/gi, portalUrl);
    return `mailto:?bcc=${encodeURIComponent(bcc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [targets, form, periodLabel, portalUrl]);

  const inputCls =
    'w-full h-9 px-3 text-sm bg-white border border-[#d5dad5] rounded-md text-[#151b18] focus:outline-none focus:border-[#14532d]';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#e2e5e2]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#151b18]">
            Automated Email Reminders
          </h1>
          <p className="text-xs text-[#535e58] mt-0.5">
            Schedule monthly reminders for pending scientists and track dispatch history
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => onChangePeriod(year, Number(e.target.value))}
            className="h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] rounded-md"
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => onChangePeriod(Number(e.target.value), month)}
            className="h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] rounded-md"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => exportReminderIcsFile(form.firstReminderDay, form.sendHourIst, portalUrl)}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-[#d5dad5] text-[#151b18] rounded-md hover:bg-[#f2f4f2] whitespace-nowrap cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            Download .ics
          </button>
        </div>
      </div>

      {/* SMTP Connection Status */}
      <div className="bg-white border border-[#e2e5e2] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          {smtpStatus?.smtpConfigured ? (
            <CheckCircle2 className="w-5 h-5 text-[#15803d] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#b45309] shrink-0 mt-0.5" />
          )}
          <div>
            <div className="text-sm font-semibold text-[#151b18]">
              {smtpStatus?.smtpConfigured
                ? 'Live SMTP email server connected'
                : 'SMTP credentials not yet configured'}
            </div>
            <p className="text-xs text-[#535e58] mt-0.5">
              {smtpStatus?.smtpConfigured
                ? `Automated monthly scheduler timezone: ${smtpStatus.timezone} · Active cron jobs: ${smtpStatus.activeJobCount}`
                : 'To enable hands-free server emails, add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in Settings → Secrets. Until then, use the one-click Mail Client or Copy tools below.'}
            </p>
          </div>
        </div>
        {smtpStatus?.smtpConfigured && (
          <button
            type="button"
            disabled={busy}
            onClick={handleSendTest}
            className="px-3 py-1.5 text-xs font-medium border border-[#d5dad5] bg-white rounded-md hover:bg-[#f2f4f2] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Send Test Email
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            feedback.type === 'ok'
              ? 'bg-[#f2f6f3] border-[#c9d8cd] text-[#14532d]'
              : feedback.type === 'warn'
                ? 'bg-[#fffbeb] border-[#f59e0b]/40 text-[#92400e]'
                : 'bg-[#fef2f2] border-[#dc2626]/30 text-[#991b1b]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pending Recipients */}
        <div className="lg:col-span-5 bg-white border border-[#e2e5e2] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#151b18]">
                Pending for {periodLabel} ({pendingScientists.length})
              </h2>
              <p className="text-xs text-[#535e58]">Select scientists to remind right now</p>
            </div>
            {pendingScientists.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedEmails(
                    selectedEmails.length === pendingScientists.length
                      ? []
                      : pendingScientists.map((s) => s.email)
                  )
                }
                className="text-xs font-medium text-[#14532d] hover:underline cursor-pointer"
              >
                {selectedEmails.length === pendingScientists.length ? 'Clear all' : 'Select all'}
              </button>
            )}
          </div>

          {pendingScientists.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#535e58]">
              {scientists.length === 0
                ? 'Add scientists in the Scientist Roster tab to track pending submissions.'
                : `All active scientists have submitted their ${periodLabel} report.`}
            </div>
          ) : (
            <div className="divide-y divide-[#f0f2f0] max-h-72 overflow-y-auto border border-[#ecefec] rounded-md">
              {pendingScientists.map((s) => {
                const checked = selectedEmails.includes(s.email);
                return (
                  <label
                    key={s.id}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-[#fafbfa] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedEmails((prev) =>
                          prev.includes(s.email)
                            ? prev.filter((e) => e !== s.email)
                            : [...prev, s.email]
                        )
                      }
                      className="rounded border-[#d5dad5] accent-[#14532d]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#151b18] truncate">{s.name}</div>
                      <div className="text-[11px] text-[#6b756f] truncate">
                        {s.discipline} · {s.email}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              disabled={busy || targets.length === 0}
              onClick={handleSendSmtp}
              className="w-full inline-flex items-center justify-center gap-2 h-9 px-4 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send Direct Email Reminder ({targets.length})
            </button>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={targets.length > 0 ? mailtoHref : undefined}
                onClick={(e) => {
                  if (targets.length === 0) {
                    e.preventDefault();
                    return;
                  }
                  onRecordLogs(
                    targets.map((t) => ({
                      periodKey,
                      periodLabel,
                      recipientName: t.name,
                      recipientEmail: t.email,
                      deliveryMode: 'mailto',
                      status: 'drafted',
                      triggerType: 'manual',
                      subject: form.subjectTemplate.replace(/\{month\}/gi, periodLabel),
                    }))
                  );
                }}
                className={`inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium border border-[#d5dad5] bg-white rounded-md hover:bg-[#f2f4f2] whitespace-nowrap ${
                  targets.length === 0 ? 'opacity-50 pointer-events-none' : 'text-[#151b18]'
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Mail Client (BCC)
              </a>
              <button
                type="button"
                disabled={targets.length === 0}
                onClick={handleCopyReminder}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium border border-[#d5dad5] bg-white text-[#151b18] rounded-md hover:bg-[#f2f4f2] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy List &amp; Body
              </button>
            </div>
          </div>
        </div>

        {/* Schedule & Message Template */}
        <div className="lg:col-span-7 bg-white border border-[#e2e5e2] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#151b18]">
              Monthly Schedule &amp; Email Template
            </h2>
            <label className="inline-flex items-center gap-2 text-xs text-[#151b18] cursor-pointer">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
                className="accent-[#14532d]"
              />
              Auto-schedule enabled
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3b443f] mb-1">1st Reminder (Day)</label>
              <input
                type="number"
                min={1}
                max={28}
                value={form.firstReminderDay}
                onChange={(e) => setForm((p) => ({ ...p, firstReminderDay: Number(e.target.value) || 1 }))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3b443f] mb-1">2nd Reminder (Day)</label>
              <input
                type="number"
                min={1}
                max={28}
                value={form.secondReminderDay}
                onChange={(e) => setForm((p) => ({ ...p, secondReminderDay: Number(e.target.value) || 1 }))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3b443f] mb-1">Deadline (Day)</label>
              <input
                type="number"
                min={1}
                max={31}
                value={form.deadlineDay}
                onChange={(e) => setForm((p) => ({ ...p, deadlineDay: Number(e.target.value) || 28 }))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3b443f] mb-1">Hour (IST 0–23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={form.sendHourIst}
                onChange={(e) => setForm((p) => ({ ...p, sendHourIst: Number(e.target.value) || 9 }))}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3b443f] mb-1">Sender Name</label>
              <input
                value={form.senderName}
                maxLength={120}
                onChange={(e) => setForm((p) => ({ ...p, senderName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3b443f] mb-1">Reply-To Email</label>
              <input
                type="email"
                value={form.replyToEmail}
                maxLength={150}
                onChange={(e) => setForm((p) => ({ ...p, replyToEmail: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">
              Subject Template <span className="font-normal text-[#6b756f]">(supports {'{month}'}, {'{name}'})</span>
            </label>
            <input
              value={form.subjectTemplate}
              maxLength={200}
              onChange={(e) => setForm((p) => ({ ...p, subjectTemplate: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">
              Email Body <span className="font-normal text-[#6b756f]">(supports {'{name}'}, {'{discipline}'}, {'{month}'}, {'{link}'})</span>
            </label>
            <textarea
              rows={6}
              maxLength={2500}
              value={form.bodyTemplate}
              onChange={(e) => setForm((p) => ({ ...p, bodyTemplate: e.target.value }))}
              className="w-full px-3 py-2 text-xs bg-white border border-[#d5dad5] rounded-md text-[#151b18] focus:outline-none focus:border-[#14532d] leading-relaxed"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveAndSyncSchedule}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save &amp; Sync Schedule
            </button>
          </div>
        </div>
      </div>

      {/* Dispatch History Log */}
      <div className="bg-white border border-[#e2e5e2] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#e2e5e2] flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#535e58]" />
          <h2 className="text-sm font-semibold text-[#151b18]">Recent Reminder History</h2>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#535e58]">
            No reminders sent or drafted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#e2e5e2] bg-[#fafbfa] text-[#535e58]">
                  <th className="py-2 px-4 text-left font-medium">Period</th>
                  <th className="py-2 px-4 text-left font-medium">Recipient</th>
                  <th className="py-2 px-4 text-left font-medium">Mode</th>
                  <th className="py-2 px-4 text-left font-medium">Status</th>
                  <th className="py-2 px-4 text-left font-medium">Subject</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f0]">
                {logs.slice(0, 30).map((log) => (
                  <tr key={log.id} className="hover:bg-[#fafbfa]">
                    <td className="py-2 px-4 font-mono whitespace-nowrap">{log.periodLabel}</td>
                    <td className="py-2 px-4">
                      <div className="font-medium text-[#151b18]">{log.recipientName}</div>
                      <div className="text-[#6b756f]">{log.recipientEmail}</div>
                    </td>
                    <td className="py-2 px-4 uppercase font-mono text-[11px] text-[#535e58]">{log.deliveryMode}</td>
                    <td className="py-2 px-4 capitalize font-medium text-[#151b18]">{log.status}</td>
                    <td className="py-2 px-4 text-[#535e58] truncate max-w-[260px]">{log.subject}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
